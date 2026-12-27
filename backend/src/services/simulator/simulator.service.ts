import { calculateRunRate, formatOvers, type BallDTO } from '@krikbuzz/shared';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { Ball } from '../../models/Ball.js';
import { Match, type IMatch } from '../../models/Match.js';
import { Player } from '../../models/Player.js';
import { Team } from '../../models/Team.js';
import { User } from '../../models/User.js';
import { toBallDTO } from '../../utils/mappers.js';
import { recordAndBroadcastCommentary } from '../ai/commentary.service.js';
import { refreshEventInsight } from '../ai/summary.service.js';
import { createNotificationSafe } from '../notifications/notification.service.js';
import {
  lockPredictionsForOver,
  scorePredictionsForOver,
  voidUnfinishedPredictions,
} from '../cricket/prediction.service.js';
import { invalidateMatchCaches } from '../cricket/scorecard.service.js';
import { broadcastToMatch } from '../websocket/broadcaster.js';
import { DEMO_MATCH_ID, DEMO_OVERS_PER_INNINGS, DEMO_SCRIPT, DEMO_SQUADS, DEMO_TEAMS } from './matchScript.js';

export async function ensureDemoMatchSeeded(): Promise<IMatch> {
  // Seed fictional teams & players idempotently
  for (const team of DEMO_TEAMS) {
    const squad = DEMO_SQUADS[team.id] || [];
    await Team.findOneAndUpdate(
      { teamId: team.id },
      {
        $setOnInsert: {
          teamId: team.id,
          name: team.name,
          shortName: team.shortName,
          color: team.color,
          logoUrl: team.logoUrl || '',
          squadIds: squad.map((p) => p.playerId),
        },
      },
      { upsert: true }
    );

    for (const p of squad) {
      await Player.findOneAndUpdate(
        { playerId: p.playerId },
        {
          $setOnInsert: {
            playerId: p.playerId,
            name: p.name,
            teamId: team.id,
            role: p.role,
            battingStyle: p.battingStyle,
            bowlingStyle: p.bowlingStyle,
          },
        },
        { upsert: true }
      );
    }
  }

  let match = await Match.findOne({ matchId: DEMO_MATCH_ID });
  if (!match) {
    match = await Match.create({
      matchId: DEMO_MATCH_ID,
      provider: 'demo-simulator',
      sourceType: 'demo',
      title: `${DEMO_TEAMS[0].name} vs ${DEMO_TEAMS[1].name}`,
      series: 'Krikbuzz Live Always-On T20 Demo',
      format: 't20',
      oversPerInnings: DEMO_OVERS_PER_INNINGS,
      teams: DEMO_TEAMS,
      venue: 'Krikbuzz Virtual Arena',
      startTime: new Date(),
      status: 'live',
      statusNote: 'Simulated demo match — 1 ball every 3 seconds',
      currentInnings: 1,
      currentScore: {
        innings: 1,
        battingTeamId: DEMO_TEAMS[0].id,
        battingTeamShort: DEMO_TEAMS[0].shortName,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: 0,
        isCompleted: false,
      },
      inningsScores: [],
      target: null,
      currentCycle: 1,
      lastSeq: 0,
      dataGranularity: 'ball_by_ball',
      isDelayed: false,
      simulatorState: {
        running: env.SIMULATOR_ENABLED,
        intervalMs: env.SIMULATOR_INTERVAL_MS,
        phase: 'innings1',
        scriptIndex: 0,
        inningsBreakTicksRemaining: 0,
        matchEndTicksRemaining: 0,
        nextCycleAt: null,
        lastTickAt: new Date(),
      },
      predictionAvailability: {
        enabled: true,
        targetInnings: 1,
        targetOver: 1,
      },
      isEnabled: true,
    });
    logger.info('Seeded always-live demo match', { matchId: DEMO_MATCH_ID });
  }
  return match;
}

/**
 * Advances the demo simulator by exactly ONE step (delivery, break tick, or cycle restart).
 * Persists every ball to MongoDB BEFORE broadcasting via WebSocket.
 * Sequence number (`seq`) strictly increases forever across cycles!
 */
