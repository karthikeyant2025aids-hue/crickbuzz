import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { Ball } from '../../src/models/Ball.js';
import { Match } from '../../src/models/Match.js';
import { ensureDemoMatchSeeded, runSimulatorTick } from '../../src/services/simulator/simulator.service.js';

let mongod: MongoMemoryServer | null = null;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
  await connectDatabase(mongod.getUri());
  await ensureDemoMatchSeeded();
}, 60_000);

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Demo Simulator Self-Healing', () => {
  it('recovers automatically when Ball collection seq is ahead of Match.lastSeq (no E11000 deadlock)', async () => {
    const first = await runSimulatorTick();
    expect(first).not.toBeNull();
    expect(first!.seq).toBe(1);

    // Simulate a crash mid-tick: Ball seq=2 persisted, but Match.lastSeq stuck at 1
    const orphaned = await Ball.create({
      matchId: 'demo',
      cycle: 1,
      seq: 2,
      innings: 1,
      overNumber: 0,
      deliveryNumber: 2,
      displayOver: '0.2',
      battingTeamId: first!.battingTeamId,
      bowlingTeamId: first!.bowlingTeamId,
      batterId: first!.batterId,
      batterName: first!.batterName,
      nonStrikerId: first!.nonStrikerId,
      nonStrikerName: first!.nonStrikerName,
      bowlerId: first!.bowlerId,
      bowlerName: first!.bowlerName,
      batterRuns: 1,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penaltyRuns: 0, total: 0 },
      totalRuns: 1,
      extraType: 'none',
      isLegalDelivery: true,
      isWicket: false,
      commentaryText: '',
      commentaryType: 'fallback',
      commentaryStatus: 'fallback',
      scoreAfter: {
        runs: first!.scoreAfter.runs + 1,
        wickets: first!.scoreAfter.wickets,
        legalBalls: first!.scoreAfter.legalBalls + 1,
        overs: '0.2',
      },
      timestamp: new Date(),
    });
    expect(orphaned.seq).toBe(2);

    // Next tick MUST self-heal to seq=3 instead of failing with E11000 duplicate key on seq=2!
    const recovered = await runSimulatorTick();
    expect(recovered).not.toBeNull();
    expect(recovered!.seq).toBe(3);

    const updatedMatch = await Match.findOne({ matchId: 'demo' }).lean<{ lastSeq: number } | null>();
    expect(updatedMatch?.lastSeq).toBe(3);
  });
});
