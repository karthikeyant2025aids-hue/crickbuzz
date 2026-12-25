# Verification & Load Test Report

Generated from actual runs in the Krikbuzz Live workspace (Node.js v26.13.1, Windows).

## Build Verification
- `@krikbuzz/shared`: `tsc -p tsconfig.json` — **PASS (0 errors)**
- `@krikbuzz/backend`: `tsc -p tsconfig.json` — **PASS (0 errors)**
- `@krikbuzz/frontend`: `tsc -p tsconfig.json --noEmit && vite build` — **PASS (0 errors)**
  - PWA Service Worker generated: `dist/sw.js` (`precache 13 entries`, `933.32 KiB`)

## Automated Tests (`npm run test`)
- **Backend (`vitest run`)**: **2 test files passed, 12/12 tests passed**
  - `tests/unit/scoreEngine.test.ts` (10 tests): overs notation (`4.3` = 27 balls), zero-ball division safety, prediction buckets & scoring (10/3/0), wides/no-balls/byes/leg-byes/run-outs, bowler wicket rules, CricketData `snapshot_only` normalizer, AI numeric hallucination guard, local abuse filter, deterministic demo script variety.
  - `tests/integration/api.test.ts` (2 tests using real `mongodb-memory-server`):
    - `GET /api/health` returns exact `{"status":"ok"}`.
    - Signup role-escalation blocked (`role: "admin"` forced to `"fan"`), duplicate email `409`, wrong password `401`, fan forbidden on admin simulator `403`, admin starts simulator `200`, prediction submit `201`, duplicate prediction `409`, prediction locked on 1st ball `409`, real-time WS delivery, `GET /api/matches/demo/balls?since=2`, gap-free WS reconnect replay (`?since=2`), leaderboard update, chat approved `201`, abusive chat blocked `422`, chat rate limit (5 / 10s) `429`, Ask the Match grounded answer & prompt-injection guard (`source: "refused"`).
- **Frontend (`vitest run`)**: **1 test file passed, 2/2 tests passed**

## Bug Caught & Fixed During Integration Testing
- `mongoose.set('sanitizeFilter', true)` in `backend/src/config/database.ts` wrapped internal Mongoose `$gt` query operators, causing `GET /api/matches/demo/balls?since=2` to return HTTP 500 `CastError`. Removed global `sanitizeFilter` because all user inputs are strictly validated via Zod and explicit allowlists before querying. Re-verified with full integration suite passing.

## 50-Client WebSocket Fan-Out Load Test
Command: `node load-tests/run-embedded-50.mjs` (in-process Express + `ws` + `mongodb-memory-server`):

```json
{
  "clientsRequested": 50,
  "clientsConnected": 50,
  "ticksEmitted": 10,
  "expectedTotalEvents": 500,
  "actualTotalEvents": 500,
  "clientsReceivingAllBalls": 50,
  "duplicates": 0,
  "gaps": 0,
  "latencyMs": {
    "p50": 18,
    "p95": 39,
    "p99": 40,
    "max": 40
  },
  "withinOneSecondTarget": true,
  "rssMb": 130.9
}
```

## Notes / Limitations
- Load test ran locally over loopback (`127.0.0.1`) against embedded MongoDB. Real-world internet latency across Render/Atlas/browsers will add network RTT; re-run `load-tests/ws-load-test.mjs` against your staging deployment URL to measure production latency.
- External integrations (`MONGODB_URI` Atlas cluster, `CRICKET_API_KEY`, `GEMINI_API_KEY` / `GROQ_API_KEY`, `REDIS_URL`, Vercel/Render deploy URLs) require user-provided credentials and were not exercised against live third-party services in this workspace.
