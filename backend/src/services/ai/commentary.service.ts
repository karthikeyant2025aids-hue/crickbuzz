import type { BallDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Commentary } from '../../models/Commentary.js';
import { toCommentaryDTO } from '../../utils/mappers.js';
import { broadcastToMatch } from '../websocket/broadcaster.js';
import { validateNumbersAgainstFacts } from './askMatch.service.js';
import { runAICompletion } from './gemini.provider.js';

const scriptCommentaryCache = new Map<string, string>();
const MAX_SCRIPT_CACHE = 600;

// Bounded background async queue so AI commentary runs for EVERY ball without blocking delivery broadcasts
const MAX_QUEUE_SIZE = 120;
const MAX_CONCURRENCY = 2;
const MAX_RETRIES = 1;

interface CommentaryJob {
  ball: BallDTO;
  attempt: number;
}

const queue: CommentaryJob[] = [];
let activeWorkers = 0;

export function getCommentaryQueueStats() {
  return {
    queued: queue.length,
    activeWorkers,
    cachedScriptBalls: scriptCommentaryCache.size,
  };
}

export function clearCommentaryCacheForTests() {
  scriptCommentaryCache.clear();
  queue.length = 0;
}

/**
 * Generates an instant factual fallback line strictly from stored delivery fields.
 * Never invents shot direction, ball speed, or player action.
 */
