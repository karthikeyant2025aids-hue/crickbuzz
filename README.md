# Krikbuzz Live

**Every Ball. Every Fan. Every Moment.**

Krikbuzz Live is a production-oriented, full-stack, real-time cricket match centre built with TypeScript across a clean monorepo (`shared`, `backend`, `frontend`).

It combines:
- **Dual Cricket Data Architecture**: Real-world matches ingested centrally via a provider adapter (`CricketData.org / CricAPI v1`) **plus** an always-live deterministic T20 demo simulator (`matchId: "demo"`, one ball every 3 seconds) so the platform works continuously even when no real match is active or API quota is exhausted.
- **Live Match Centre**: Real-time scoreboard, ball-by-ball commentary (with cached AI enhancement and instant deterministic fallback), full scorecards (batting, bowling, extras, partnerships, fall of wickets), analytics charts, and PWA offline scorecard caching.
- **Prediction Arena & Leaderboards**: Free, points-only next-over run predictions (`0-5`, `6-10`, `11+`), atomic lock on first delivery of target over, idempotent scoring (10 exact / 3 adjacent / 0 otherwise), global/daily/match rankings, and achievements.
- **Fan Zone**: Real-time WebSocket chat with plain-text XSS protection, 5 msgs / 10s rate limit, local abuse filter + optional AI moderation, quick reactions, and admin moderation/mute tools.
- **Ask the Match AI Assistant**: Strictly grounded in verified MongoDB match statistics with prompt-injection guards, numeric claim validation, quota protection, and deterministic fallback.
- **Admin Dashboard**: Simulator start/pause/resume controls, external cricket API quota monitoring & manual sync, AI usage summary, chat moderation queue, user muting, and database/Redis readiness.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, TypeScript, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, Axios, Lucide React, Recharts, Native WebSocket client, Vite PWA Plugin.
- **Backend**: Node.js (>= 20), Express 4, TypeScript, MongoDB Atlas (Mongoose 9), `ws` WebSockets, Zod 4, JWT, `bcryptjs`, Helmet, CORS, Express Rate Limit, optional Redis (`ioredis`) multi-instance adapter.
- **AI**: Gemini API (`gemini-3.5-flash-lite`) / optional Groq provider (`llama-3.1-8b-instant`) with strict daily quota tracking and deterministic fallbacks.
- **Official Video Links**: `MatchVideo` schema and `GET /api/matches/:id/videos` (returns verified official broadcaster options or empty `[]` — displays `Official video unavailable` when CricketData.org has no video rights; never scrapes streams).
- **Testing**: Vitest, Supertest, `mongodb-memory-server`, WebSocket integration tests, custom 50-client WS load-test harness.

---

## Monorepo Structure

```text
krikbuzz-live/
├── shared/          # @krikbuzz/shared — DTO types, Zod schemas, pure cricket helpers
├── backend/         # @krikbuzz/backend — Express REST API, ws server, simulator, provider, AI
├── frontend/        # @krikbuzz/frontend — React + Vite + Tailwind + PWA client
├── load-tests/      # WebSocket fan-out load test script (50+ clients)
├── docs/            # Architecture, API contracts, WS protocol, setup & deployment guides
├── .github/workflows/ci.yml
├── render.yaml      # Persistent backend deployment spec
└── vercel.json      # Frontend SPA deployment spec
```

---

## Quick Start (Local Development)

### Prerequisites
- Node.js **>= 20.0.0** (tested on Node 22/26)
- MongoDB Atlas connection string (or local MongoDB)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy the example env files:
- `backend/.env.example` → `backend/.env`
- `frontend/.env.example` → `frontend/.env`

Fill in **at minimum** in `backend/.env`:
```env
# Local MongoDB (open mongodb://127.0.0.1:27017 in MongoDB Compass)
MONGODB_URI=mongodb://127.0.0.1:27017/krikbuzz_live
# Or for cloud hosting (Render), use a MongoDB Atlas URI:
# MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/krikbuzz_live?retryWrites=true&w=majority
JWT_SECRET=<strong-random-string-at-least-32-chars>
CLIENT_URL=http://localhost:5173
SIMULATOR_ENABLED=true
```

