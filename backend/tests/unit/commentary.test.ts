import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { BallDTO } from '@krikbuzz/shared';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { Ball } from '../../src/models/Ball.js';
import { Commentary } from '../../src/models/Commentary.js';
import { emptyExtras } from '../../src/services/cricket/scoreEngine.service.js';

const runAICompletionMock = vi.fn();
const broadcastToMatchMock = vi.fn();

vi.mock('../../src/services/ai/gemini.provider.js', () => ({
  runAICompletion: (...args: unknown[]) => runAICompletionMock(...args),
}));

vi.mock('../../src/services/websocket/broadcaster.js', () => ({
  broadcastToMatch: (...args: unknown[]) => broadcastToMatchMock(...args),
}));

import {
  clearCommentaryCacheForTests,
  recordAndBroadcastCommentary,
} from '../../src/services/ai/commentary.service.js';

let mongod: MongoMemoryServer;

function makeBallDTO(overrides: Partial<BallDTO>): BallDTO {
  return {
    matchId: 'demo',
    cycle: 1,
    seq: 1,
    innings: 1,
    overNumber: 0,
    deliveryNumber: 1,
    displayOver: '0.1',
    battingTeamId: 'team-emc',
    bowlingTeamId: 'team-hbk',
    batterId: 'emc-1',
    batterName: 'Aarav Mehta',
    nonStrikerId: 'emc-2',
    nonStrikerName: 'Kabir Nair',
    bowlerId: 'hbk-8',
    bowlerName: 'Harsh Tiwari',
    batterRuns: 0,
    extras: emptyExtras(),
    totalRuns: 0,
    extraType: 'none',
    isLegalDelivery: true,
    isWicket: false,
    scriptBallId: 'demo-i1-001',
    scoreAfter: { runs: 0, wickets: 0, legalBalls: 1, overs: '0.1' },
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

async function seedBallDoc(b: BallDTO) {
  await Ball.create({
    ...b,
    timestamp: new Date(b.timestamp),
  });
}

async function waitForAsyncQueue() {
  await new Promise((r) => setTimeout(r, 120));
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
  await connectDatabase(mongod.getUri());
}, 60_000);

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  clearCommentaryCacheForTests();
  runAICompletionMock.mockReset();
  broadcastToMatchMock.mockReset();
  await Ball.deleteMany({});
  await Commentary.deleteMany({});
});

