# Krikbuzz Live

A production-style, real-time cricket web app. One match is on at a time and everything about it — scoreboard, ball
feed, predictions, chat and the match-aware assistant — updates live, ball by ball.

The one rule the whole design follows: **each ball is saved and published before anything AI touches it.** The
commentary model may be slow, rate-limited or completely down and the scoreboard, the ball feed and every WebSocket
update keep working.

Built to the project SRS: React + Vite + Tailwind on the front, Java 21 + Spring Boot 3 on the back, MongoDB for
durability, Redis for fan-out and rate limiting, and the Gemini API for commentary and answers — with built-in
fallback text for every AI feature.

---

## What it does

- **Live match centre** — the scoreboard stays visible on every tab; recent balls and commentary arrive over WebSocket
  without a reload.
- **Six tabs** — Overview (scoreboard, players at the crease, recent balls, live commentary), Scorecard (batting,
  bowling, partnerships, fall of wickets, runs per over), Commentary (filterable ball-by-ball feed), Predict (over
  predictions, points, leaderboard), Fans (match chat) and Ask AI (match-aware assistant).
- **Over predictions** — pick the runs range of an over before it starts: 10 points for the right range, 3 for the
  adjacent one. One prediction per over; duplicates and late entries are rejected. The leaderboard ranks the top 100
  fans.
- **Match chat** — one message every two seconds at most, with word moderation that answers 422 and a rate limit that
  answers 429 with `retryAfterMs`.
- **Ask AI** — questions are classified and answered from live match data (score, batting, bowling, wickets,
  partnerships, per-over summaries). The model only rephrases facts the code looked up; a fact check rejects any
  number, name or milestone that is not in them, and built-in text takes over whenever the model is off, slow or over
  budget.
- **A demo match that never stops** — India v Australia, a ball every couple of seconds while play is on. The match
  pauses between innings (about 14 seconds with no ball: a 12-second break, then the first ball of the new innings) and
  between games (about 23 seconds: a 15-second match break, then an 8-second opening delay). This pacing is intentional: the spec allows pauses between
  innings and games. The next game begins under the same match id (`demo`), and the leaderboard carries over.
- **Reconnect without loss or duplication** — on every (re)connect the client fetches the balls it missed over REST,
  merges them with the balls held back from the socket, and applies them strictly in `seq` order. A gap in the live
  feed starts the same procedure.
- **The big-moment animation theme** — a six, four, two, wicket or review lights the whole screen up, and the mood
  follows the fan: each one says whether it is good or bad news for the side you are cheering for. The team defaults to
  the country you are watching from (your timezone) and can be switched with one tap; the theme runs through the whole
  client — drifting hero, waving card grids, buttons that catch the light — and calms down when the device asks for
  reduced motion.
- **Decision reviews** — the simulator reviews wickets and close calls, and the feed carries the verdict: "REVIEW WON —
  the decision is overturned" or "REVIEW LOST — the decision stands", coloured by whose review it was.
- **Wicket alerts** — opt in once and a falling wicket rings your device: real Web Push (VAPID keys are generated on
  first run, subscriptions are encrypted per RFC 8291) with local notifications as the fallback.
- **Offline scorecard** — a service worker keeps the app shell and the match snapshot, so the scorecard still opens
  without a network. Installable as an app from the manifest.
- **Voice for Ask the Match** — ask out loud and the browser types it in; answers can be read back to you.

## Checking it against the SRS acceptance criteria

Every criterion of SRS section 12 has an automated test.

