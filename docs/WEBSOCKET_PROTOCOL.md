# WebSocket Protocol & Gap-Free Reconnect

Endpoint: `ws://<host>/ws?matchId=demo&since=105` (optional `&token=<jwt>` for user-scoped notification events).

## Delivery Event Payload
```json
{
  "type": "ball",
  "seq": 106,
  "matchId": "demo",
  "cycle": 1,
  "data": { ... }
}
```

Other event types:
- `score_snapshot`
- `commentary`
- `chat`
- `chat_removed`
- `reaction`
- `prediction_result`
- `leaderboard`
- `innings_end`
- `match_end`
- `notification`
- `match_status`
- `replay_start` / `replay_end`
- `pong` / `error`

## Gap-Free Reconnect Replay Algorithm

When a client reconnects with `?matchId=demo&since=N`:
1. The server immediately registers the connection in `isReplaying = true` (buffering state).
2. The server reads the committed high-water `seq` from MongoDB (`Match.lastSeq`).
3. Any live balls emitted while replay runs are appended to the connection's bounded buffer (`maxBufferSize: 500`).
4. The server streams all stored balls with `since < seq <= highWaterSeq` in ascending order in batches of 200.
5. The server drains buffered live events in order, deduplicating any ball where `seq <= lastSentSeq`.
6. Once drained, the connection switches to live mode (`isReplaying = false`).
7. If the replay buffer overflows, the server closes the socket with code `4009` so the client safely reconnects and replays from its last applied `seq`.

## Backpressure & Heartbeat
- Heartbeat `ping`/`pong` every 30s terminates stale sockets.
- Slow consumers exceeding 1 MB `bufferedAmount` are closed with code `4013`.
- Client reconnect uses exponential backoff with random jitter and persists `lastSeq` per match in `localStorage`.
