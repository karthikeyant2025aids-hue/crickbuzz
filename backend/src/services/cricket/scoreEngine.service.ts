import {
  calculateEconomy,
  calculateRunRate,
  calculateStrikeRate,
  formatOvers,
  type AnalyticsDTO,
  type BallDTO,
  type BatterStatDTO,
  type BowlerStatDTO,
  type DismissalType,
  type ExtrasBreakdownDTO,
  type FallOfWicketDTO,
  type InningsScorecardDTO,
  type PartnershipDTO,
  type ScorecardDTO,
  type TeamRefDTO,
} from '@krikbuzz/shared';

export interface ScoreBallInput {
  innings: number;
  overNumber: number;
  deliveryNumber: number;
  displayOver: string;
  battingTeamId: string;
  bowlingTeamId: string;
  batterId: string;
  batterName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  batterRuns: number;
  extras: ExtrasBreakdownDTO;
  totalRuns: number;
  extraType: 'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty';
  isLegalDelivery: boolean;
  isWicket: boolean;
  dismissedPlayerId?: string | null;
  dismissedPlayerName?: string | null;
  dismissalType?: DismissalType | null;
  fielderName?: string | null;
}

const BOWLER_CREDITED_DISMISSALS = new Set<DismissalType>([
  'bowled',
  'caught',
  'lbw',
  'stumped',
  'hit_wicket',
]);

export function isBowlerWicket(
  dismissalType?: DismissalType | null,
  extraType?: string
): boolean {
  if (!dismissalType) return false;
  if (extraType === 'no_ball') return false;
  if (extraType === 'wide' && dismissalType !== 'stumped' && dismissalType !== 'hit_wicket') {
    return false;
  }
  return BOWLER_CREDITED_DISMISSALS.has(dismissalType);
}

export function formatDismissalText(ball: ScoreBallInput): string {
  if (!ball.isWicket || !ball.dismissalType) return 'not out';
  const fielder = ball.fielderName ? `${ball.fielderName} ` : '';
  switch (ball.dismissalType) {
    case 'bowled':
      return `b ${ball.bowlerName}`;
    case 'caught':
      return ball.fielderName
        ? `c ${ball.fielderName} b ${ball.bowlerName}`
        : `c & b ${ball.bowlerName}`;
    case 'lbw':
      return `lbw b ${ball.bowlerName}`;
    case 'stumped':
      return `st ${fielder}b ${ball.bowlerName}`;
    case 'run_out':
      return ball.fielderName ? `run out (${ball.fielderName})` : 'run out';
    case 'hit_wicket':
      return `hit wicket b ${ball.bowlerName}`;
    case 'retired_out':
      return 'retired out';
    case 'obstructing_field':
      return 'obstructing the field';
    case 'timed_out':
      return 'timed out';
    default:
      return 'out';
  }
}

export function emptyExtras(): ExtrasBreakdownDTO {
  return { wides: 0, noBalls: 0, byes: 0, legByes: 0, penaltyRuns: 0, total: 0 };
}

/**
 * Computes a complete deterministic innings scorecard from persisted ball records.
 * Never uses AI for official numbers.
 */