| Criterion | Where it is tested |
| --- | --- |
| 50 simultaneous WebSocket clients each get every ball within 1 s | `backend/src/test/java/com/krikbuzz/websocket/RealtimeTest.java` |
| A client that missed 10 balls gets them back, in order, on reconnect | `RealtimeTest` (replay), `frontend/src/services/liveMatch.test.ts` (merging) |
| A duplicate prediction is rejected, so is one after the over starts | `backend/src/test/java/com/krikbuzz/prediction/PredictionTest.java` |
| Six legal deliveries advance the over; a wide does not; a wicket counts | `backend/src/test/java/com/krikbuzz/match/MatchEngineTest.java`, `frontend/src/services/matchState.test.ts` |
| Six chat messages in 10 s trigger the rate limit | `backend/src/test/java/com/krikbuzz/chat/ChatTest.java` |
| An abusive chat message answers HTTP 422 | `ChatTest`, `backend/src/test/java/com/krikbuzz/chat/WordFilterTest.java` |
| A fan calling simulate gets HTTP 403 | `backend/src/test/java/com/krikbuzz/auth/AccessTest.java` |
| Live scoring continues when the AI provider is unavailable | `backend/src/test/java/com/krikbuzz/ai/AiOutageTest.java` |
| Concurrent ball generation, no sequence ever reused or skipped | `backend/src/test/java/com/krikbuzz/ball/BallServiceTest.java`, `backend/src/test/java/com/krikbuzz/MultipleServersTest.java` |
| Reconnection races (holds, gaps, duplicates, snapshot ahead of the feed) | `frontend/src/services/liveMatch.test.ts` |
| Several backend instances: one ball stream, one simulator, shared chat and leaderboard | `MultipleServersTest` |

## How it is built

```
krikbuzz/
├── backend/                 Spring Boot 3 modular monolith (Java 21, Maven)
│   └── src/main/java/com/krikbuzz/
│       ├── match/           cricket rules (pure), match state, JSON views, lifecycle
│       ├── ball/            save-then-publish ball service, replay, events
│       ├── simulator/       the endless demo match and its lease across servers
│       ├── websocket/       STOMP broker, plain JSON ball stream, Redis relay
│       ├── ai/              Gemini client, commentary, summaries, Ask AI, fact check, moderation
│       ├── prediction/      over predictions, scoring, settlement
│       ├── leaderboard/     cached rankings
│       ├── chat/            messages, rate limit, word filter
│       ├── auth/            JWT sign-up, sign-in, roles
│       └── config/          settings, security, static site serving
└── frontend/                React 19 + Vite + Tailwind 4 (TypeScript)
    └── src/
        ├── features/        scoreboard, scorecard, commentary, predictions, leaderboard, chat, ask-match
        ├── components/      panels, ball chips, dialogs, form fields
        ├── services/        types, match state, LiveMatch sync engine, STOMP socket, REST client
        ├── pages/           match centre, tabs, home, top bar, navigation
        └── context/         auth, toasts, live match
```

### The ball path

1. A delivery is scored against the state after ball *n* and inserted as ball *n+1*. The unique `{matchId, seq}` index
   makes concurrent generators race safely: one wins, the others retry the score against the new state.
2. The ball is committed to MongoDB **first**. A crash after the insert is repaired from the ball log.
3. Only then is it published: to the local STOMP broker, to the plain JSON stream, and to the other instances through
   Redis Pub/Sub. If Redis is down, the other servers pick new balls up from MongoDB on their next catch-up pass.
4. AI commentary follows afterwards on a small async pool with a request budget, and is broadcast as it lands — the
   client keeps its commentary slot for each ball free until then.

### What the frontend keeps

`LiveMatch` owns one match: every ball event carries the whole live score, so the scorecard updates with no extra
request. Reconnects are resolved through `GET /balls?since=`, merged by `seq`, deduplicated and applied in order;
a new innings or game arrives as a `play-resumed` notice with a fresh snapshot.

### STOMP topics

| Destination | What |
| --- | --- |
| `/topic/matches/{id}/balls` | every ball, in order |
| `/topic/matches/{id}/commentary` | commentary lines, when ready |
| `/topic/matches/{id}/chat` | chat messages |
| `/topic/matches/{id}/leaderboard` | rankings after a settlement |
| `/topic/matches/{id}/state` | `play-resumed`, `over-settled`, `innings-summary` |
| `/user/queue/replay` | missed balls on request (`since`, `matchId` headers) |

A client that names a `matchId` in `/ws?matchId=demo&since=0` and offers no STOMP subprotocol gets plain JSON, one
message per ball — handy for tests and non-browser clients.

### REST

