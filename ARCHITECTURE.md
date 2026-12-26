# Architecture

## Overview
One Node.js service (Express + ws + Mongoose) serves the REST API, the WebSocket hub and the built React app. MongoDB Atlas stores users, balls, predictions, chat and matches.

## Data flow
1. A simulator in `server/simulator/runner.js` bowls a ball every 2.5 seconds for the match with id `demo`, and loops forever.
2. `engine.js` applies the ball to the innings and produces the scorecard (legal balls only count towards overs).
3. The ball is saved with an increasing `seq`, then broadcast over WebSocket `/ws`.
4. A one-line commentary is generated afterwards and sent as a separate message, so AI never blocks the feed.

## Reconnect
A client connects to `/ws?matchId=demo&since=<last seq>`. The server queues live messages, replays stored balls with a larger `seq` in order, then flushes the queue, skipping duplicates. `GET /api/matches/:id/balls?since=` gives the same data over HTTP.

## Predictions
Fans predict the runs bucket (0-5, 6-10, 11+) for the next over only. A unique index allows one prediction per fan per over. The over is scored when it ends: 10 points for the right bucket, 3 for an adjacent one. The leaderboard sums points.

## AI guardrails
Common questions (score, top scorer, run rate, runs needed) are answered by code. For other questions the model gets only stored data, and any reply containing a number that is not in the data is rejected. Chat moderation uses a word list plus the model, and blocks with HTTP 422.

## Roles and limits
JWT auth with fan and admin roles, enforced on the server. `/simulate` is admin-only. Chat is limited to 5 messages per 10 seconds per user.

## Scaling
One process holds every socket. For more fans, run several instances with Redis pub/sub and shared rate limits. Not built yet.

## Known limits
Free-tier AI allows 10 requests a minute, so AI commentary covers key moments only. State is rebuilt from stored balls after a restart.
