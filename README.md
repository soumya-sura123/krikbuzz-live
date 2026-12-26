# Krikbuzz Live
Real-time cricket match centre. It follows one always-live **simulated demo match** (id `demo`), not a real match.

Live: https://krikbuzz-live-qtz7.onrender.com/

## Setup (PowerShell)
1. `cd server; npm install; copy .env.example .env`, then fill in `.env`.
2. `npm run dev` (API and WebSocket on port 5000).
3. In a second window: `cd client; npm install; npm run dev`, then open http://localhost:5173.
4. Tests: `cd server; npm test`.

Production is one service: build the client, then `cd server && npm start` serves API, WebSocket and the built app.
Environment variables are listed in `server/.env.example`.

## Test logins
- Fan: sign up on the Predict tab with any email and a password of 6+ characters. Example: YOUR_FAN_EMAIL / YOUR_FAN_PASSWORD
- Admin: ADMIN_EMAIL_HERE / ADMIN_PASSWORD_HERE (used for `POST /api/matches/demo/simulate`)

## Feature status
| Feature | Status |
|---|---|
| Auth with fan and admin roles | Done |
| Sequenced ball feed, scorecard, run rate | Done |
| WebSocket fan-out and reconnect replay by `seq` | Done |
| Over-by-over predictions and leaderboard | Done |
| Fan chat, rate limit, moderation (HTTP 422) | Done |
| AI commentary | Partly: key moments only, because of the free 10 requests a minute limit. Other balls use plain lines |
| Ask the match | Done: code answers common questions, AI answers others, unverified numbers rejected |
| Offline scorecard (PWA) | Built, light testing |
| Redis scaling across 2 instances | Not built |
| AI innings summary | Not built |
| API contract tests | Not built. Only 3 unit tests for scoring |

## AI usage log
- At runtime: Groq (`openai/gpt-oss-20b`) writes commentary lines, answers open questions and helps moderate chat. Prompts contain only stored match data, and replies with numbers not in the data are rejected.
- While building: Claude (Anthropic) generated the first version of the code and guided deployment. I ran, tested and deployed it, and changed the AI rate limiting after seeing the real Groq error.

## How it works
- Reconnect: each ball is saved with a `seq` before broadcast. On `/ws?since=n`, live messages are queued, stored balls are replayed in order, then the queue is flushed.
- No invented stats: common questions are answered by code. Model replies containing a number absent from the data are rejected.
- At 100,000 fans: one Node process holding every socket breaks first. Next steps are several instances with Redis pub/sub and shared rate limits.
- Over numbers in the API are 1-based. Predictions accept the next over only.

See ARCHITECTURE.md for the diagram, data model and trade-offs.