`GET /api/health` (answers `{"status":"ok"}`; component checks at `GET /api/health/details`) ·
`POST /api/auth/signup` · `POST /api/auth/login` · `GET /api/matches` · and under
`/api/matches/{id}`: `GET` (snapshot), `GET balls?since=`, `GET commentary?since=`, `GET summaries`
(each with three highlights), `GET chat?limit=`, `GET leaderboard`, `GET predictions/me`, `POST predictions`,
`POST chat`, `POST ask`, `POST simulate` (admin only) · `GET /api/push/vapid-public-key` ·
`POST /api/push/subscribe` · `POST /api/push/unsubscribe` (both signed in). Errors are `{status, error, message, fields?, retryAfterMs?}`.

## Running it

You need Java 21, Maven, Node 20+ and Docker.

```bash
# 1. the backing services
docker compose up -d

# 2. the backend (serves the API and the WebSocket on :8080)
cd backend
mvn spring-boot:run

# 3. the frontend (dev server on :5173, proxying /api and /ws to :8080)
cd ../frontend
npm install
npm run dev
```

Open http://localhost:5173 — the demo match starts bowling at once. Sign up to predict, chat and ask questions.

To run everything from one server, build the site and point the backend at it:

```bash
cd frontend && npm run build
cd ../backend && SITE_LOCATION=file:$(pwd)/../frontend/dist/ mvn spring-boot:run
```

Then http://localhost:8080 serves the whole product.

Copy `.env.example` to `.env` to change any setting. The architecture, data model and trade-offs are in [ARCHITECTURE.md](ARCHITECTURE.md).

### Settings

Every setting has a working default; override with environment variables.

| Variable | Default | What |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://localhost:27017/krikbuzz` | the database |
| `REDIS_URL` | `redis://localhost:6379` | pub/sub, rate limiting, caching |
| `JWT_SECRET` | *(required in production)* | signs the tokens |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@krikbuzz.live` in code, blank in `application.yml` (set it) / unset | the match admin account; see Test logins |
| `GEMINI_API_KEY` | unset | without it, built-in rules cover every AI feature |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | the model used |
| `SIMULATOR_ENABLED` / `BALL_INTERVAL` | `true` / `15s` (`application.yml`; the code default is `2s`, so set it explicitly) | the demo match; the innings break (12s), match break (15s) and opening delay (8s) are set in `KrikbuzzProperties.Simulator` |
| `REDIS_ENABLED` | `true` | set `false` for a single server without Redis |
| `ALLOWED_ORIGINS` | `*` | CORS origins for the API |
| `FRAME_ANCESTORS` | `'self'` | who may frame the site |
| `SITE_LOCATION` | `classpath:/static/` | where the built website lives |

## Database

The app creates its own indexes and expiry rules when it starts. Two scripts in `deploy/mongo/` cover what it does not:

```bash
mongosh "$MONGODB_URI" deploy/mongo/indexes.js   # once after the first deploy; safe to run again
mongosh "$MONGODB_URI" deploy/mongo/report.js    # storage and document counts, after a day or two of play
```

`indexes.js` adds the indexes for the summary, push-alert, record-book and verification queries, and expires verification codes. It prints a line per index and exits with an error if one cannot be created. It has not been run against a live MongoDB server in this repository; the scripts were checked with a stub database only.

**No sample data is loaded.** The app builds its own data: the demo match starts on boot, the simulator bowls every ball, and a seeded past match is written once if the record book is empty.

**Storage.** Balls, commentary and chat expire after 7 days (`KRIKBUZZ_RETENTION_HISTORY` changes the window). At the `15s` ball interval in `application.yml`, a full week is about 40,000 ball documents, each with a scorecard snapshot. At `BALL_INTERVAL=2s` it is about 300,000. Finished games are kept indefinitely. Run `report.js` to see the real sizes before choosing a hosting tier; the free Atlas tier has about 512 MB.

## Testing

```bash
# backend: 119 test methods and 14 parameterized ones — cricket rules, realtime delivery, predictions, chat,
# access, AI, and several backend instances at once (add TEST_REDIS_URL to include the Redis fan-out tests)
cd backend && mvn test