export async function runSimulatorTick(): Promise<BallDTO | null> {
  const match = await Match.findOne({ matchId: DEMO_MATCH_ID });
  if (!match || !match.simulatorState?.running) return null;

  const state = match.simulatorState;

  // Transition immediately on innings_break / match_end so the 3-second delivery feed NEVER pauses!
  if (state.phase === 'innings_break') {
    state.phase = 'innings2';
    state.scriptIndex = 0;
    state.inningsBreakTicksRemaining = 0;
    match.currentInnings = 2;
    match.statusNote = `Target ${DEMO_SCRIPT.target} runs`;
    match.predictionAvailability = {
      enabled: true,
      targetInnings: 2,
      targetOver: 0,
    };
    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'match_status',
      eventId: `ms-${match.currentCycle}-i2-start`,
      matchId: DEMO_MATCH_ID,
      data: { status: 'live', cycle: match.currentCycle, simulatorRunning: true, phase: 'innings2' },
    });
  } else if (state.phase === 'match_end') {
    // Start a brand-new cycle immediately — NEVER reset lastSeq!
    match.currentCycle += 1;
    match.currentInnings = 1;
    match.target = null;
    match.requiredRunRate = null;
    match.runsRequired = null;
    match.ballsRemaining = null;
    match.winnerTeamId = null;
    match.resultText = null;
    match.status = 'live';
    match.statusNote = `Cycle ${match.currentCycle} — Simulated demo match`;
    match.inningsScores = [];
    match.currentScore = {
      innings: 1,
      battingTeamId: DEMO_TEAMS[0].id,
      battingTeamShort: DEMO_TEAMS[0].shortName,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      isCompleted: false,
    };
    match.predictionAvailability = {
      enabled: true,
      targetInnings: 1,
      targetOver: 0,
    };
    state.phase = 'innings1';
    state.scriptIndex = 0;
    state.matchEndTicksRemaining = 0;
    state.nextCycleAt = null;
    state.lastTickAt = new Date();
    invalidateMatchCaches(DEMO_MATCH_ID);

    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'match_status',
      eventId: `ms-cycle-${match.currentCycle}`,
      matchId: DEMO_MATCH_ID,
      data: {
        status: 'live',
        cycle: match.currentCycle,
        simulatorRunning: true,
        phase: 'innings1',
      },
    });
  }

  // Self-heal if a previous process crashed after persisting Ball(N) before updating match.lastSeq
  const latestBall = await Ball.findOne({ matchId: DEMO_MATCH_ID })
    .sort({ seq: -1 })
    .lean<{
      seq: number;
      cycle: number;
      innings: number;
      battingTeamId: string;
      scoreAfter: { runs: number; wickets: number; legalBalls: number; overs: string };
      timestamp?: Date;
    } | null>();

  if (latestBall && latestBall.seq > (match.lastSeq || 0)) {
    logger.warn('Self-healing demo match.lastSeq behind persisted Ball collection', {
      matchLastSeq: match.lastSeq,
      latestBallSeq: latestBall.seq,
    });
    match.lastSeq = latestBall.seq;
    if (latestBall.cycle === match.currentCycle) {
      const healTeam = DEMO_TEAMS.find((t) => t.id === latestBall.battingTeamId) || DEMO_TEAMS[0];
      const healScore = {
        innings: latestBall.innings,
        battingTeamId: healTeam.id,
        battingTeamShort: healTeam.shortName,
        runs: latestBall.scoreAfter.runs,
        wickets: latestBall.scoreAfter.wickets,
        legalBalls: latestBall.scoreAfter.legalBalls,
        overs: formatOvers(latestBall.scoreAfter.legalBalls),
        runRate: calculateRunRate(latestBall.scoreAfter.runs, latestBall.scoreAfter.legalBalls),
        isCompleted: false,
      };
      match.currentInnings = latestBall.innings;
      match.currentScore = healScore;
      const healIdx = match.inningsScores.findIndex(
        (s: { innings: number }) => s.innings === latestBall.innings
      );
      if (healIdx >= 0) match.inningsScores[healIdx] = healScore;
      else match.inningsScores.push(healScore);
      match.markModified('inningsScores');
      state.scriptIndex += 1;
      state.lastTickAt = latestBall.timestamp || new Date();
    }
    await match.save();
  }

  const scriptArr = state.phase === 'innings1' ? DEMO_SCRIPT.innings1 : DEMO_SCRIPT.innings2;
  const delivery = scriptArr[state.scriptIndex];
  if (!delivery) {
    // Safety fallback transition
    state.phase = state.phase === 'innings1' ? 'innings_break' : 'match_end';
    state.inningsBreakTicksRemaining = 2;
    state.matchEndTicksRemaining = 3;
    await match.save();
    return null;
  }

  // Monotonically increasing seq across ALL cycles
  const nextSeq = Math.max(match.lastSeq || 0, latestBall?.seq || 0) + 1;
  const now = new Date();

  const ballDoc = await Ball.create({
    matchId: DEMO_MATCH_ID,
    cycle: match.currentCycle,
    seq: nextSeq,
    innings: delivery.innings,
    overNumber: delivery.overNumber,
    deliveryNumber: delivery.deliveryNumber,
    displayOver: delivery.displayOver,
    battingTeamId: delivery.battingTeamId,
    bowlingTeamId: delivery.bowlingTeamId,
    batterId: delivery.batterId,
    batterName: delivery.batterName,
    nonStrikerId: delivery.nonStrikerId,
    nonStrikerName: delivery.nonStrikerName,
    bowlerId: delivery.bowlerId,
    bowlerName: delivery.bowlerName,
    batterRuns: delivery.batterRuns,
    extras: delivery.extras,
    totalRuns: delivery.totalRuns,
    extraType: delivery.extraType,
    isLegalDelivery: delivery.isLegalDelivery,
    isWicket: delivery.isWicket,
    dismissedPlayerId: delivery.dismissedPlayerId,
    dismissedPlayerName: delivery.dismissedPlayerName,
    dismissalType: delivery.dismissalType,
    fielderName: delivery.fielderName,
    scriptBallId: delivery.scriptBallId,
    commentaryText: '',
    commentaryType: 'fallback',
    commentaryStatus: 'fallback',
    scoreAfter: delivery.scoreAfter,
    timestamp: now,
  });

  // Update match document & derived run rates
  const battingTeam = DEMO_TEAMS.find((t) => t.id === delivery.battingTeamId) || DEMO_TEAMS[0];
  const scoreObj = {
    innings: delivery.innings,
    battingTeamId: battingTeam.id,
    battingTeamShort: battingTeam.shortName,
    runs: delivery.scoreAfter.runs,
    wickets: delivery.scoreAfter.wickets,
    legalBalls: delivery.scoreAfter.legalBalls,
    overs: formatOvers(delivery.scoreAfter.legalBalls),
    runRate: calculateRunRate(delivery.scoreAfter.runs, delivery.scoreAfter.legalBalls),
    isCompleted: false,
  };

  match.lastSeq = nextSeq;
  match.currentInnings = delivery.innings;
  match.currentScore = scoreObj;
  const innIdx = match.inningsScores.findIndex((s: { innings: number }) => s.innings === delivery.innings);
  if (innIdx >= 0) {
    match.inningsScores[innIdx] = scoreObj;
  } else {
    match.inningsScores.push(scoreObj);
  }
  match.markModified('inningsScores');

  if (delivery.innings === 2 && typeof match.target === 'number') {
    const runsReq = Math.max(0, match.target - scoreObj.runs);
    const ballsRem = Math.max(0, DEMO_OVERS_PER_INNINGS * 6 - scoreObj.legalBalls);
    match.runsRequired = runsReq;
    match.ballsRemaining = ballsRem;
    match.requiredRunRate = runsReq === 0 ? 0 : ballsRem > 0 ? calculateRunRate(runsReq, ballsRem) : null;
  }

  // Next-over prediction availability
  const nextPredictOver = delivery.overNumber + 1;
  if (nextPredictOver < DEMO_OVERS_PER_INNINGS) {
    match.predictionAvailability = {
      enabled: true,
      targetInnings: delivery.innings,
      targetOver: nextPredictOver,
    };
  } else {
    match.predictionAvailability = {
      enabled: false,
      reason: 'Final over of the innings is in progress',
    };
  }

  state.scriptIndex += 1;
  state.lastTickAt = now;

  // Check if current delivery is the FIRST delivery of its over -> lock predictions immediately!
  const isFirstBallOfOver = delivery.deliveryNumber === 1;
  // Check if over completed (6th legal ball or end of script)
  const nextScriptBall = scriptArr[state.scriptIndex];
  const isOverComplete =
    (delivery.isLegalDelivery && delivery.scoreAfter.legalBalls % 6 === 0) ||
    !nextScriptBall ||
    nextScriptBall.overNumber !== delivery.overNumber;

  let inningsEnded = false;
  let matchEnded = false;

  if (!nextScriptBall) {
    scoreObj.isCompleted = true;
    const updIdx = match.inningsScores.findIndex((s: { innings: number }) => s.innings === delivery.innings);
    if (updIdx >= 0) match.inningsScores[updIdx] = scoreObj;
    match.markModified('inningsScores');

    if (state.phase === 'innings1') {
      inningsEnded = true;
      match.target = DEMO_SCRIPT.target;
      match.runsRequired = DEMO_SCRIPT.target;
      match.ballsRemaining = DEMO_OVERS_PER_INNINGS * 6;
      match.requiredRunRate = calculateRunRate(DEMO_SCRIPT.target, DEMO_OVERS_PER_INNINGS * 6);
      match.statusNote = `Innings break — ${DEMO_TEAMS[1].shortName} need ${DEMO_SCRIPT.target} runs`;
      state.phase = 'innings_break';
      state.inningsBreakTicksRemaining = 3;
      match.predictionAvailability = {
        enabled: true,
        targetInnings: 2,
        targetOver: 0,
      };
    } else {
      matchEnded = true;
      const chaseRuns = delivery.scoreAfter.runs;
      if (chaseRuns >= DEMO_SCRIPT.target) {
        const wktsLeft = 10 - delivery.scoreAfter.wickets;
        match.winnerTeamId = DEMO_TEAMS[1].id;
        match.resultText = `${DEMO_TEAMS[1].name} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
      } else if (chaseRuns === DEMO_SCRIPT.target - 1) {
        match.winnerTeamId = null;
        match.resultText = 'Match tied!';
      } else {
        const margin = DEMO_SCRIPT.target - 1 - chaseRuns;
        match.winnerTeamId = DEMO_TEAMS[0].id;
        match.resultText = `${DEMO_TEAMS[0].name} won by ${margin} run${margin === 1 ? '' : 's'}`;
      }
      match.statusNote = match.resultText;
      state.phase = 'match_end';
      state.matchEndTicksRemaining = 4;
      state.nextCycleAt = new Date(Date.now() + 4 * state.intervalMs);
      match.predictionAvailability = {
        enabled: false,
        reason: 'Match finished — next cycle starting shortly',
      };
    }
  }

  await match.save();
  invalidateMatchCaches(DEMO_MATCH_ID);

  const ballDTO = toBallDTO(ballDoc);

  // 1) Broadcast persisted delivery IMMEDIATELY to all subscribed fans (low-latency target < 1s)
  broadcastToMatch(DEMO_MATCH_ID, {
    type: 'ball',
    seq: ballDTO.seq,
    matchId: DEMO_MATCH_ID,
    cycle: ballDTO.cycle,
    data: ballDTO,
  });

  // 2) Lock predictions on first ball of over (including illegal deliveries)
  if (isFirstBallOfOver) {
    await lockPredictionsForOver(
      DEMO_MATCH_ID,
      ballDTO.cycle,
      ballDTO.innings,
      ballDTO.overNumber
    ).catch((err) => logger.warn('Failed to lock predictions', { error: String(err) }));
  }

  // 3) Score predictions if over completed
  if (isOverComplete) {
    await scorePredictionsForOver(
      DEMO_MATCH_ID,
      ballDTO.cycle,
      ballDTO.innings,
      ballDTO.overNumber
    ).catch((err) => logger.warn('Failed to score predictions', { error: String(err) }));
  }

  // 4) Record & broadcast instant fallback commentary (plus async AI upgrade on every ball via bounded queue)
  void recordAndBroadcastCommentary(ballDTO).catch(() => undefined);

  // 4b) Send persistent deduplicated wicket notifications to opted-in subscribers
  if (ballDTO.isWicket) {
    void notifyWicketSubscribers(ballDTO).catch(() => undefined);
  }

  // 5) Emit innings_end / match_end & refresh cached insights on meaningful milestones
  if (inningsEnded) {
    await voidUnfinishedPredictions(DEMO_MATCH_ID, ballDTO.cycle, 1).catch(() => undefined);
    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'innings_end',
      eventId: `ie-${ballDTO.cycle}-1`,
      matchId: DEMO_MATCH_ID,
      cycle: ballDTO.cycle,
      seq: ballDTO.seq,
      data: { innings: 1, score: scoreObj, target: DEMO_SCRIPT.target },
    });
    void refreshEventInsight(DEMO_MATCH_ID, ballDTO.cycle, ballDTO.seq, 'innings_break');
  } else if (matchEnded) {
    await voidUnfinishedPredictions(DEMO_MATCH_ID, ballDTO.cycle).catch(() => undefined);
    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'match_end',
      eventId: `me-${ballDTO.cycle}`,
      matchId: DEMO_MATCH_ID,
      cycle: ballDTO.cycle,
      seq: ballDTO.seq,
      data: {
        winnerTeamId: match.winnerTeamId,
        resultText: match.resultText || 'Match completed',
        nextCycleAt: state.nextCycleAt?.toISOString(),
      },
    });
    void refreshEventInsight(DEMO_MATCH_ID, ballDTO.cycle, ballDTO.seq, 'match_result');
  } else if (ballDTO.isWicket || isOverComplete) {
    void refreshEventInsight(DEMO_MATCH_ID, ballDTO.cycle, ballDTO.seq, 'situation');
  }

  return ballDTO;
}

export async function controlSimulator(
  action: 'start' | 'pause' | 'resume' | 'status',
  intervalMs?: number
) {
  const match = await ensureDemoMatchSeeded();
  if (!match.simulatorState) {
    match.simulatorState = {
      running: false,
      intervalMs: env.SIMULATOR_INTERVAL_MS,
      phase: 'innings1',
      scriptIndex: 0,
      inningsBreakTicksRemaining: 0,
      matchEndTicksRemaining: 0,
    };
  }

  if (action === 'start' || action === 'resume') {
    match.simulatorState.running = true;
    if (intervalMs) match.simulatorState.intervalMs = intervalMs;
    await match.save();
    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'match_status',
      eventId: `sim-${Date.now()}`,
      matchId: DEMO_MATCH_ID,
      data: {
        status: match.status,
        cycle: match.currentCycle,
        simulatorRunning: true,
        phase: match.simulatorState.phase,
      },
    });
  } else if (action === 'pause') {
    match.simulatorState.running = false;
    await match.save();
    broadcastToMatch(DEMO_MATCH_ID, {
      type: 'match_status',
      eventId: `sim-${Date.now()}`,
      matchId: DEMO_MATCH_ID,
      data: {
        status: match.status,
        cycle: match.currentCycle,
        simulatorRunning: false,
        phase: match.simulatorState.phase,
      },
    });
  }

  return {
    matchId: DEMO_MATCH_ID,
    running: match.simulatorState.running,
    intervalMs: match.simulatorState.intervalMs,
    phase: match.simulatorState.phase,
    cycle: match.currentCycle,
    lastSeq: match.lastSeq,
    lastTickAt: match.simulatorState.lastTickAt?.toISOString() ?? null,
    nextCycleAt: match.simulatorState.nextCycleAt?.toISOString() ?? null,
  };
}

async function notifyWicketSubscribers(ball: BallDTO): Promise<void> {
  const subscribers = await User.find({ 'notificationPreferences.wickets': true })
    .select('_id')
    .limit(200)
    .lean<{ _id: unknown }[]>();

  if (subscribers.length === 0) return;
  const dismissed = ball.dismissedPlayerName || ball.batterName;
  const title = `WICKET! ${dismissed} out`;
  const message = `${ball.bowlerName} struck at ${ball.displayOver}. Score is ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}.`;

  for (const sub of subscribers) {
    await createNotificationSafe({
      userId: String(sub._id),
      matchId: ball.matchId,
      dedupKey: `wkt:${ball.matchId}:${ball.seq}`,
      type: 'wicket',
      title,
      message,
    });
  }
}