Optional integrations (the demo works 100% without these):
- `CRICKET_API_KEY` — Enables real-world match polling via CricketData.org v1.
- `GEMINI_API_KEY` or `GROQ_API_KEY` — Enables AI commentary, Ask Match phrasing, insights, and AI chat moderation.
- `REDIS_URL` — Enables multi-instance WebSocket fan-out via Redis pub/sub.

### 3. Seed an Admin account (optional)
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`, then run:
```bash
npm run seed:admin
```

### 4. Start development servers
```bash
npm run dev
```
- Backend API: `http://localhost:5000/api`
- WebSocket: `ws://localhost:5000/ws?matchId=demo`
- Frontend: `http://localhost:5173`

---

## Verification Commands

```bash
npm run build        # Build shared, backend, and frontend
npm run typecheck    # TypeScript checks across all workspaces
npm run test         # Run unit, integration, and WebSocket test suites
npm run loadtest     # Run 50-client WebSocket fan-out test (requires running backend)
```

---

## Documentation Index

- [Architecture & Walkthrough](docs/ARCHITECTURE.md)
- [REST API Contract](docs/API_CONTRACT.md)
- [WebSocket Protocol & Reconnect Replay](docs/WEBSOCKET_PROTOCOL.md)
- [Cricket Provider Setup (CricketData.org)](docs/CRICKET_PROVIDER_SETUP.md)
- [Deployment Guide (Vercel + Render + Atlas)](DEPLOYMENT_GUIDE.md)
- [Final Audit Matrix](FINAL_AUDIT.md)
- [Final UI Verification Report](FINAL_UI_VERIFICATION.md)

---

## Evaluation Requirement Checklist (`M1–M7`, `G1–G2`, Bonus)

