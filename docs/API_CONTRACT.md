# API Contract

Base URL (local): `http://localhost:5000/api`

Standard error response format:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Readable message"
  }
}
```

## Required Endpoints

| Method | Endpoint | Auth | Response / Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | `{"status":"ok"}` |
| `GET` | `/ready` | Public | Dependency readiness (no secrets) |
| `POST` | `/auth/signup` | Public | `201 {"token":"...","user":{...}}` (role forced to `fan`) |
| `POST` | `/auth/login` | Public | `200 {"token":"...","user":{...}}` |
| `GET` | `/auth/me` | Bearer | Current user profile |
| `POST` | `/auth/logout` | Bearer | Increments `tokenVersion` to invalidate JWT |
| `GET` | `/matches` | Public | Supports `status`, `format`, `source`, `search`, `page`, `limit` |
| `GET` | `/matches/:id` | Public | Match details + live viewer count |
| `GET` | `/matches/:id/balls?since=<seq>` | Public | `{"balls":[...]}` ascending order with `seq > since` |
| `GET` | `/matches/:id/scorecard` | Public | Full computed batting, bowling, extras, partnerships, FoW |
| `GET` | `/matches/:id/analytics` | Public | Runs/over, cumulative, momentum, boundary breakdown, win estimate |
| `GET` | `/matches/:id/commentary` | Public | Supports `filter=all\|boundaries\|wickets\|extras`, `beforeSeq`, `limit` |
| `GET` | `/matches/:id/insights` | Public | Grounded situation, last-5, highlights & result insights |
| `POST` | `/matches/:id/predictions` | Bearer | Body `{"innings":1,"over":5,"bucket":"6-10"}` (`over` zero-based) |
| `GET` | `/matches/:id/leaderboard` | Public | Match-specific rankings |
| `GET` | `/leaderboard?scope=global\|daily` | Public | Global / daily fan rankings |
| `GET` | `/predictions/me` | Bearer | User prediction history |
| `GET` | `/matches/:id/chat` | Public | Recent approved fan chat messages + reactions |
| `POST` | `/matches/:id/chat` | Bearer | Rate-limited (5 / 10s -> `429`), moderated (`422` blocked, `503` AI outage) |
| `POST` | `/matches/:id/reactions` | Bearer | Upsert reaction per user & event, broadcasts aggregate counts |
| `POST` | `/matches/:id/ask` | Optional | Body `{"question":"..."}` → `{"answer":"...","intent":"...","source":"..."}` |
| `POST` | `/matches/:id/simulate` | Admin | Body `{"action":"start\|pause\|resume\|status"}` |
| `GET` | `/users/me` | Bearer | Profile + global rank |
| `PATCH` | `/users/me` | Bearer | Update `name`, `avatar`, `notificationPreferences` (protected fields ignored) |
| `GET` | `/users/me/performance` | Bearer | Prediction summary, streaks, points by match, history |
| `POST` | `/users/me/favourites` | Bearer | Add favourite team ID |
| `DELETE` | `/users/me/favourites/:teamId` | Bearer | Remove favourite team ID |
| `GET` | `/notifications` | Bearer | Notifications + `unreadCount` |
| `PATCH` | `/notifications/:id/read` | Bearer | Mark single notification read |
| `PATCH` | `/notifications/read-all` | Bearer | Mark all read |
| `GET` | `/admin/overview` | Admin | System metrics, simulator state, provider & AI usage |
| `GET` | `/admin/chat` | Admin | Moderation queue |
| `PATCH` | `/admin/chat/:messageId` | Admin | Approve or remove message |
| `POST` | `/admin/users/:userId/mute` | Admin | Mute or unmute user |
| `POST` | `/admin/provider/sync` | Admin | Trigger manual CricketData sync within budget |
| `PATCH` | `/admin/matches/:id/toggle` | Admin | Enable/disable match visibility |
