# Cricket Provider Setup (CricketData.org / CricAPI v1)

Krikbuzz Live ships with a provider-independent adapter (`CricketDataProvider`) and an initial implementation for **CricketData.org (CricAPI v1)**.

## Verified Endpoints Used
Base URL: `https://api.cricapi.com/v1`
- `GET /currentMatches?apikey=...&offset=0`
- `GET /matches?apikey=...&offset=0`
- `GET /match_info?apikey=...&id=<MATCH_ID>`
- `GET /match_scorecard?apikey=...&id=<MATCH_ID>` (Fantasy-enabled matches only)
- `GET /match_squad?apikey=...&id=<MATCH_ID>` (Fantasy-enabled matches only)

## Setup Steps
1. Sign up at https://cricketdata.org/ and copy your API key.
2. Add to `backend/.env`:
   ```env
   CRICKET_PROVIDER=cricketdata
   CRICKET_API_KEY=your_api_key_here
   CRICKET_API_BASE_URL=https://api.cricapi.com/v1
   CRICKET_POLL_INTERVAL_MS=180000
   CRICKET_DAILY_REQUEST_BUDGET=80
   ```
3. Restart the backend (or click **Manual Sync** in the Admin Dashboard).

## Honest Limitations
- The CricketData.org free plan provides **100 requests/day**, and scores may be delayed.
- Public v1 endpoints return **score snapshots**, not guaranteed ball-by-ball feeds. Krikbuzz Live explicitly marks these matches as `snapshot_only`, displays "Last updated" / "Data delayed", disables next-over predictions where exact lock timing is unavailable, and **never** fabricates ball-by-ball events or player actions.
- If `CRICKET_API_KEY` is omitted, the always-live `demo` simulator continues working with all features enabled.
