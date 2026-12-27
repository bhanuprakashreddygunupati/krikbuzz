# Architecture

Krikbuzz Live is one match at a time, updated ball by ball. The design rule behind every choice below: **a ball is saved and published before any AI touches it.** The commentary model can be slow, rate-limited or down, and the scoreboard, the ball feed and every WebSocket update keep working.

## Diagram

```mermaid
flowchart LR
  subgraph Browser["Fan's browser"]
    UI["React app<br/>(Vite, Tailwind)"]
    LM["LiveMatch sync engine<br/>merges by seq"]
    UI --> LM
  end

  subgraph Hosting["Hosting"]
    VC["Static site + /api rewrite<br/>(Vercel)"]
    BE["Spring Boot backend<br/>(one or more instances)"]
  end

  subgraph Backend["Backend modules"]
    SIM["simulator<br/>demo match, one lease"]
    BALL["ball<br/>save, then publish"]
    WS["websocket<br/>STOMP + plain JSON"]
    PRED["prediction<br/>+ leaderboard"]
    CHAT["chat<br/>rate limit, word filter"]
    AI["ai<br/>commentary, summary, ask,<br/>moderation, fact check"]
    AUTH["auth<br/>JWT, roles, verification"]
  end

  MONGO[("MongoDB<br/>source of truth")]
  REDIS[("Redis<br/>Pub/Sub fan-out,<br/>rate limits, cache")]
  GEM["Gemini API<br/>optional"]

  UI -- "REST /api" --> VC --> BE
  LM -- "WebSocket /ws (direct in production)" --> BE
  SIM --> BALL --> MONGO
  BALL -- "publish after commit" --> WS
  BALL -- "Pub/Sub" --> REDIS --> WS
  BALL -- "BallCommitted event" --> AI
  AI -- "commentary, summaries" --> MONGO
  AI <--> GEM
  PRED --> MONGO
  CHAT --> MONGO
  AUTH --> MONGO
  BE --- BALL
  BE --- PRED
  BE --- CHAT
  BE --- AUTH
```

The diagram shows the production shape. In development Vite proxies `/api` and `/ws` to `localhost:8080`, and Docker Compose runs MongoDB and Redis.

## The ball path

1. The simulator scores a delivery against the state after ball *n* and inserts it as ball *n+1*. The unique `{matchId, seq}` index makes concurrent generators safe: one insert wins, the others rescore against the new state.
2. The ball is committed to MongoDB **first**. A crash after the insert is repaired from the ball log.
3. Only then is it published to the local STOMP broker, the plain JSON stream, and other instances through Redis Pub/Sub. If Redis is down, other instances pick up new balls from MongoDB on their next catch-up pass.
4. Commentary runs afterwards on a small async pool with a request budget, and is broadcast when it lands. The client leaves each ball's commentary slot empty until then.

## Realtime contract

| Destination | Carries |
| --- | --- |
| `/ws?matchId=…` (STOMP) | the socket |
| `/topic/matches/{id}/balls` | every ball, in order |
| `/topic/matches/{id}/commentary` | commentary lines, when ready |
| `/topic/matches/{id}/chat` | chat messages |
| `/topic/matches/{id}/leaderboard` | rankings after a settlement |
| `/topic/matches/{id}/state` | `play-resumed`, `over-settled`, `innings-summary` |
| `/user/queue/replay` | missed balls on request (`since`, `matchId` headers) |

A reconnecting fan calls `GET /api/matches/{id}/balls?since=<last seq>`. The browser merges the reply with the live stream by `seq`, drops duplicates and applies balls in order. The REST route is the replay path of record because it pages cleanly and survives a server change.

## Data model

All documents live in one MongoDB database. The `@Document` classes and `MongoIndexes` define the collections below.

| Collection | Holds | Key index | Lifetime |
| --- | --- | --- | --- |
| `balls` | one document per delivery, with a live score snapshot | `{matchId, seq}` unique; `{matchId, cycle, innings, over}`; TTL on `createdAt` | `retention.history` (7 days) |
| `commentary` | one AI or fallback line per ball | `{matchId, ballSeq}` unique; TTL on `createdAt` | 7 days |
| `chat` | fan chat messages | `{matchId, timestamp desc}`; TTL on `timestamp` | 7 days |
| `predictions` | one prediction per fan per over | `{matchId, userId, cycle, innings, over}` unique; `{matchId, status, cycle}` | kept |
| `summaries` | innings summaries with three highlights | `{matchId, cycle, innings}` (see `deploy/mongo/indexes.js`) | kept |
| `match_records` | finished games, for the record book | `{matchId, endedAt desc}` (see `deploy/mongo/indexes.js`) | kept |
| `matches` | match metadata | | kept |
| `users` | accounts and roles | `email` unique | kept |
| `verifications` | sign-up codes | `expiresAt` (expires the document; see `deploy/mongo/indexes.js`) | until expiry |
| `pushSubscriptions` | wicket alert subscriptions | `endpoint` unique; `{matchId}` (see `deploy/mongo/indexes.js`) | kept |
| `vapidKeys` | the server's push identity (one document) | | kept |
| `simulator_leases` | which instance runs the demo match | | short-lived |

Two rules follow from the model. Ball `seq` is gapless per match, so a gap means a missed ball, not a missing feature. Retention deletes balls, commentary and chat after the same window, so replay of a finished match stops working once that window passes; `match_records` keeps the summary of each finished game.

## Trade-offs

These are deliberate. The README's "Where this build differs from the SRS" section gives the same list in more detail.

- **Modular monolith, not microservices.** One deployable with clear module boundaries. It is simpler to run and test, and the modules can be split later if one needs its own scaling.
- **STOMP over Socket.IO.** The contract names STOMP destinations, so Spring's WebSocket + STOMP stack serves them, and a plain JSON stream serves simple clients.
- **MongoDB is the source of truth; Redis is only fan-out.** Pub/Sub is not durable, so every replay reads MongoDB. Redis can be turned off for a single server.
- **Save, then publish.** A fan may see a ball a fraction of a second later, but never a ball that was not saved. This keeps replay and live views identical.
- **AI is optional and never on the critical path.** Every AI feature has built-in text. Answers come from stored data; a question the data cannot answer is refused. Numbers and names are checked against the stored data before they are shown.
- **Predictions are keyed by `cycle` too.** The demo match restarts under the same id, so each game needs its own predictions.
- **Retention is a setting, not a policy.** A 7-day window keeps storage bounded for a demo. Finished games stay in the record book; the raw balls do not.
- **Demo verification sends codes to the browser.** This deployment has no mail or SMS gateway. Turn `KRIKBUZZ_SECURITY_DEMOVERIFICATION` off when one is wired in.
- **Frontend ratings are derived in the browser.** The backend has no ratings model yet, so ratings are computed from stored scorecards, and career figures are placeholders.

## Scaling

The first bottleneck at 100,000 fans is WebSocket connections and outbound bandwidth, not the ball path. The README's "Scaling to 100,000 fans" section sets out the shape: several stateless instances behind a load balancer, Redis Pub/Sub for fan-out, MongoDB for replay, budgeted AI work, and a CDN for the static site. The current frontend also polls the match snapshot every 15 seconds, which at that scale would add thousands of requests per second to one route. See `docs/EVALUATION.md` for the measured results and the known limits.
