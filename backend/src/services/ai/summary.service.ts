import type { MatchInsightDTO } from '@krikbuzz/shared';
import { MatchInsight } from '../../models/MatchInsight.js';
import { runAICompletion } from './gemini.provider.js';
import { buildVerifiedMatchContext } from './matchContext.service.js';

export async function getMatchInsights(matchId: string): Promise<MatchInsightDTO[]> {
  const ctx = await buildVerifiedMatchContext(matchId);
  const { match, scorecard, lastFiveOversSummary } = ctx;

  const existing = await MatchInsight.find({
    matchId,
    cycle: match.currentCycle,
  }).lean();

  const byType = new Map(existing.map((e) => [e.type, e]));
  const insights: MatchInsightDTO[] = [];

  const cur = match.currentScore;
  const situationText = cur
    ? `${cur.battingTeamShort} are ${cur.runs}/${cur.wickets} after ${cur.overs} overs (run rate ${cur.runRate}).${
        typeof match.target === 'number' && cur.innings === 2
          ? ` Target is ${match.target}; ${scorecard.runsRequired ?? 0} needed from ${scorecard.ballsRemaining ?? 0} balls.`
          : ''
      }`
    : `${match.title} is ${match.status}. Waiting for innings score data.`;

  const cachedSituation = byType.get('situation');
  if (cachedSituation && cachedSituation.seq === match.lastSeq) {
    insights.push({
      id: String(cachedSituation._id),
      type: 'situation',
      title: cachedSituation.title,
      content: cachedSituation.content,
      bullets: cachedSituation.bullets,
      generationType: cachedSituation.generationType,
      generatedAt: cachedSituation.generatedAt.toISOString(),
      seq: cachedSituation.seq,
    });
  } else {
    insights.push({
      id: `situation-${match.currentCycle}-${match.lastSeq}`,
      type: 'situation',
      title: 'Match Situation',
      content: situationText,
      bullets: [],
      generationType: 'fallback',
      generatedAt: ctx.dataTimestamp,
      seq: match.lastSeq,
    });
  }

  if (lastFiveOversSummary) {
    insights.push({
      id: `last-five-${match.currentCycle}-${match.lastSeq}`,
      type: 'last_five',
      title: `Last ${lastFiveOversSummary.toOver - lastFiveOversSummary.fromOver + 1} Overs`,
      content: `Innings ${lastFiveOversSummary.innings}, Overs ${lastFiveOversSummary.fromOver}–${lastFiveOversSummary.toOver}: ${lastFiveOversSummary.runs} runs for ${lastFiveOversSummary.wickets} wicket${lastFiveOversSummary.wickets === 1 ? '' : 's'}.`,
      bullets: [],
      generationType: 'fallback',
      generatedAt: ctx.dataTimestamp,
      seq: match.lastSeq,
    });
  }

  const highlights: string[] = [];
  if (scorecard.topScorer) {
    highlights.push(
      `Top scorer: ${scorecard.topScorer.name} (${scorecard.topScorer.teamShort}) with ${scorecard.topScorer.runs} off ${scorecard.topScorer.ballsFaced} balls.`
    );
  }
  if (scorecard.highestWicketTaker) {
    highlights.push(
      `Leading wicket-taker: ${scorecard.highestWicketTaker.name} (${scorecard.highestWicketTaker.teamShort}) with ${scorecard.highestWicketTaker.wickets}/${scorecard.highestWicketTaker.runsConceded}.`
    );
  }
  if (scorecard.currentPartnership) {
    const p = scorecard.currentPartnership;
    highlights.push(
      `Active partnership: ${p.runs} runs (${p.balls} balls) between ${p.batter1Name} and ${p.batter2Name}.`
    );
  }

  if (highlights.length > 0) {
    insights.push({
      id: `highlights-${match.currentCycle}-${match.lastSeq}`,
      type: 'highlights',
      title: 'Key Highlights',
      content: highlights[0],
      bullets: highlights.slice(0, 3),
      generationType: 'fallback',
      generatedAt: ctx.dataTimestamp,
      seq: match.lastSeq,
    });
  }

  if (match.resultText) {
    insights.push({
      id: `result-${match.currentCycle}-${match.lastSeq}`,
      type: 'match_result',
      title: 'Match Result',
      content: match.resultText,
      bullets: [],
      generationType: 'fallback',
      generatedAt: ctx.dataTimestamp,
      seq: match.lastSeq,
    });
  }

  return insights;
}

