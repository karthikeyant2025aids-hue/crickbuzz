import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import WebSocket from 'ws';
import { createApp } from '../backend/dist/app.js';
import { connectDatabase, disconnectDatabase } from '../backend/dist/config/database.js';
import { attachWebSocketServer, closeWebSocketServer } from '../backend/dist/services/websocket/websocket.server.js';
import { ensureDemoMatchSeeded, runSimulatorTick } from '../backend/dist/services/simulator/simulator.service.js';

const CLIENTS = 50;
const DISCONNECT_COUNT = 15;
const PHASE1_TICKS = 5;
const PHASE2_TICKS = 5; // emitted while 15 clients are offline
const PHASE3_TICKS = 4; // emitted after all 15 reconnect
const TOTAL_TICKS = PHASE1_TICKS + PHASE2_TICKS + PHASE3_TICKS;

function pct(arr, p) {
  if (arr.length === 0) return 0;
  return arr[Math.min(arr.length - 1, Math.ceil((p / 100) * arr.length) - 1)];
}

async function main() {
  const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
  await connectDatabase(mongod.getUri());
  await ensureDemoMatchSeeded();

  const app = createApp();
  const server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseWs = `ws://127.0.0.1:${port}/ws`;

  const state = Array.from({ length: CLIENTS }, () => ({
    ws: null,
    seen: new Set(),
    lastSeq: 0,
    duplicates: 0,
    gaps: 0,
  }));
  const liveLatencies = [];

  const attachClient = (i, since = null, recordLatency = true) =>
    new Promise((resolve) => {
      const url =
        since !== null
          ? `${baseWs}?matchId=demo&since=${since}`
          : `${baseWs}?matchId=demo`;
      const ws = new WebSocket(url);
      state[i].ws = ws;
      ws.on('open', () => resolve());
      ws.on('message', (raw) => {
        const now = Date.now();
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          if (state[i].seen.has(msg.seq)) {
            state[i].duplicates += 1;
          } else {
            if (since === null && state[i].lastSeq > 0 && msg.seq > state[i].lastSeq + 1) {
              state[i].gaps += msg.seq - (state[i].lastSeq + 1);
            }
            state[i].seen.add(msg.seq);
            if (msg.seq > state[i].lastSeq) state[i].lastSeq = msg.seq;
          }
          if (recordLatency && msg.data?.timestamp) {
            const emitted = Date.parse(msg.data.timestamp);
            if (Number.isFinite(emitted)) liveLatencies.push(Math.max(0, now - emitted));
          }
        }
      });
    });

  // Connect all 50 clients
  await Promise.all(Array.from({ length: CLIENTS }, (_, i) => attachClient(i)));

  // Phase 1: all 50 online
  for (let t = 0; t < PHASE1_TICKS; t += 1) {
    await runSimulatorTick();
    await new Promise((r) => setTimeout(r, 80));
  }
  await new Promise((r) => setTimeout(r, 200));

  // Disconnect 15 clients mid-stream
  for (let i = 0; i < DISCONNECT_COUNT; i += 1) {
    state[i].ws.close();
  }
  await new Promise((r) => setTimeout(r, 100));

  // Phase 2: emit 5 balls while those 15 clients are disconnected
  for (let t = 0; t < PHASE2_TICKS; t += 1) {
    await runSimulatorTick();
    await new Promise((r) => setTimeout(r, 80));
  }

  // Reconnect the 15 clients with their last processed seq while Phase 3 starts!
  const reconnectPromises = [];
  for (let i = 0; i < DISCONNECT_COUNT; i += 1) {
    reconnectPromises.push(attachClient(i, state[i].lastSeq, false));
  }
  for (let t = 0; t < PHASE3_TICKS; t += 1) {
    await runSimulatorTick();
    await new Promise((r) => setTimeout(r, 80));
  }
  await Promise.all(reconnectPromises);
  await new Promise((r) => setTimeout(r, 500));

  liveLatencies.sort((a, b) => a - b);
  const fullClients = state.filter((s) => s.seen.size === TOTAL_TICKS).length;
  const reconnectedFull = state.slice(0, DISCONNECT_COUNT).filter((s) => s.seen.size === TOTAL_TICKS).length;
  const totalMissing = state.reduce((sum, s) => sum + Math.max(0, TOTAL_TICKS - s.seen.size), 0);
  const totalDuplicates = state.reduce((sum, s) => sum + s.duplicates, 0);

  console.log(
    JSON.stringify(
      {
        clientsTotal: CLIENTS,
        clientsDisconnectedAndReconnected: DISCONNECT_COUNT,
        totalBallsEmitted: TOTAL_TICKS,
        clientsReceivingAllBalls: fullClients,
        reconnectedClientsRecovered100Pct: `${reconnectedFull}/${DISCONNECT_COUNT}`,
        totalMissingBallsAcrossAllClients: totalMissing,
        totalDuplicatesAcrossAllClients: totalDuplicates,
        liveLatencyMs: {
          p50: pct(liveLatencies, 50),
          p95: pct(liveLatencies, 95),
          p99: pct(liveLatencies, 99),
          max: liveLatencies[liveLatencies.length - 1] ?? 0,
        },
        withinOneSecondTarget: pct(liveLatencies, 99) <= 1000,
        rssMb: Number((process.memoryUsage().rss / 1048576).toFixed(1)),
      },
      null,
      2
    )
  );

  for (const s of state) {
    try { s.ws.close(); } catch {}
  }
  await closeWebSocketServer();
  await new Promise((r) => server.close(r));
  await disconnectDatabase();
  await mongod.stop();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
