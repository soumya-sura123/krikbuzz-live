## Diagram
```mermaid
flowchart LR
  Fan[React app] -- REST --> API[Express API]
  Fan <-- WebSocket /ws --> Hub[ws hub]
  Sim[Simulator] --> DB[(MongoDB)]
  Sim --> Hub
  API --> DB
  API --> LLM[Groq LLM]
  Sim -. commentary .-> LLM
```

## Data model
- User: name, email, password (bcrypt hash), role (fan or admin)
- Match: id (`demo`), title, demo flag
- Ball: matchId, seq, cycle, innings, over, ball, batter, bowler, runs, extra, wicket, commentary, score snapshot. Unique index on matchId and seq
- Prediction: user, matchId, cycle, innings, over, bucket, points. Unique index on user, match, cycle, innings, over
- ChatMessage: user, name, matchId, text

## Trade-offs
- WebSocket hub lives in the API process: simple, but it does not scale past one instance without Redis.
- Match state is rebuilt by replaying stored balls on restart: safe, but slow for very long histories.
- AI commentary is limited to key moments to respect the free quota. The feed never waits for AI.
- Answers to common questions come from code, not the model, to avoid invented numbers.
- Predictions open only for the next over, so they lock exactly when the over starts.