describe('M6 — Every-Ball AI Commentary Pipeline', () => {
  it('generates fallback immediately and upgrades EVERY delivery type asynchronously (dot, single, double, 4, 6, wicket, wide, no-ball)', async () => {
    const cases: { name: string; overrides: Partial<BallDTO>; aiLine: string }[] = [
      {
        name: 'dot ball',
        overrides: { seq: 1, scriptBallId: 's-dot', totalRuns: 0, batterRuns: 0 },
        aiLine: '0.1: Harsh Tiwari keeps it tight to Aarav Mehta, 0 runs.',
      },
      {
        name: 'single',
        overrides: { seq: 2, scriptBallId: 's-1', totalRuns: 1, batterRuns: 1, scoreAfter: { runs: 1, wickets: 0, legalBalls: 2, overs: '0.2' } },
        aiLine: '0.1: Aarav Mehta takes 1 run off Harsh Tiwari.',
      },
      {
        name: 'double',
        overrides: { seq: 3, scriptBallId: 's-2', totalRuns: 2, batterRuns: 2, scoreAfter: { runs: 3, wickets: 0, legalBalls: 3, overs: '0.3' } },
        aiLine: '0.1: Aarav Mehta collects 2 runs, score moves to 3/0.',
      },
      {
        name: 'four',
        overrides: { seq: 4, scriptBallId: 's-4', totalRuns: 4, batterRuns: 4, scoreAfter: { runs: 7, wickets: 0, legalBalls: 4, overs: '0.4' } },
        aiLine: 'FOUR! 4 runs for Aarav Mehta, score is 7/0.',
      },
      {
        name: 'six',
        overrides: { seq: 5, scriptBallId: 's-6', totalRuns: 6, batterRuns: 6, scoreAfter: { runs: 13, wickets: 0, legalBalls: 5, overs: '0.5' } },
        aiLine: 'SIX! 6 runs added by Aarav Mehta, total 13/0.',
      },
      {
        name: 'wicket',
        overrides: { seq: 6, scriptBallId: 's-w', isWicket: true, dismissalType: 'bowled', dismissedPlayerName: 'Aarav Mehta', scoreAfter: { runs: 13, wickets: 1, legalBalls: 6, overs: '1.0' } },
        aiLine: 'WICKET! Harsh Tiwari bowls Aarav Mehta, 13/1.',
      },
      {
        name: 'wide',
        overrides: { seq: 7, scriptBallId: 's-wd', extraType: 'wide', isLegalDelivery: false, extras: { ...emptyExtras(), wides: 1, total: 1 }, totalRuns: 1, scoreAfter: { runs: 14, wickets: 1, legalBalls: 6, overs: '1.0' } },
        aiLine: 'Wide ball by Harsh Tiwari, 1 extra run added.',
      },
      {
        name: 'no-ball',
        overrides: { seq: 8, scriptBallId: 's-nb', extraType: 'no_ball', isLegalDelivery: false, extras: { ...emptyExtras(), noBalls: 1, total: 1 }, totalRuns: 1, scoreAfter: { runs: 15, wickets: 1, legalBalls: 6, overs: '1.0' } },
        aiLine: 'No-ball! 1 run added, score 15/1.',
      },
    ];

    runAICompletionMock.mockImplementation(async (req: { userPrompt: string }) => {
      const facts = JSON.parse(req.userPrompt);
      const match = cases.find((c) => c.overrides.isWicket === facts.isWicket && c.overrides.extraType === facts.extraType && (c.overrides.totalRuns ?? 0) === facts.totalRuns);
      return { text: match?.aiLine || 'Factual AI commentary.', provider: 'gemini', model: 'gemini-3.5-flash-lite', tokenUsage: 20 };
    });

    for (const c of cases) {
      const b = makeBallDTO(c.overrides);
      await seedBallDoc(b);
      await recordAndBroadcastCommentary(b);
    }

    // Immediate fallback broadcast MUST happen synchronously for every ball
    expect(broadcastToMatchMock.mock.calls.length).toBeGreaterThanOrEqual(cases.length);
    const firstFallback = broadcastToMatchMock.mock.calls[0][1];
    expect(firstFallback.type).toBe('commentary');
    expect(firstFallback.data.generationType).toBe('fallback');

    await waitForAsyncQueue();

    // Every single ball MUST now have exactly 1 persisted commentary doc upgraded to 'ai'
    for (const c of cases) {
      const seq = c.overrides.seq!;
      const docs = await Commentary.find({ matchId: 'demo', ballSeq: seq }).lean();
      expect(docs.length).toBe(1);
      expect(docs[0].generationType).toBe('ai');
      const ballDoc = await Ball.findOne({ matchId: 'demo', seq }).lean();
      expect(ballDoc?.commentaryType).toBe('ai');
    }
    expect(runAICompletionMock).toHaveBeenCalledTimes(cases.length);
  });

  it('rejects hallucinated numbers in AI commentary and retains deterministic fallback', async () => {
    runAICompletionMock.mockResolvedValue({
      text: 'Aarav Mehta hits a massive 12 runs to reach 99/0!',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      tokenUsage: 18,
    });

    const ball = makeBallDTO({ seq: 21, scriptBallId: 'halluc-1', batterRuns: 4, totalRuns: 4, scoreAfter: { runs: 4, wickets: 0, legalBalls: 1, overs: '0.1' } });
    await seedBallDoc(ball);
    await recordAndBroadcastCommentary(ball);
    await waitForAsyncQueue();

    const doc = await Commentary.findOne({ matchId: 'demo', ballSeq: 21 }).lean();
    expect(doc?.generationType).toBe('fallback');
    expect(doc?.text).toContain('FOUR!');
  });

  it('reuses cached AI commentary across demo cycles for identical scriptBallId with 0 extra AI calls', async () => {
    runAICompletionMock.mockResolvedValue({
      text: 'Harsh Tiwari bowls to Aarav Mehta, 4 runs scored, total 4/0.',
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      tokenUsage: 22,
    });

    const cycle1Ball = makeBallDTO({ cycle: 1, seq: 101, scriptBallId: 'demo-i1-cache', batterRuns: 4, totalRuns: 4, scoreAfter: { runs: 4, wickets: 0, legalBalls: 1, overs: '0.1' } });
    await seedBallDoc(cycle1Ball);
    await recordAndBroadcastCommentary(cycle1Ball);
    await waitForAsyncQueue();
    expect(runAICompletionMock).toHaveBeenCalledTimes(1);

    // Cycle 2 repeats the same scriptBallId with a higher monotonic seq
    const cycle2Ball = makeBallDTO({ cycle: 2, seq: 350, scriptBallId: 'demo-i1-cache', batterRuns: 4, totalRuns: 4, scoreAfter: { runs: 4, wickets: 0, legalBalls: 1, overs: '0.1' } });
    await seedBallDoc(cycle2Ball);
    await recordAndBroadcastCommentary(cycle2Ball);
    await waitForAsyncQueue();

    // Still only 1 AI call!
    expect(runAICompletionMock).toHaveBeenCalledTimes(1);
    const c2Doc = await Commentary.findOne({ matchId: 'demo', ballSeq: 350 }).lean();
    expect(c2Doc?.generationType).toBe('ai');
    expect(c2Doc?.text).toContain('4 runs scored');
  });

  it('keeps deterministic fallback commentary gracefully when AI fails', async () => {
    runAICompletionMock.mockResolvedValue(null);

    const ball = makeBallDTO({ seq: 30, scriptBallId: 'fail-1', totalRuns: 0, batterRuns: 0 });
    await seedBallDoc(ball);
    await recordAndBroadcastCommentary(ball);
    await waitForAsyncQueue();

    const doc = await Commentary.findOne({ matchId: 'demo', ballSeq: 30 }).lean();
    expect(doc?.generationType).toBe('fallback');
    expect(doc?.text).toContain('Dot ball');
  });
});