/**
 * Generates and caches an AI situation summary on meaningful events (over end / wicket / innings break).
 * Falls back cleanly to factual deterministic summary if AI is unavailable or quota exhausted.
 */
export async function refreshEventInsight(
  matchId: string,
  cycle: number,
  seq: number,
  type: 'situation' | 'innings_break' | 'match_result'
): Promise<void> {
  try {
    const ctx = await buildVerifiedMatchContext(matchId);
    const cur = ctx.match.currentScore;
    if (!cur) return;

    const facts = {
      title: ctx.match.title,
      innings: cur.innings,
      team: cur.battingTeamShort,
      score: `${cur.runs}/${cur.wickets}`,
      overs: cur.overs,
      runRate: cur.runRate,
      target: ctx.match.target,
      resultText: ctx.match.resultText,
      topScorer: ctx.scorecard.topScorer,
      topBowler: ctx.scorecard.highestWicketTaker,
    };

    const deterministic = `${cur.battingTeamShort} ${cur.runs}/${cur.wickets} in ${cur.overs} overs (RR ${cur.runRate}).${
      ctx.match.resultText ? ` ${ctx.match.resultText}` : ''
    }`;

    const ai = await runAICompletion({
      feature: 'summary',
      systemPrompt:
        'Write a factual 2-sentence cricket match summary using ONLY the provided JSON. Do not invent numbers, shots, or predictions.',
      userPrompt: JSON.stringify(facts),
      maxTokens: 90,
      timeoutMs: 4500,
    });

    const highlights: string[] = [];
    highlights.push(
      `${cur.battingTeamShort} scored ${cur.runs}/${cur.wickets} in ${cur.overs} overs (run rate ${cur.runRate}).`
    );
    if (ctx.scorecard.topScorer) {
      highlights.push(
        `Top scorer: ${ctx.scorecard.topScorer.name} (${ctx.scorecard.topScorer.teamShort}) with ${ctx.scorecard.topScorer.runs} off ${ctx.scorecard.topScorer.ballsFaced} balls.`
      );
    }
    if (ctx.scorecard.highestWicketTaker) {
      highlights.push(
        `Leading bowler: ${ctx.scorecard.highestWicketTaker.name} (${ctx.scorecard.highestWicketTaker.teamShort}) with ${ctx.scorecard.highestWicketTaker.wickets}/${ctx.scorecard.highestWicketTaker.runsConceded}.`
      );
    }
    if (highlights.length < 3 && ctx.match.target) {
      highlights.push(`Target set for the chase: ${ctx.match.target} runs.`);
    }
    if (highlights.length < 3 && ctx.match.resultText) {
      highlights.push(`Result: ${ctx.match.resultText}`);
    }
    const threeBullets = highlights.slice(0, 3);

    await MatchInsight.findOneAndUpdate(
      { matchId, cycle, type },
      {
        $set: {
          title:
            type === 'innings_break'
              ? 'Innings Break Summary'
              : type === 'match_result'
                ? 'Match Result Summary'
                : 'Match Situation',
          content: ai?.text || deterministic,
          bullets: type === 'situation' ? [] : threeBullets,
          generationType: ai ? 'ai' : 'fallback',
          seq,
          generatedAt: new Date(),
        },
      },
      { upsert: true }
    );
  } catch {
    // Never interrupt match engine for insight refresh
  }
}
