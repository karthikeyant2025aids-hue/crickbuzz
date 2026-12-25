# Architecture & Technical Walkthrough

## High-Level Data Flow

```mermaid
flowchart LR
  API["External Cricket API (CricketData.org v1)"] --> SYNC["Backend Provider Sync (Central Budget + Cache)"]
  SIM["Always-Live Demo Simulator (1 ball / 3s)"] --> ENGINE["Score Engine & Persistence"]
  SYNC --> ENGINE
  ENGINE --> DB["MongoDB Atlas (Matches, Balls, Predictions, Chat, Commentary)"]
  ENGINE --> WS["WebSocket Hub (/ws)"]
  WS --> FANS["Connected Clients (Live Scoreboard, Chat, Commentary, Predictions)"]
  DB --> AI["AI Grounding Layer (Ask Match, Summaries, Moderation)"]
```

## Key Architectural Decisions

1. **Centralized Provider Polling**
   The frontend **never** calls paid external cricket APIs directly. A single backend scheduler (protected by a MongoDB lease lock) fetches `currentMatches` within `CRICKET_DAILY_REQUEST_BUDGET`, normalizes matches into MongoDB, and broadcasts `score_snapshot` events. If the API key is missing or quota is exhausted, the always-live demo simulator remains 100% operational and real matches honestly show unavailable/delayed states without fabricating data.

2. **Monotonic `seq` & `cycle` for Demo Match**
   - Match ID is strictly `demo`.
   - `seq` strictly increases **forever** across match restarts (never resets).
   - `cycle` increments each time the match finishes and restarts.
   - Unique index `(matchId, seq)` guarantees no duplicate deliveries.
   - Every ball is **persisted to MongoDB before broadcasting** over WebSocket.

3. **Zero-Based Internal Over Indexing**
   - Internally, `overNumber: 0` represents the 1st over (balls `0.1`..`0.6`).
   - UI displays 1-based over labels (`Over 1`..`Over 20`).
   - Six legal deliveries complete an over; wides and no-balls do **not** increment legal balls; byes and leg-byes **do** increment legal balls.
   - Overs notation is never treated as a decimal (`4.3` = 27 legal balls).

4. **Prediction Locking & Scoring**
   - Buckets: `0-5`, `6-10`, `11+` (total runs in the over including extras).
   - Scoring: Exact = **10 pts**, Adjacent = **3 pts**, Non-adjacent = **0 pts**.
   - Example: predict `6-10`, actual `15` (`11+`) → `3 pts`; predict `0-5`, actual `15` (`11+`) → `0 pts`.
   - Unique index `(userId, matchId, cycle, innings, over)` prevents duplicates.
   - Locked automatically at the **first delivery** (legal or illegal) of the target over.
   - Scored **exactly once** via atomic conditional update (`status in ['open','locked']`).

5. **Grounded AI (Ask the Match & Commentary)**
   - Intent detection + deterministic backend calculations compute official answers first.
   - Prompt-injection patterns are blocked before hitting the LLM.
   - When an LLM provider is configured, it only rephrases `verifiedAnswer` from structured JSON facts.
   - Numeric validation rejects any LLM answer containing numbers absent from the facts JSON and falls back cleanly to the deterministic answer.
   - Every ball publishes deterministic commentary immediately; AI enhances only key moments (4s, 6s, wickets) asynchronously and caches by `scriptBallId`.

6. **Multi-Instance Scaling (Optional Redis)**
   - When `REDIS_URL` is configured, `broadcaster.ts` publishes events over Redis pub/sub so clients on different instances stay in sync.
   - MongoDB `JobLock` leases prevent duplicate simulator ticks and duplicate provider polling across instances.
   - MongoDB remains the durable replay source of truth because Redis pub/sub is ephemeral.
