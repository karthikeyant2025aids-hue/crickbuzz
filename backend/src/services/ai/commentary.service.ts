import type { BallDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Commentary } from '../../models/Commentary.js';
import { toCommentaryDTO } from '../../utils/mappers.js';
import { broadcastToMatch } from '../websocket/broadcaster.js';
import { runAICompletion } from './gemini.provider.js';

const scriptCommentaryCache = new Map<string, string>();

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

/**
 * Publishes fallback commentary immediately, then upgrades asynchronously with AI
 * (cached by scriptBallId for demo cycles) without blocking delivery broadcast.
 */
export async function recordAndBroadcastCommentary(ball: BallDTO): Promise<void> {
  const cachedAi = ball.scriptBallId ? scriptCommentaryCache.get(ball.scriptBallId) : undefined;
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
    { upsert: true, new: true }
  );

  await Ball.updateOne(
    { matchId: ball.matchId, seq: ball.seq },
    { $set: { commentaryText: doc.text, commentaryType: doc.generationType, commentaryStatus: doc.generationType } }
  ).catch(() => undefined);

  broadcastToMatch(ball.matchId, {
    type: 'commentary',
    eventId: `comm-${ball.matchId}-${ball.seq}`,
    matchId: ball.matchId,
    cycle: ball.cycle,
    ballSeq: ball.seq,
    data: toCommentaryDTO(doc),
  });

  // Only attempt AI commentary for key moments (boundaries / wickets) to protect daily budget
  const isKeyBall = ball.isWicket || ball.batterRuns === 4 || ball.batterRuns === 6;
  if (!cachedAi && isKeyBall) {
    setImmediate(() => {
      void upgradeCommentaryWithAI(ball);
    });
  }
}

async function upgradeCommentaryWithAI(ball: BallDTO): Promise<void> {
  try {
    const facts = {
      over: ball.displayOver,
      bowler: ball.bowlerName,
      batter: ball.batterName,
      runs: ball.totalRuns,
      extraType: ball.extraType,
      isWicket: ball.isWicket,
      dismissalType: ball.dismissalType,
      scoreAfter: `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`,
    };

    const ai = await runAICompletion({
      feature: 'commentary',
      systemPrompt:
        'Write exactly ONE crisp, factual cricket commentary line using ONLY the given delivery JSON. Do NOT invent shot type, field position, bowling speed, or crowd reaction.',
      userPrompt: JSON.stringify(facts),
      maxTokens: 60,
      timeoutMs: 4000,
    });
    if (!ai) return;

    if (ball.scriptBallId) {
      scriptCommentaryCache.set(ball.scriptBallId, ai.text);
    }

    const updated = await Commentary.findOneAndUpdate(
      { matchId: ball.matchId, ballSeq: ball.seq },
      { $set: { text: ai.text, generationType: 'ai' } },
      { new: true }
    );
    if (!updated) return;

    await Ball.updateOne(
      { matchId: ball.matchId, seq: ball.seq },
      { $set: { commentaryText: ai.text, commentaryType: 'ai', commentaryStatus: 'ai' } }
    );

    broadcastToMatch(ball.matchId, {
      type: 'commentary',
      eventId: `comm-ai-${ball.matchId}-${ball.seq}`,
      matchId: ball.matchId,
      cycle: ball.cycle,
      ballSeq: ball.seq,
      data: toCommentaryDTO(updated),
    });
  } catch {
    // Fallback commentary is already published; never break live updates
  }
}