# frontend: state engine, sync/reconnect races, accessibility-named regions, component checks
cd frontend && npm test

# end-to-end, against a running server
cd frontend && npm run e2e        # E2E_BASE_URL to point elsewhere

# every /api path the web client calls is served by the backend (no server needed)
node tools/contract-check.mjs

# live fan-out: many fans on the live site, every ball within 1 s, and a reconnect replay (Node 22+)
node tools/live-check.mjs https://your-site.example --match demo --clients 50 --seconds 60
```

## Scaling to 100,000 fans

The likely first bottleneck is WebSocket connections and outbound bandwidth, not the ball path — one ball is one small
message, but 100,000 sockets mean 100,000 writes per ball. The shape that handles it:

- **Several Spring Boot instances behind a load balancer.** They are stateless apart from their socket connections; any
  instance can bowl, serve REST and hold fans. This is already how `MultipleServersTest` runs the app.
- **Redis Pub/Sub as the fan-out bus.** A ball committed by one instance reaches the others in about a millisecond and
  goes out to their sockets. Pub/Sub is not durable, so MongoDB stays the source of truth for replays.
- **MongoDB as the replay source.** A fan who reconnects fetches `?since=` — the same call the browser client uses — so
  reconnect storms read from the database, never from a single server's memory.
- **Async, budgeted AI work.** Commentary and summaries run on a small pool with request-per-minute limits and a
  circuit breaker; a slow model never delays a ball.
- **Chat rate limiting and moderation at the edge of the API**, plus a CDN in front of the static site so only dynamic
  traffic reaches the app.

And it grows further the same way: sticky connections at the load balancer reduce pointless fan-out, more instances add
capacity linearly, and if one Redis becomes the fan-out ceiling it is partitioned by match.

## Where this build differs from the SRS, and why

- **STOMP over Socket.IO.** The SRS intro mentions Socket.IO; the contract section specifies STOMP destinations, so the
  standard Spring WebSocket + STOMP stack serves both, including a plain JSON stream for simple clients.
- **Predictions are keyed by `(matchId, userId, innings, over, cycle)`.** The demo match starts again and again under
  one id, so `cycle` (which game of that match) stops one game's prediction from blocking the next.
- **Overs are zero-based in the API, one-based in the UI.** One convention each way beats two conversions in the code.
- **REST is the replay path of record.** `/user/queue/replay` exists for STOMP clients, but the browser uses
  `GET /balls?since=` because it pages cleanly and survives a server change.

## Test logins

No passwords are stored in this repository.

- **Fan account:** choose Sign up, enter a name, email, password and mobile number, then enter the two codes the sign-in dialog shows. Any email works, because no mail is sent (`KRIKBUZZ_SECURITY_DEMOVERIFICATION=true`, the default).
- **Admin account:** sign in with `ADMIN_EMAIL` and the `ADMIN_PASSWORD` set on the server. Set both explicitly. `application.yml` currently leaves `ADMIN_EMAIL` blank by default, which would stop the admin account from being usable. If `ADMIN_PASSWORD` is blank, the server writes a random password to its log.
- Share admin credentials privately, not in this file.

## AI usage log

The product uses Gemini for commentary, innings summaries, Ask the match, chat moderation and fact checking. Every one of those features has built-in text when Gemini is unavailable. The table below records AI use in building the project.

| Date | Tool | Used for | How it was checked |
| --- | --- | --- | --- |
| 2026-12-22 | Arena Agent Mode (AI coding agent) | MongoDB index and storage scripts (`deploy/mongo/`), `ARCHITECTURE.md`, `.env.example`, these README sections | Scripts run against a stub database only; docs checked against the code by search |
| 2026-12-22 | Arena Agent Mode | Accessibility fixes, `tools/live-check.mjs`, `tools/contract-check.mjs`, `tools/http-load.mjs`, test additions | Vitest, production build, accessibility scan, the author's `mvn test` |
| *earlier sessions* | *add a row for each tool and session* | | |

## License

Built for evaluation. All rights reserved.
