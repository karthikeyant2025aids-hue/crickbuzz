import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import WebSocket from 'ws';
import { createApp } from '../backend/dist/app.js';
import { connectDatabase, disconnectDatabase } from '../backend/dist/config/database.js';
import { attachWebSocketServer, closeWebSocketServer } from '../backend/dist/services/websocket/websocket.server.js';
import { ensureDemoMatchSeeded, runSimulatorTick } from '../backend/dist/services/simulator/simulator.service.js';

const CLIENTS = Number.parseInt(process.env.CLIENTS || '50', 10);
const TICKS = Number.parseInt(process.env.TICKS || '10', 10);

async function main() {
  const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
  await connectDatabase(mongod.getUri());
  await ensureDemoMatchSeeded();

  const app = createApp();
  const server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const wsUrl = `ws://127.0.0.1:${port}/ws?matchId=demo`;

  const sockets = [];
  const seen = Array.from({ length: CLIENTS }, () => new Set());
  const latencies = [];
  let connected = 0;
  let duplicates = 0;
  let gaps = 0;

  await Promise.all(
    Array.from({ length: CLIENTS }, (_, i) =>
      new Promise((resolve) => {
        const ws = new WebSocket(wsUrl);
        sockets.push(ws);
        let lastSeq = 0;
        ws.on('open', () => {
          connected += 1;
          resolve();
        });
        ws.on('message', (raw) => {
          const now = Date.now();
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'ball') {
            if (seen[i].has(msg.seq)) duplicates += 1;
            else {
              if (lastSeq > 0 && msg.seq > lastSeq + 1) gaps += msg.seq - (lastSeq + 1);
              seen[i].add(msg.seq);
              lastSeq = msg.seq;
            }
            const emitted = Date.parse(msg.data?.timestamp);
            if (Number.isFinite(emitted)) latencies.push(Math.max(0, now - emitted));
          }
        });
      })
    )
  );

  for (let t = 0; t < TICKS; t += 1) {
    await runSimulatorTick();
    await new Promise((r) => setTimeout(r, 80));
  }
  await new Promise((r) => setTimeout(r, 400));

  latencies.sort((a, b) => a - b);
  const pct = (p) =>
    latencies.length
      ? latencies[Math.min(latencies.length - 1, Math.ceil((p / 100) * latencies.length) - 1)]
      : 0;
  const fullDeliveries = seen.filter((s) => s.size === TICKS).length;

  console.log(
    JSON.stringify(
      {
        clientsRequested: CLIENTS,
        clientsConnected: connected,
        ticksEmitted: TICKS,
        expectedTotalEvents: CLIENTS * TICKS,
        actualTotalEvents: latencies.length,
        clientsReceivingAllBalls: fullDeliveries,
        duplicates,
        gaps,
        latencyMs: {
          p50: pct(50),
          p95: pct(95),
          p99: pct(99),
          max: latencies[latencies.length - 1] ?? 0,
        },
        withinOneSecondTarget: pct(99) <= 1000,
        rssMb: Number((process.memoryUsage().rss / 1048576).toFixed(1)),
      },
      null,
      2
    )
  );

  for (const ws of sockets) ws.close();
  await closeWebSocketServer();
  await new Promise((r) => server.close(r));
  await disconnectDatabase();
  await mongod.stop();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