export function computeInningsScorecard(
  innings: number,
  balls: ScoreBallInput[],
  battingTeam: TeamRefDTO,
  bowlingTeam: TeamRefDTO,
  squadPlayers?: { playerId: string; name: string }[]
): InningsScorecardDTO {
  const inningsBalls = balls.filter((b) => b.innings === innings);
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = emptyExtras();

  const batterMap = new Map<string, BatterStatDTO>();
  const bowlerMap = new Map<string, BowlerStatDTO>();
  const bowlerOverRuns = new Map<string, Map<number, { runs: number; legal: number }>>();
  const partnerships: PartnershipDTO[] = [];
  const fallOfWickets: FallOfWicketDTO[] = [];

  let battingOrderCounter = 0;
  let currentPartnership: PartnershipDTO | null = null;
  let lastBatterId = '';

  const ensureBatter = (id: string, name: string): BatterStatDTO => {
    let b = batterMap.get(id);
    if (!b) {
      battingOrderCounter += 1;
      b = {
        playerId: id,
        name,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissalText: 'not out',
        battingOrder: battingOrderCounter,
      };
      batterMap.set(id, b);
    }
    return b;
  };

  const ensureBowler = (id: string, name: string): BowlerStatDTO => {
    let bw = bowlerMap.get(id);
    if (!bw) {
      bw = {
        playerId: id,
        name,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0,
      };
      bowlerMap.set(id, bw);
      bowlerOverRuns.set(id, new Map());
    }
    return bw;
  };

  for (const ball of inningsBalls) {
    runs += ball.totalRuns;
    if (ball.isLegalDelivery) legalBalls += 1;

    extras.wides += ball.extras?.wides ?? 0;
    extras.noBalls += ball.extras?.noBalls ?? 0;
    extras.byes += ball.extras?.byes ?? 0;
    extras.legByes += ball.extras?.legByes ?? 0;
    extras.penaltyRuns += ball.extras?.penaltyRuns ?? 0;
    extras.total += ball.extras?.total ?? 0;

    const striker = ensureBatter(ball.batterId, ball.batterName);
    ensureBatter(ball.nonStrikerId, ball.nonStrikerName);
    const bowler = ensureBowler(ball.bowlerId, ball.bowlerName);

    lastBatterId = ball.batterId;

    // Partnership tracking
    if (!currentPartnership || !currentPartnership.isActive) {
      currentPartnership = {
        wicketNumber: wickets + 1,
        batter1Id: ball.batterId,
        batter1Name: ball.batterName,
        batter1Runs: 0,
        batter1Balls: 0,
        batter2Id: ball.nonStrikerId,
        batter2Name: ball.nonStrikerName,
        batter2Runs: 0,
        batter2Balls: 0,
        runs: 0,
        balls: 0,
        isActive: true,
      };
      partnerships.push(currentPartnership);
    }

    // Batter balls faced: wides do NOT count as balls faced; no-balls DO count as ball faced
    const countsBallFaced = ball.extraType !== 'wide';
    if (countsBallFaced) {
      striker.ballsFaced += 1;
      currentPartnership.balls += 1;
      if (currentPartnership.batter1Id === ball.batterId) {
        currentPartnership.batter1Balls += 1;
      } else {
        currentPartnership.batter2Balls += 1;
      }
    }

    striker.runs += ball.batterRuns;
    if (ball.batterRuns === 4) striker.fours += 1;
    if (ball.batterRuns === 6) striker.sixes += 1;
    currentPartnership.runs += ball.totalRuns;
    if (currentPartnership.batter1Id === ball.batterId) {
      currentPartnership.batter1Runs += ball.batterRuns;
    } else {
      currentPartnership.batter2Runs += ball.batterRuns;
    }

    // Bowler stats: exclude byes, leg-byes, penalty runs from bowler runs conceded
    const conceded =
      ball.batterRuns + (ball.extras?.wides ?? 0) + (ball.extras?.noBalls ?? 0);
    bowler.runsConceded += conceded;
    if (ball.isLegalDelivery) bowler.legalBalls += 1;
    if (ball.extraType === 'wide') bowler.wides += 1;
    if (ball.extraType === 'no_ball') bowler.noBalls += 1;

    const overMap = bowlerOverRuns.get(ball.bowlerId)!;
    const ovEntry = overMap.get(ball.overNumber) || { runs: 0, legal: 0 };
    ovEntry.runs += conceded;
    if (ball.isLegalDelivery) ovEntry.legal += 1;
    overMap.set(ball.overNumber, ovEntry);

    if (ball.isWicket) {
      wickets += 1;
      const outId = ball.dismissedPlayerId || ball.batterId;
      const outName = ball.dismissedPlayerName || ball.batterName;
      const dismissedBatter = ensureBatter(outId, outName);
      dismissedBatter.isOut = true;
      dismissedBatter.dismissalText = formatDismissalText(ball);

      if (isBowlerWicket(ball.dismissalType, ball.extraType)) {
        bowler.wickets += 1;
      }

      fallOfWickets.push({
        wicketNumber: wickets,
        score: runs,
        overs: formatOvers(legalBalls),
        batterId: outId,
        batterName: outName,
        dismissalText: dismissedBatter.dismissalText,
      });

      if (currentPartnership) {
        currentPartnership.isActive = false;
      }
    }
  }

  // Finalize derived batter stats
  const batters = Array.from(batterMap.values())
    .sort((a, b) => a.battingOrder - b.battingOrder)
    .map((b) => ({
      ...b,
      strikeRate: calculateStrikeRate(b.runs, b.ballsFaced),
      isOnStrike: !b.isOut && b.playerId === lastBatterId,
    }));

  // Finalize derived bowler stats including maidens
  const bowlers = Array.from(bowlerMap.values()).map((bw) => {
    const overMap = bowlerOverRuns.get(bw.playerId);
    let maidens = 0;
    if (overMap) {
      for (const ov of overMap.values()) {
        if (ov.legal === 6 && ov.runs === 0) maidens += 1;
      }
    }
    return {
      ...bw,
      maidens,
      overs: formatOvers(bw.legalBalls),
      economy: calculateEconomy(bw.runsConceded, bw.legalBalls),
    };
  });

  const didNotBat = (squadPlayers || []).filter((p) => !batterMap.has(p.playerId));

  return {
    innings,
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    extras,
    batters,
    bowlers,
    partnerships,
    fallOfWickets,
    didNotBat,
  };
}

