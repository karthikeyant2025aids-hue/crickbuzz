import type { BallDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Match } from '../../models/Match.js';
import { toBallDTO } from '../../utils/mappers.js';
import { flushConnectionReplayBuffer } from './broadcaster.js';
import type { ClientConnection } from './subscriptionManager.js';

const MAX_REPLAY_BATCH = 200;

/**
 * Gap-free reconnect replay protocol:
 * 1. Connection is already registered with isReplaying = true (buffering live events).
 * 2. Capture committed high-water seq from MongoDB.
 * 3. Stream stored balls with since < seq <= highWaterSeq in ascending order.
 * 4. Drain buffered newer events in order, deduplicating any seq <= lastSentSeq.
 * 5. Switch connection to live mode (isReplaying = false).
 */
export async function replayMissedBalls(
  conn: ClientConnection,
  sinceSeq: number
): Promise<void> {
  const safeSince = Number.isFinite(sinceSeq) && sinceSeq >= 0 ? Math.floor(sinceSeq) : 0;

  try {
    const match = await Match.findOne({ matchId: conn.matchId })
      .select('lastSeq')
      .lean<{ lastSeq?: number } | null>();
    const highWaterSeq = match?.lastSeq ?? 0;

    if (highWaterSeq > safeSince) {
      if (conn.ws.readyState === 1) {
        conn.ws.send(
          JSON.stringify({
            type: 'replay_start',
            matchId: conn.matchId,
            fromSeq: safeSince + 1,
            toSeq: highWaterSeq,
          })
        );
      }

      let cursorSeq = safeSince;
      let replayedCount = 0;

      while (cursorSeq < highWaterSeq && conn.ws.readyState === 1) {
        const docs = await Ball.find({
          matchId: conn.matchId,
          seq: { $gt: cursorSeq, $lte: highWaterSeq },
        })
          .sort({ seq: 1 })
          .limit(MAX_REPLAY_BATCH)
          .lean();

        if (docs.length === 0) break;

        for (const doc of docs) {
          if (conn.ws.readyState !== 1) break;
          const ball: BallDTO = toBallDTO(doc as unknown as Parameters<typeof toBallDTO>[0]);
          if (ball.seq > conn.lastSentSeq) {
            conn.ws.send(
              JSON.stringify({
                type: 'ball',
                seq: ball.seq,
                matchId: ball.matchId,
                cycle: ball.cycle,
                data: ball,
              })
            );
            conn.lastSentSeq = ball.seq;
            replayedCount += 1;
          }
          cursorSeq = ball.seq;
        }
      }

      if (conn.ws.readyState === 1) {
        conn.ws.send(
          JSON.stringify({
            type: 'replay_end',
            matchId: conn.matchId,
            highWaterSeq,
            replayedCount,
          })
        );
      }
    } else {
      conn.lastSentSeq = Math.max(conn.lastSentSeq, safeSince);
    }
  } finally {
    // Drain buffered live events in order and switch to normal live delivery
    flushConnectionReplayBuffer(conn);
  }
}
