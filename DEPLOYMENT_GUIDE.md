# Krikbuzz Live — Production Cloud Deployment Guide

Target stack:
- **Database**: MongoDB Atlas (free M0 cluster works cleanly)
- **Backend + WebSocket**: Render (`render.yaml`, persistent Node.js web service)
- **Frontend + PWA**: Vercel (`vercel.json`, Vite SPA from monorepo root)

> **Security rule**: Never commit `.env` files or paste API keys, database passwords, or JWT secrets into Git or frontend `VITE_*` variables.

---

## Step 1 — Push Latest Verified Code to GitHub
1. Create an empty repository named `krikbuzz-live` on GitHub.
2. From the project root:
   ```cmd
   git remote add origin https://github.com/<YOUR_USERNAME>/krikbuzz-live.git
   git push -u origin main
   ```
3. Confirm `.env` files are **not** on GitHub (they are excluded by `.gitignore`).

---

## Step 2 — Configure MongoDB Atlas (Cloud Database)
> Render cannot connect to local `mongodb://127.0.0.1:27018`. You need a cloud MongoDB URI (you can still browse it with **MongoDB Compass** using the same Atlas URI).

1. Sign in to https://cloud.mongodb.com and create a **Free M0** cluster.
2. Under **Database Access**, create a database user (e.g., `krikbuzz_app`) with a strong password and `readWrite` role on database `krikbuzz_live`.
3. Under **Network Access**, allow access from Render (temporary `0.0.0.0/0` for easy setup, or Render's outbound IPs).
4. Under **Clusters → Connect → Drivers**, copy the connection string and specify the DB name:
   ```text
   mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER_HOST>/krikbuzz_live?retryWrites=true&w=majority
   ```
5. Save it for Step 3 (`MONGODB_URI`). Do **not** commit it.

---

## Step 3 — Deploy Backend & WebSocket on Render
1. Go to https://dashboard.render.com → **New +** → **Blueprint**.
2. Connect your `krikbuzz-live` GitHub repository. Render automatically detects [render.yaml](render.yaml).
3. **Important hosting note**:
   - `render.yaml` specifies **`plan: starter`** (~$7/month) so the 3-second demo simulator stays running continuously 24/7 without cold-sleep pauses.
   - Render's Free tier sleeps after ~15 minutes of inactivity, pausing the simulator until the next HTTP request arrives.
   - Do **not** manually set `PORT`; Render injects the platform `PORT` automatically and `backend/src/config/env.ts` reads `process.env.PORT`.
4. Fill in these **secret / `sync: false` environment variables** in Render Dashboard:
   - `MONGODB_URI` — your MongoDB Atlas URI from Step 2
   - `JWT_SECRET` — strong random 32+ character string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `CLIENT_URL` — set to your Vercel URL after Step 4 (e.g., `https://krikbuzz-live.vercel.app`; comma-separate multiple origins if needed)
   - `CRICKET_API_KEY` — *(optional, regenerate in CricketData.org dashboard before production use)*
   - `GEMINI_API_KEY` — *(optional, rotate in Google AI Studio before production use)*
   - `GROQ_API_KEY` — *(optional fallback AI provider)*
   - `REDIS_URL` — *(optional managed Redis URL for multi-instance WebSocket scaling)*
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` — *(used only once by `npm run seed:admin`)*
5. Already pre-configured in `render.yaml`:
   - `NODE_ENV=production`
   - `JWT_EXPIRES_IN=7d`
   - `SIMULATOR_ENABLED=true`
   - `SIMULATOR_INTERVAL_MS=3000`
   - `CRICKET_PROVIDER=cricketdata`
   - `CRICKET_API_BASE_URL=https://api.cricapi.com/v1`
   - `CRICKET_POLL_INTERVAL_MS=180000`
   - `CRICKET_DAILY_REQUEST_BUDGET=80`
   - `AI_PROVIDER=gemini`
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `AI_DAILY_REQUEST_BUDGET=300` (background jobs capped at 75%; 25% reserved for interactive chat moderation & Ask AI)
6. Deploy and verify:
   - `GET https://<YOUR_RENDER_HOST>/api/health` → `{"status":"ok"}`
   - `GET https://<YOUR_RENDER_HOST>/api/ready` → `{"status":"ready","dependencies":{"mongodb":"connected",...}}`
7. *(Optional)* Seed your production admin account from Render **Shell**:
   ```bash
   npm run seed:admin
   ```

---

## Step 4 — Deploy Frontend & PWA on Vercel
1. Go to https://vercel.com/new and import your `krikbuzz-live` GitHub repository.
2. **Keep Root Directory as `.` (repository root)** — required so `@krikbuzz/shared` compiles before `@krikbuzz/frontend`.
3. [vercel.json](vercel.json) automatically applies:
   - Framework: `vite`
   - Install Command: `npm install --include=dev`
   - Build Command: `npm run build:shared && npm run build:frontend`
   - Output Directory: `frontend/dist`
   - SPA Rewrite: `/(.*) → /index.html` (ensures refreshing `/matches/demo`, `/leaderboard`, `/profile`, etc. never 404s)
   - `Cache-Control: public, max-age=0, must-revalidate` on `/sw.js` and `/index.html`
4. Add **ONLY** these two public environment variables in Vercel Project Settings → Environment Variables (never add backend secrets!):
   - `VITE_API_URL` = `https://<YOUR_RENDER_HOST>/api`
   - `VITE_WS_URL` = `wss://<YOUR_RENDER_HOST>/ws`
5. Click **Deploy**.
6. Go back to **Render → Environment** and update `CLIENT_URL` to your exact Vercel URL (`https://<YOUR_PROJECT>.vercel.app`), then trigger a backend redeploy so CORS and WebSocket origin validation allow your frontend.

---

## Step 5 — Complete Environment Variable Reference (Names Only)

### Backend (Render)
| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | **Yes** | MongoDB Atlas SRV URI |
| `JWT_SECRET` | **Yes** | Min 16 chars (use 32+ random bytes) |
| `CLIENT_URL` | **Yes** | Exact Vercel HTTPS origin(s), comma-separated |
| `NODE_ENV` | Yes (`production`) | Enables strict CORS, WS origin checks, secret-safe error responses |
| `JWT_EXPIRES_IN` | Optional (`7d`) | JWT lifetime |
| `SIMULATOR_ENABLED` | Optional (`true`) | Auto-starts 3s `demo` match on boot |
| `SIMULATOR_INTERVAL_MS` | Optional (`3000`) | Delivery cadence |
| `CRICKET_PROVIDER` | Optional (`cricketdata`) | Provider adapter name |
| `CRICKET_API_KEY` | Optional | CricketData.org key |
| `CRICKET_API_BASE_URL` | Optional | `https://api.cricapi.com/v1` |
| `CRICKET_POLL_INTERVAL_MS` | Optional (`180000`) | Polling interval (ms) |
| `CRICKET_DAILY_REQUEST_BUDGET` | Optional (`80`) | Daily API hit ceiling |
| `AI_PROVIDER` | Optional (`gemini`) | `gemini` or `groq` |
| `GEMINI_API_KEY` | Optional | Google AI Studio key |
| `GEMINI_MODEL` | Optional (`gemini-3.5-flash-lite`) | Verified active model ID |
| `GROQ_API_KEY` | Optional | Fallback LLM provider |
| `GROQ_MODEL` | Optional (`llama-3.1-8b-instant`) | Groq model ID |
| `AI_DAILY_REQUEST_BUDGET` | Optional (`300`) | Daily AI cap (75% bg / 25% interactive) |
| `REDIS_URL` | Optional | Enables multi-instance WS pub/sub |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed script only | Used by `npm run seed:admin` |

### Frontend (Vercel)
| Variable | Required | Example |
| --- | --- | --- |
| `VITE_API_URL` | **Yes** | `https://<render-service>.onrender.com/api` |
| `VITE_WS_URL` | **Yes** | `wss://<render-service>.onrender.com/ws` |

---

## Step 6 — Post-Deploy Smoke Test Checklist
- [ ] `https://<render>/api/health` returns `{"status":"ok"}`
- [ ] `https://<render>/api/ready` returns `mongodb: "connected"`
- [ ] `https://<vercel>/matches/demo` shows **Connected** (over `wss://`) and ticks every 3s
- [ ] Refresh directly on `/matches/demo`, `/leaderboard`, and `/profile` (no 404)
- [ ] Open two browser sessions and confirm identical live deliveries and chat messages
- [ ] Optional: run load test against production:
  ```cmd
  set WS_URL=wss://<YOUR_RENDER_HOST>/ws
  set MATCH_ID=demo
  set CLIENTS=50
  set DURATION_MS=15000
  node load-tests\ws-load-test.mjs
  ```