export function computeFullScorecard(params: {
  matchId: string;
  cycle: number;
  lastSeq: number;
  oversPerInnings: number;
  teams: [TeamRefDTO, TeamRefDTO];
  balls: BallDTO[];
  target?: number | null;
  resultText?: string | null;
  squads?: Record<string, { playerId: string; name: string }[]>;
}): ScorecardDTO {
  const { matchId, cycle, lastSeq, oversPerInnings, teams, balls, target, resultText, squads } =
    params;

  const inningsNumbers = Array.from(new Set(balls.map((b) => b.innings))).sort((a, b) => a - b);
  const inningsScorecards: InningsScorecardDTO[] = [];

  for (const inn of inningsNumbers) {
    const firstBall = balls.find((b) => b.innings === inn);
    const battingTeam =
      teams.find((t) => t.id === firstBall?.battingTeamId) || (inn === 1 ? teams[0] : teams[1]);
    const bowlingTeam =
      teams.find((t) => t.id === firstBall?.bowlingTeamId) || (inn === 1 ? teams[1] : teams[0]);
    inningsScorecards.push(
      computeInningsScorecard(inn, balls, battingTeam, bowlingTeam, squads?.[battingTeam.id])
    );
  }

  const latestInnings = inningsScorecards[inningsScorecards.length - 1] || null;
  const currentBatters = latestInnings
    ? latestInnings.batters.filter((b) => !b.isOut).slice(-2)
    : [];
  const lastBall = balls[balls.length - 1] || null;
  const currentBowler =
    latestInnings && lastBall
      ? latestInnings.bowlers.find((bw) => bw.playerId === lastBall.bowlerId) || null
      : null;
  const currentPartnership =
    latestInnings && latestInnings.partnerships.length > 0
      ? latestInnings.partnerships[latestInnings.partnerships.length - 1]
      : null;

  // Top scorer across match
  let topScorer: ScorecardDTO['topScorer'] = null;
  for (const inn of inningsScorecards) {
    for (const b of inn.batters) {
      if (!topScorer || b.runs > topScorer.runs || (b.runs === topScorer.runs && b.ballsFaced < topScorer.ballsFaced)) {
        topScorer = {
          playerId: b.playerId,
          name: b.name,
          runs: b.runs,
          ballsFaced: b.ballsFaced,
          teamShort: inn.battingTeam.shortName,
        };
      }
    }
  }

  // Highest wicket taker across match
  let highestWicketTaker: ScorecardDTO['highestWicketTaker'] = null;
  for (const inn of inningsScorecards) {
    for (const bw of inn.bowlers) {
      if (
        bw.wickets > 0 &&
        (!highestWicketTaker ||
          bw.wickets > highestWicketTaker.wickets ||
          (bw.wickets === highestWicketTaker.wickets &&
            bw.runsConceded < highestWicketTaker.runsConceded))
      ) {
        highestWicketTaker = {
          playerId: bw.playerId,
          name: bw.name,
          wickets: bw.wickets,
          runsConceded: bw.runsConceded,
          overs: bw.overs,
          teamShort: inn.bowlingTeam.shortName,
        };
      }
    }
  }

  let runsRequired: number | null = null;
  let ballsRemaining: number | null = null;
  let requiredRunRate: number | null = null;

  if (typeof target === 'number' && latestInnings && latestInnings.innings === 2) {
    runsRequired = Math.max(0, target - latestInnings.runs);
    ballsRemaining = Math.max(0, oversPerInnings * 6 - latestInnings.legalBalls);
    requiredRunRate =
      runsRequired === 0
        ? 0
        : ballsRemaining > 0
          ? calculateRunRate(runsRequired, ballsRemaining)
          : null;
  }

  return {
    matchId,
    cycle,
    lastSeq,
    dataGranularity: 'ball_by_ball',
    innings: inningsScorecards,
    currentBatters,
    currentBowler,
    currentPartnership,
    recentDeliveries: balls.slice(-12).reverse(),
    topScorer,
    highestWicketTaker,
    target: target ?? null,
    runsRequired,
    ballsRemaining,
    requiredRunRate,
    resultText: resultText ?? null,
    updatedAt: new Date().toISOString(),
  };
}

