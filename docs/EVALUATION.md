# Evaluation checklist: evidence and what is left

Each row names the checklist area, where the evidence lives, and what still needs a person with a live site or a Java
toolchain. "Live" means a run against the deployed server; the other checks run from the repository.

| Area (points) | Evidence in the repo | Still needed (owner) |
| --- | --- | --- |
| Auth and roles (10) | `auth/`, `config/SecurityConfig.java`, `auth/AccessTest.java` (fan gets 403 on simulate) | Nothing |
| Live feed and data model (12) | `ball/BallService.java` (gapless `seq`), `match/Overs.java`, `match/MatchEngineTest.java`; 270 tests passed in your `mvn test` run | Nothing for these tests |
| Realtime (20) | `websocket/`, `RealtimeTest.fiftyClientsGetEveryBallInTime` (in-process, part of the passing run), `tools/live-check.mjs` | Run `node tools/live-check.mjs <live-url> --clients 50 --seconds 60` against the live site (you) |
| Predictions and leaderboard (15) | `prediction/`, `leaderboard/`, `prediction/PredictionTest.java` (part of the passing run) | Nothing for these tests |
| Fan chat (10) | `chat/`, `chat/ChatTest.java` (429 on the sixth message, 422 on abuse) | Set `GEMINI_API_KEY` on the live site so AI moderation runs (you) |
| AI features (18) | `ai/` (fact check, NO_DATA refusal, commentary fallback), `ai/AiOutageTest.java` | Commentary for every ball needs a Gemini quota of about 30 calls a minute at a 2-second pace; the default budget is 15 (you) |
| Engineering (15) | 270 backend tests passing (3 Redis tests skipped without `TEST_REDIS_URL`); 42 frontend unit tests; `tools/contract-check.mjs`; README SRS map | Backend request and response contract tests are not written yet |
| Load (part of realtime and scaling) | `tools/http-load.mjs` fails on any non-2xx | A valid run against the API. The first run hit `/`, which answers 404 without the built site, so it measured errors (463,922 non-2xx responses) and proves nothing about capacity (you) |
| Accessibility (part of UX) | Axe scan with no rules flagged on `/`, `/matches`, `/matches/demo`, and the empty record state `/matches/records/x`, desktop and phone (live match data not covered); `ScrollRegion` makes wide tables keyboard-reachable | A manual screen-reader pass on a live match (you) |
| Bonus: push, offline scorecard, voice Ask | `push/`, `public/sw.js`, `components/VoiceAsk.tsx` | Confirm on the live site: wicket alert on a phone, offline scorecard after reload, voice question (you) |

## Known limits, stated plainly

- Player ratings start from placeholder values. The UI now says so; replace them with real figures or keep the label.
- Realtime delivery within one second depends on Redis being healthy. Without it, the 3-second catch-up sweep fills gaps.
- The 100,000-fan figure is an estimate from the design, not a measurement. A load test is the only way to know it.
