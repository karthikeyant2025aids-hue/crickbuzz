# Deployment Guide (Vercel + Render + MongoDB Atlas)

## 1. MongoDB Atlas
- Create a database user with read/write permissions to `krikbuzz_live`.
- Allow network access from your Render service IP range (or `0.0.0.0/0` only with a strong password).
- Copy the connection string into `MONGODB_URI` on the backend host **only**. Never expose it via `VITE_` variables.

## 2. Backend on Render (Always-On Service)
Use `render.yaml` in the repo root (or create a Web Service manually):
- **Build Command**: `npm install && npm run build:shared && npm run build:backend`
- **Start Command**: `node backend/dist/server.js`
- **Health Check Path**: `/api/health`
- **Plan Note**: Use a **persistent non-sleeping plan** (e.g., Render Starter) so the always-live demo simulator runs continuously without cold-sleep pauses.

Required environment variables on Render:
- `NODE_ENV=production`
- `MONGODB_URI`
- `JWT_SECRET` (random 32+ chars)
- `CLIENT_URL` (your Vercel URL, e.g., `https://krikbuzz-live.vercel.app`)
- `SIMULATOR_ENABLED=true`
- Optional: `CRICKET_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `REDIS_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`

Seed the production admin once via Render Shell:
```bash
npm run seed:admin
```

## 3. Frontend on Vercel
Use `vercel.json` in the repo root:
- **Build Command**: `npm run build:shared && npm run build:frontend`
- **Output Directory**: `frontend/dist`
- Environment variables on Vercel:
  - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
  - `VITE_WS_URL=wss://<your-render-service>.onrender.com/ws`

## 4. Verification After Deploy
- `GET https://<backend>/api/health` → `{"status":"ok"}`
- `GET https://<backend>/api/ready` → `{"status":"ready",...}`
- Open `https://<frontend>/matches/demo` and verify live WebSocket badge shows **Connected** and balls arrive every 3 seconds.