export function computeAnalytics(params: {
  matchId: string;
  cycle: number;
  oversPerInnings: number;
  teams: [TeamRefDTO, TeamRefDTO];
  balls: BallDTO[];
  target?: number | null;
}): AnalyticsDTO {
  const { matchId, cycle, oversPerInnings, teams, balls, target } = params;
  const runsPerOver: AnalyticsDTO['runsPerOver'] = [];
  const boundaryDistribution: AnalyticsDTO['boundaryDistribution'] = [];
  const wicketsTimeline: AnalyticsDTO['wicketsTimeline'] = [];
  const momentum: AnalyticsDTO['momentum'] = [];

  const inningsNumbers = Array.from(new Set(balls.map((b) => b.innings))).sort((a, b) => a - b);

  for (const inn of inningsNumbers) {
    const innBalls = balls.filter((b) => b.innings === inn);
    if (innBalls.length === 0) continue;
    const teamShort =
      teams.find((t) => t.id === innBalls[0].battingTeamId)?.shortName || `INN ${inn}`;

    const byOver = new Map<number, { runs: number; wickets: number }>();
    let dots = 0;
    let ones = 0;
    let twos = 0;
    let threes = 0;
    let fours = 0;
    let sixes = 0;
    let extrasCount = 0;
    let wktCounter = 0;

    for (const ball of innBalls) {
      const ov = byOver.get(ball.overNumber) || { runs: 0, wickets: 0 };
      ov.runs += ball.totalRuns;
      if (ball.isWicket) {
        ov.wickets += 1;
        wktCounter += 1;
        wicketsTimeline.push({
          innings: inn,
          over: ball.displayOver,
          score: ball.scoreAfter.runs,
          wicketNumber: wktCounter,
          batterName: ball.dismissedPlayerName || ball.batterName,
          teamShort,
        });
      }
      byOver.set(ball.overNumber, ov);

      if (ball.extraType !== 'none') extrasCount += 1;
      if (ball.totalRuns === 0) dots += 1;
      else if (ball.batterRuns === 1 && ball.extraType === 'none') ones += 1;
      else if (ball.batterRuns === 2 && ball.extraType === 'none') twos += 1;
      else if (ball.batterRuns === 3 && ball.extraType === 'none') threes += 1;
      else if (ball.batterRuns === 4) fours += 1;
      else if (ball.batterRuns === 6) sixes += 1;
    }

    boundaryDistribution.push({
      innings: inn,
      teamShort,
      dots,
      ones,
      twos,
      threes,
      fours,
      sixes,
      extras: extrasCount,
    });

    const sortedOvers = Array.from(byOver.keys()).sort((a, b) => a - b);
    let cumulative = 0;
    const recentRunsWindow: { runs: number; wickets: number }[] = [];

    for (const ovNum of sortedOvers) {
      const data = byOver.get(ovNum)!;
      cumulative += data.runs;
      runsPerOver.push({
        innings: inn,
        over: ovNum + 1,
        runs: data.runs,
        wickets: data.wickets,
        cumulativeRuns: cumulative,
        teamShort,
      });

      recentRunsWindow.push(data);
      if (recentRunsWindow.length > 3) recentRunsWindow.shift();
      const windowRuns = recentRunsWindow.reduce((s, r) => s + r.runs, 0);
      const windowWkts = recentRunsWindow.reduce((s, r) => s + r.wickets, 0);
      const rrLast3 = Number((windowRuns / recentRunsWindow.length).toFixed(2));
      const momentumScore = Number((rrLast3 * 5 - windowWkts * 12).toFixed(1));
      momentum.push({
        label: `${teamShort} O${ovNum + 1}`,
        innings: inn,
        over: ovNum + 1,
        momentumScore,
        runRateLast3: rrLast3,
        wicketsLast3: windowWkts,
      });
    }
  }

  // Documented simple estimate model — only enabled during 2nd innings with >= 6 legal balls
  const inn2Balls = balls.filter((b) => b.innings === 2);
  let winEstimate: AnalyticsDTO['winEstimate'] = {
    available: false,
    disclaimer:
      'Estimate unavailable until the second innings has at least 1 completed over.',
  };

  if (typeof target === 'number' && inn2Balls.length >= 6) {
    const latest = inn2Balls[inn2Balls.length - 1];
    const runsLeft = Math.max(0, target - latest.scoreAfter.runs);
    const ballsLeft = Math.max(0, oversPerInnings * 6 - latest.scoreAfter.legalBalls);
    const wktsInHand = Math.max(0, 10 - latest.scoreAfter.wickets);
    if (runsLeft === 0) {
      winEstimate = {
        available: true,
        disclaimer: 'Heuristic estimate based on wickets in hand and required run rate.',
        team1Chance: 0,
        team2Chance: 100,
        team1Short: teams[0].shortName,
        team2Short: teams[1].shortName,
      };
    } else if (ballsLeft === 0 || wktsInHand === 0) {
      winEstimate = {
        available: true,
        disclaimer: 'Heuristic estimate based on wickets in hand and required run rate.',
        team1Chance: 100,
        team2Chance: 0,
        team1Short: teams[0].shortName,
        team2Short: teams[1].shortName,
      };
    } else {
      const rrr = (runsLeft * 6) / ballsLeft;
      // Smooth logistic curve comparing RRR against par ~8.0 adjusted by wickets in hand
      const wicketBoost = (wktsInHand - 5) * 0.65;
      const logit = (8.0 + wicketBoost - rrr) * 0.48;
      const chaseProb = Math.min(96, Math.max(4, Math.round((1 / (1 + Math.exp(-logit))) * 100)));
      winEstimate = {
        available: true,
        disclaimer:
          'Estimated using a documented logistic model (par RRR 8.0, wickets-in-hand adjustment). Not a guarantee.',
        team1Chance: 100 - chaseProb,
        team2Chance: chaseProb,
        team1Short: teams[0].shortName,
        team2Short: teams[1].shortName,
      };
    }
  }

  return {
    matchId,
    cycle,
    runsPerOver,
    boundaryDistribution,
    wicketsTimeline,
    momentum,
    winEstimate,
    updatedAt: new Date().toISOString(),
  };
}
