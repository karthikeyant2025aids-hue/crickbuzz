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
- **Backend**: Node.js (>= 20), Express 4, TypeScript, MongoDB Atlas (Mongoose 8), `ws` WebSockets, Zod, JWT, `bcryptjs`, Helmet, CORS, Express Rate Limit, optional Redis (`ioredis`) multi-instance adapter.
- **AI**: Gemini API (`gemini-2.0-flash`) / optional Groq provider (`llama-3.1-8b-instant`) with strict daily quota tracking and deterministic fallbacks.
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
- [Deployment Guide (Vercel + Render + Atlas)](docs/DEPLOYMENT.md)