| ID | Requirement | Code Evidence | Verification |
| --- | --- | --- | --- |
| **M1** | Always-live `demo` match (3s), zero-pause transitions, monotonic `seq`, `cycle` separation, admin-only simulate | `backend/src/services/simulator/simulator.service.ts`, `match.controller.ts` | Tested: unit + integration (`innings_break` & `match_end` continuous tick) |
| **M2** | Deterministic score engine (overs, wides/no-balls, byes/leg-byes, run-outs, run rates) | `backend/src/services/cricket/scoreEngine.service.ts`, `shared/src/cricket.ts` | Tested: 15 unit tests |
| **M3** | WebSocket `/ws?matchId=<id>&since=<seq>`, 50-client fan-out < 1s, gap-free reconnect replay | `backend/src/services/websocket/*`, `frontend/src/services/websocket.service.ts` | Tested: 50 clients, 15 disconnected & reconnected (`15/15` recovered, `0` gaps, `0` dupes, `P99=51ms` local) |
| **M4** | Predictions (`0-5`, `6-10`, `11+`), server-state lock incl. wide/nb, 10/3/0, idempotent, live leaderboard | `backend/src/services/cricket/prediction.service.ts`, `leaderboard.service.ts` | Tested: concurrent duplicate (`201`+`409`), wide lock (`409`), idempotent scoring, snapshot-only block (`400`) |
| **M5** | Auth-required Fan Chat, `5 msgs/10s` (`429`), abuse filter (`422`), fail-closed AI moderation (`503`), real-time 2-client delivery | `backend/src/controllers/chat.controller.ts`, `rateLimit.middleware.ts`, `FanChatPanel.tsx` | Tested: `201`/`422`/`429` + 2nd WS client delivery + inline pending/rejected/rate-limited/retry UI |
| **M6** | One-line AI commentary for **every ball** (bounded async queue, `scriptBallId` persistent cache, numeric guard, fallback badges) | `backend/src/services/ai/commentary.service.ts`, `CommentaryPanel.tsx` | Tested: 4 dedicated M6 tests across dot/1/2/4/6/W/wide/no-ball + cache + hallucination guard |
| **M7** | Auth (`signup`/`login`/`logout` w/ `tokenVersion`), Bearer JWT, fan/admin RBAC | `backend/src/controllers/auth.controller.ts`, `auth.middleware.ts` | Tested: role escalation blocked, `401` unauth, `403` fan-on-admin, revoked JWT after logout |
| **G1** | Grounded Ask the Match AI (deterministic math + Gemini + numeric & player-stat association guards + refusal) | `backend/src/services/ai/askMatch.service.ts`, `quota.service.ts` | Tested: live `ai_verified` on `gemini-3.5-flash-lite`, swapped-stat guard, injection refusal |
| **G2** | Real CricketData.org adapter (centralized polling, budget, `snapshot_only`, comma-label fix) | `backend/src/services/cricket/providers/*` | Verified live (25 real matches synced, comma-label regression test) |
| **B1** | AI innings summary with exactly 3 factual highlights | `backend/src/services/ai/summary.service.ts` | Implemented (`innings_break` / `match_result` bullets) |
| **B2** | PWA installable app + offline cached scorecard + stale banner | `frontend/vite.config.ts`, `frontend/src/services/match.service.ts` | Build verified (`dist/sw.js` precaching 13 entries); install prompt manual check |
| **B3** | Opt-in persistent wicket notifications (`dedupKey`) | `backend/src/services/simulator/simulator.service.ts` | Implemented (`notificationPreferences.wickets`) |
| **B4** | Voice Ask the Match (`SpeechRecognition` + text fallback) | `frontend/src/components/ai/AskMatchPanel.tsx` | Implemented (manual mic test required) |
| **B5** | Optional Redis pub/sub + shared chat rate limiter | `backend/src/config/redis.ts`, `broadcaster.ts`, `rateLimit.middleware.ts` | Code complete; not live-tested (no local Redis) |

---

## Architecture Walkthrough

- **Gap-Free Reconnect Replay**: When a client connects to `/ws?matchId=demo&since=N`, the server marks `isReplaying = true` (buffering any incoming live balls), captures committed `highWaterSeq` from MongoDB, streams stored balls `N < seq <= highWaterSeq` in ascending batches of 200, then drains the buffer skipping any `seq <= lastSentSeq` before switching to live delivery.
- **Grounded AI Answers**: Questions go through prompt-injection blocking → intent detection → deterministic calculation → structured JSON facts → Gemini (`gemini-3.5-flash-lite`) phrasing → **two guards** (`validateNumbersAgainstFacts` + `validatePlayerStatAssociations`). Background jobs (`commentary`, `summary`) cap at 75% of `AI_DAILY_REQUEST_BUDGET` so 25% stays reserved for interactive `moderation` and `ask_match`.
- **Honest 100,000-Fan Scaling Bottlenecks**: A single Node.js process easily handles hundreds to a few thousand WS clients, but at **100,000 concurrent fans** the bottlenecks are (1) single-process memory/file descriptors & JSON serialization CPU during fan-out, (2) MongoDB write/read load if every client replays on a mass reconnect ("thundering herd"), and (3) a single Redis pub/sub channel. Scaling requires horizontally sharded WS gateway pods behind a load balancer, regional fan-out relays, Redis pub/sub (or NATS/Kafka) for cross-pod events, CDN-cached replay slices for `/balls?since=...`, and MongoDB Atlas replica-set read scaling.

## Dependency Audit Notes (`npm audit --omit=dev`)
- **0 vulnerabilities** after upgrading safely (no `--force` used): `mongoose@9.13.6` (`mongodb@7.9.1`), `zod@4.6.7`, and `@hookform/resolvers@5.2.2`. Deprecated Mongoose 9 `{ new: true }` options migrated to `{ returnDocument: 'after' }`.
