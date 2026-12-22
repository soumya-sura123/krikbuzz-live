# Krikbuzz Live
Real-time match centre with a simulated `demo` match.

## Run locally (PowerShell)
Window 1: `cd server; npm install; copy .env.example .env; npm run dev`
Window 2: `cd client; npm install; npm run dev`, then open http://localhost:5173

Set MONGO_URI, JWT_SECRET, admin login and LLM_API_KEY in `server/.env`.
Tests: `cd server; npm test`

## Deploy as one service (e.g. Render)
Build: `cd client && npm install && npm run build && cd ../server && npm install`
Start: `cd server && npm start`. Add the .env values as environment variables.

## How it works
- **Reconnect:** each ball is saved with a `seq` before broadcast. On `/ws?since=n` live messages are queued, stored balls are replayed in order, then the queue is flushed.
- **No invented stats:** common questions are answered by code. Model replies containing a number absent from the data are rejected.
- **At 100,000 fans:** one Node process holding every socket breaks first. Next steps are several instances with Redis pub/sub, and shared rate limits.
- Over numbers in the API are 1-based. Predictions accept the next over only.