export function generateFallbackCommentary(ball: BallDTO): string {
  const prefix = `${ball.bowlerName} to ${ball.batterName}`;
  if (ball.isWicket) {
    const dismissal = ball.dismissalType ? ball.dismissalType.replace('_', ' ') : 'out';
    const who = ball.dismissedPlayerName || ball.batterName;
    return `WICKET! ${prefix}, ${who} is ${dismissal}${ball.fielderName ? ` (${ball.fielderName})` : ''}. Score: ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}.`;
  }
  if (ball.extraType === 'wide') {
    return `${prefix}, wide ball — ${ball.totalRuns} extra run${ball.totalRuns === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'no_ball') {
    return `${prefix}, no-ball! ${ball.totalRuns} total run${ball.totalRuns === 1 ? '' : 's'} recorded on the delivery.`;
  }
  if (ball.extraType === 'bye') {
    return `${prefix}, ${ball.extras.byes} bye${ball.extras.byes === 1 ? '' : 's'} taken.`;
  }
  if (ball.extraType === 'leg_bye') {
    return `${prefix}, ${ball.extras.legByes} leg-bye${ball.extras.legByes === 1 ? '' : 's'} added.`;
  }
  if (ball.batterRuns === 6) {
    return `SIX! ${prefix}, 6 runs scored. Total moves to ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}.`;
  }
  if (ball.batterRuns === 4) {
    return `FOUR! ${prefix}, 4 runs added. Score is now ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}.`;
  }
  if (ball.totalRuns === 0) {
    return `${prefix}, no run. Dot ball.`;
  }
  return `${prefix}, ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}.`;
}

function enqueueAIUpgrade(ball: BallDTO): void {
  if (queue.length >= MAX_QUEUE_SIZE) {
    // Drop oldest non-wicket job when queue is full to protect memory and prioritize wickets
    const dropIdx = queue.findIndex((j) => !j.ball.isWicket);
    if (dropIdx >= 0) queue.splice(dropIdx, 1);
    else return;
  }
  queue.push({ ball, attempt: 0 });
  drainQueue();
}

function drainQueue(): void {
  while (activeWorkers < MAX_CONCURRENCY && queue.length > 0) {
    const job = queue.shift()!;
    activeWorkers += 1;
    void upgradeCommentaryWithAI(job)
      .catch(() => undefined)
      .finally(() => {
        activeWorkers -= 1;
        if (queue.length > 0) drainQueue();
      });
  }
}

/**
 * Publishes deterministic fallback commentary immediately for EVERY ball,
 * then asynchronously upgrades EVERY delivery via the bounded AI queue
 * (reusing scriptBallId cache across demo cycles).
 */
export async function recordAndBroadcastCommentary(ball: BallDTO): Promise<void> {
  let cachedAi = ball.scriptBallId ? scriptCommentaryCache.get(ball.scriptBallId) : undefined;
  // Persistent cache across server restarts: check if MongoDB already holds verified AI commentary for this scriptBallId
  if (!cachedAi && ball.scriptBallId) {
    const existingAi = await Commentary.findOne({
      scriptBallId: ball.scriptBallId,
      generationType: 'ai',
    })
      .select('text')
      .lean<{ text?: string } | null>()
      .catch(() => null);
    if (existingAi?.text) {
      cachedAi = existingAi.text;
      scriptCommentaryCache.set(ball.scriptBallId, cachedAi);
    }
  }
  const text = cachedAi || generateFallbackCommentary(ball);
  const generationType: 'ai' | 'fallback' = cachedAi ? 'ai' : 'fallback';

  const doc = await Commentary.findOneAndUpdate(
    { matchId: ball.matchId, ballSeq: ball.seq },
    {
      $setOnInsert: {
        cycle: ball.cycle,
        scriptBallId: ball.scriptBallId || null,
        innings: ball.innings,
        displayOver: ball.displayOver,
        totalRuns: ball.totalRuns,
        isWicket: ball.isWicket,
        isBoundary: ball.batterRuns === 4 || ball.batterRuns === 6,
        isExtra: ball.extraType !== 'none',
        batterName: ball.batterName,
        bowlerName: ball.bowlerName,
        text,
        generationType,
        language: 'en',
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await Ball.updateOne(
    { matchId: ball.matchId, seq: ball.seq },
    {
      $set: {
        commentaryText: doc.text,
        commentaryType: doc.generationType,
        commentaryStatus: doc.generationType,
      },
    }
  ).catch(() => undefined);

  broadcastToMatch(ball.matchId, {
    type: 'commentary',
    eventId: `comm-${ball.matchId}-${ball.seq}`,
    matchId: ball.matchId,
    cycle: ball.cycle,
    ballSeq: ball.seq,
    data: toCommentaryDTO(doc),
  });

  if (!cachedAi) {
    enqueueAIUpgrade(ball);
  }
}

async function upgradeCommentaryWithAI(job: CommentaryJob): Promise<void> {
  const { ball, attempt } = job;
  const factsObj = {
    over: ball.displayOver,
    bowler: ball.bowlerName,
    batter: ball.batterName,
    batterRuns: ball.batterRuns,
    totalRuns: ball.totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    dismissedPlayer: ball.dismissedPlayerName || null,
    dismissalType: ball.dismissalType || null,
    fielder: ball.fielderName || null,
    scoreAfter: `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`,
  };
  const factsJson = JSON.stringify(factsObj);

  const ai = await runAICompletion({
    feature: 'commentary',
    systemPrompt:
      'Write exactly ONE crisp, factual cricket commentary line using ONLY the given delivery JSON. Do NOT invent shot type, field position, bowling speed, or player names. Only mention numbers that appear in the JSON.',
    userPrompt: factsJson,
    maxTokens: 90,
    timeoutMs: 6000,
  });

  if (!ai) {
    if (attempt < MAX_RETRIES) {
      queue.push({ ball, attempt: attempt + 1 });
    }
    return;
  }

  const oneLine = ai.text.replace(/\s+/g, ' ').trim();

  // Grounding check: reject AI line if it hallucinates numbers absent from stored delivery facts
  if (!oneLine || !validateNumbersAgainstFacts(oneLine, factsJson)) {
    return;
  }

  // Cache by scriptBallId so future demo cycles reuse AI commentary without spending quota
  if (ball.scriptBallId) {
    if (scriptCommentaryCache.size >= MAX_SCRIPT_CACHE) {
      const oldest = scriptCommentaryCache.keys().next().value;
      if (oldest) scriptCommentaryCache.delete(oldest);
    }
    scriptCommentaryCache.set(ball.scriptBallId, oneLine);
  }

  const updated = await Commentary.findOneAndUpdate(
    { matchId: ball.matchId, ballSeq: ball.seq },
    { $set: { text: oneLine, generationType: 'ai' } },
    { returnDocument: 'after' }
  );
  if (!updated) return;

  await Ball.updateOne(
    { matchId: ball.matchId, seq: ball.seq },
    { $set: { commentaryText: oneLine, commentaryType: 'ai', commentaryStatus: 'ai' } }
  ).catch(() => undefined);

  broadcastToMatch(ball.matchId, {
    type: 'commentary',
    eventId: `comm-ai-${ball.matchId}-${ball.seq}`,
    matchId: ball.matchId,
    cycle: ball.cycle,
    ballSeq: ball.seq,
    data: toCommentaryDTO(updated),
  });
}
