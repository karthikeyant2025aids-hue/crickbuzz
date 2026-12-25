/**
 * Krikbuzz Live — WebSocket Fan-Out Load Test
 * Usage:
 *   WS_URL=ws://localhost:5000/ws MATCH_ID=demo CLIENTS=50 DURATION_MS=15000 node load-tests/ws-load-test.mjs
 */
import WebSocket from 'ws';

const WS_URL = process.env.WS_URL || 'ws://localhost:5000/ws';
const MATCH_ID = process.env.MATCH_ID || 'demo';
const CLIENTS = Number.parseInt(process.env.CLIENTS || '50', 10);
const DURATION_MS = Number.parseInt(process.env.DURATION_MS || '15000', 10);

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function main() {
  console.log(`Starting Krikbuzz Live WS Load Test: ${CLIENTS} clients -> ${WS_URL}?matchId=${MATCH_ID} for ${DURATION_MS}ms`);

  const stats = {
    connected: 0,
    failed: 0,
    closed: 0,
    duplicates: 0,
    gaps: 0,
    totalBallEvents: 0,
    latenciesMs: [],
    seqsByClient: [],
  };

  const sockets = [];
  const openPromises = [];

  for (let i = 0; i < CLIENTS; i += 1) {
    const seen = new Set();
    let maxSeq = 0;
    stats.seqsByClient.push(seen);

    const url = `${WS_URL}?matchId=${encodeURIComponent(MATCH_ID)}`;
    const ws = new WebSocket(url);
    sockets.push(ws);

    openPromises.push(
      new Promise((resolve) => {
        const timeout = setTimeout(() => {
          stats.failed += 1;
          resolve(false);
        }, 5000);

        ws.on('open', () => {
          clearTimeout(timeout);
          stats.connected += 1;
          resolve(true);
        });

        ws.on('error', () => {
          clearTimeout(timeout);
          stats.failed += 1;
          resolve(false);
        });
      })
    );

    ws.on('message', (raw) => {
      const receiveTime = Date.now();
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          stats.totalBallEvents += 1;
          if (seen.has(msg.seq)) {
            stats.duplicates += 1;
          } else {
            if (maxSeq > 0 && msg.seq > maxSeq + 1) {
              stats.gaps += msg.seq - (maxSeq + 1);
            }
            seen.add(msg.seq);
            if (msg.seq > maxSeq) maxSeq = msg.seq;
          }
          if (msg.data?.timestamp) {
            const emitted = Date.parse(msg.data.timestamp);
            if (Number.isFinite(emitted)) {
              stats.latenciesMs.push(Math.max(0, receiveTime - emitted));
            }
          }
        }
      } catch {
        // ignore parse errors
      }
    });

    ws.on('close', () => {
      stats.closed += 1;
    });
  }

  await Promise.all(openPromises);
  console.log(`Connected: ${stats.connected}/${CLIENTS} (failed: ${stats.failed})`);

  await new Promise((r) => setTimeout(r, DURATION_MS));

  const memMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
  const p50 = percentile(stats.latenciesMs, 50);
  const p95 = percentile(stats.latenciesMs, 95);
  const p99 = percentile(stats.latenciesMs, 99);
  const maxLat = stats.latenciesMs.length ? Math.max(...stats.latenciesMs) : 0;

  const uniqueSeqs = new Set();
  for (const s of stats.seqsByClient) for (const seq of s) uniqueSeqs.add(seq);

  console.log('\n=== LOAD TEST SUMMARY ===');
  console.log(JSON.stringify({
    clientsRequested: CLIENTS,
    clientsConnected: stats.connected,
    clientsFailed: stats.failed,
    uniqueBallsObserved: uniqueSeqs.size,
    totalBallDeliveriesReceived: stats.totalBallEvents,
    duplicateDeliveries: stats.duplicates,
    sequenceGapsDetected: stats.gaps,
    latencyMs: { p50, p95, p99, max: maxLat },
    harnessRssMb: memMb,
    withinOneSecondTarget: p99 <= 1000,
  }, null, 2));

  for (const ws of sockets) {
    try { ws.close(); } catch {}
  }
  process.exit(stats.failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Load test error:', err);
  process.exit(1);
});
