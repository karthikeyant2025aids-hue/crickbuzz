import type { BallDTO, MatchDTO, ScorecardDTO } from '@krikbuzz/shared';
import { Ball } from '../../models/Ball.js';
import { Match } from '../../models/Match.js';
import { AppError } from '../../utils/errors.js';
import { toBallDTO, toMatchDTO } from '../../utils/mappers.js';
import { getMatchScorecard } from '../cricket/scorecard.service.js';

export interface VerifiedMatchContext {
  match: MatchDTO;
  scorecard: ScorecardDTO;
  recentBalls: BallDTO[];
  lastOverSummary: {
    innings: number;
    over: number; // 1-based display
    runs: number;
    wickets: number;
    events: string[];
  } | null;
  lastFiveOversSummary: {
    innings: number;
    fromOver: number;
    toOver: number;
    runs: number;
    wickets: number;
  } | null;
  dataTimestamp: string;
}

export async function buildVerifiedMatchContext(matchId: string): Promise<VerifiedMatchContext> {
  const matchDoc = await Match.findOne({ matchId });
  if (!matchDoc) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }
  const match = toMatchDTO(matchDoc);
  const scorecard = await getMatchScorecard(matchId);

  let recentBalls: BallDTO[] = [];
  let lastOverSummary: VerifiedMatchContext['lastOverSummary'] = null;
  let lastFiveOversSummary: VerifiedMatchContext['lastFiveOversSummary'] = null;

  if (match.dataGranularity === 'ball_by_ball') {
    const ballDocs = await Ball.find({ matchId, cycle: match.currentCycle })
      .sort({ seq: -1 })
      .limit(42)
      .lean();
    recentBalls = ballDocs
      .map((b) => toBallDTO(b as unknown as Parameters<typeof toBallDTO>[0]))
      .reverse();

    if (recentBalls.length > 0) {
      const latest = recentBalls[recentBalls.length - 1];
      const innBalls = recentBalls.filter((b) => b.innings === latest.innings);
      const lastOverNum = latest.overNumber;
      const lastOverBalls = innBalls.filter((b) => b.overNumber === lastOverNum);
      lastOverSummary = {
        innings: latest.innings,
        over: lastOverNum + 1,
        runs: lastOverBalls.reduce((s, b) => s + b.totalRuns, 0),
        wickets: lastOverBalls.filter((b) => b.isWicket).length,
        events: lastOverBalls.map((b) =>
          b.isWicket
            ? 'W'
            : b.extraType === 'wide'
              ? `${b.totalRuns}wd`
              : b.extraType === 'no_ball'
                ? `${b.totalRuns}nb`
                : b.extraType === 'bye'
                  ? `${b.totalRuns}b`
                  : b.extraType === 'leg_bye'
                    ? `${b.totalRuns}lb`
                    : String(b.totalRuns)
        ),
      };

      const minOver = Math.max(0, lastOverNum - 4);
      const lastFiveBalls = innBalls.filter(
        (b) => b.overNumber >= minOver && b.overNumber <= lastOverNum
      );
      lastFiveOversSummary = {
        innings: latest.innings,
        fromOver: minOver + 1,
        toOver: lastOverNum + 1,
        runs: lastFiveBalls.reduce((s, b) => s + b.totalRuns, 0),
        wickets: lastFiveBalls.filter((b) => b.isWicket).length,
      };
    }
  }

  return {
    match,
    scorecard,
    recentBalls,
    lastOverSummary,
    lastFiveOversSummary,
    dataTimestamp: (match.lastSyncedAt || scorecard.updatedAt || new Date().toISOString()),
  };
}
