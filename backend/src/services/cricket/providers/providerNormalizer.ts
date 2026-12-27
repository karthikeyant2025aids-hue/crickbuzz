import {
  calculateEconomy,
  calculateRunRate,
  calculateStrikeRate,
  type BatterStatDTO,
  type BowlerStatDTO,
  type InningsScorecardDTO,
  type InningsScoreDTO,
  type MatchFormat,
  type MatchStatus,
  type ScorecardDTO,
  type TeamRefDTO,
} from '@krikbuzz/shared';
import type { NormalizedProviderMatch } from './cricketProvider.interface.js';

export interface CricApiScoreItem {
  r?: number;
  w?: number;
  o?: number;
  inning?: string;
}

export interface CricApiTeamInfoItem {
  name?: string;
  shortname?: string;
  img?: string;
}

export interface CricApiMatchItem {
  id?: string;
  name?: string;
  matchType?: string;
  status?: string;
  venue?: string;
  date?: string;
  dateTimeGMT?: string;
  teams?: string[];
  teamInfo?: CricApiTeamInfoItem[];
  score?: CricApiScoreItem[];
  series_id?: string;
  matchStarted?: boolean;
  matchEnded?: boolean;
  fantasyEnabled?: boolean;
}

export function normalizeFormat(raw?: string, fallbackTitle?: string): { format: MatchFormat; oversPerInnings: number } {
  const f = (raw || '').toLowerCase();
  if (f.includes('t20')) return { format: 't20', oversPerInnings: 20 };
  if (f.includes('t10')) return { format: 't10', oversPerInnings: 10 };
  if (f.includes('odi')) return { format: 'odi', oversPerInnings: 50 };
  if (f.includes('test')) return { format: 'test', oversPerInnings: 90 };

  // Some live CricketData matches omit matchType (e.g. "South Africa vs England, 2nd Test")
  const title = (fallbackTitle || '').toLowerCase();
  if (/\bt20i?\b/.test(title)) return { format: 't20', oversPerInnings: 20 };
  if (/\bt10\b/.test(title)) return { format: 't10', oversPerInnings: 10 };
  if (/\bodi\b/.test(title) || /\bone day\b/.test(title)) return { format: 'odi', oversPerInnings: 50 };
  if (/\btest\b/.test(title)) return { format: 'test', oversPerInnings: 90 };
  return { format: 'other', oversPerInnings: 20 };
}

function resolveBattingTeam(
  rawInningLabel: string | undefined,
  teams: [TeamRefDTO, TeamRefDTO],
  idx: number,
  prevBattingTeamId: string | null
): TeamRefDTO {
  const cleaned = (rawInningLabel || '').toLowerCase().replace(/\binning\s*\d*/g, '').trim();
  const [t0, t1] = teams;

  const tokenMatchesTeam = (token: string, team: TeamRefDTO): boolean => {
    if (!token) return false;
    const tName = team.name.toLowerCase();
    const tShort = team.shortName.toLowerCase();
    return token.includes(tName) || (tShort.length >= 2 && token === tShort);
  };

  if (cleaned.includes(',')) {
    // CricketData often labels 2nd innings as "TeamA,TeamB Inning 1" in arbitrary order
    // (e.g., "South Africa,England Inning 1" OR "Thailand,Uzbekistan Inning 1").
    // Prefer the team that did NOT bat in the previous innings.
    const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
    const hasT0 = parts.some((p) => tokenMatchesTeam(p, t0));
    const hasT1 = parts.some((p) => tokenMatchesTeam(p, t1));
    if (hasT0 && hasT1 && prevBattingTeamId) {
      return prevBattingTeamId === t0.id ? t1 : t0;
    }
    const lead = parts[0] || '';
    if (tokenMatchesTeam(lead, t0)) return t0;
    if (tokenMatchesTeam(lead, t1)) return t1;
  }

  if (tokenMatchesTeam(cleaned, t0)) return t0;
  if (tokenMatchesTeam(cleaned, t1)) return t1;
  if (prevBattingTeamId) return prevBattingTeamId === t0.id ? t1 : t0;
  return idx === 0 ? t0 : t1;
}

export function normalizeStatus(item: CricApiMatchItem): MatchStatus {
  const statusText = (item.status || '').toLowerCase();
  if (statusText.includes('abandon') || statusText.includes('no result') || statusText.includes('cancel')) {
    return 'abandoned';
  }
  if (item.matchEnded) return 'completed';
  if (item.matchStarted) return 'live';
  return 'upcoming';
}

/**
 * Converts CricketData float overs representation (e.g., 14.3 meaning 14 overs and 3 balls)
 * into exact legal balls without decimal arithmetic bugs.
 */
export function providerOversToLegalBalls(overs?: number): number {
  if (typeof overs !== 'number' || !Number.isFinite(overs) || overs < 0) return 0;
  const completed = Math.floor(overs);
  const remStr = overs.toFixed(1).split('.')[1] || '0';
  const remBalls = Math.min(5, Math.max(0, parseInt(remStr, 10) || 0));
  return completed * 6 + remBalls;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'team';
}

export function normalizeCricApiMatch(item: CricApiMatchItem): NormalizedProviderMatch | null {
  if (!item.id || !item.name) return null;

  const { format, oversPerInnings } = normalizeFormat(item.matchType, item.name);
  const status = normalizeStatus(item);

  const info0 = item.teamInfo?.[0];
  const info1 = item.teamInfo?.[1];
  const name0 = info0?.name || item.teams?.[0] || 'Team A';
  const name1 = info1?.name || item.teams?.[1] || 'Team B';
  const short0 = info0?.shortname || name0.slice(0, 3).toUpperCase();
  const short1 = info1?.shortname || name1.slice(0, 3).toUpperCase();

  const teams: [TeamRefDTO, TeamRefDTO] = [
    {
      id: `real-${slugify(short0 || name0)}`,
      name: name0,
      shortName: short0.slice(0, 5),
      logoUrl: info0?.img || '',
      color: '#087F5B',
    },
    {
      id: `real-${slugify(short1 || name1)}`,
      name: name1,
      shortName: short1.slice(0, 5),
      logoUrl: info1?.img || '',
      color: '#10243A',
    },
  ];

  const rawScores = Array.isArray(item.score) ? item.score : [];
  let prevBattingTeamId: string | null = null;
  const inningsScores: InningsScoreDTO[] = rawScores.map((s, idx) => {
    const team = resolveBattingTeam(s.inning, teams, idx, prevBattingTeamId);
    prevBattingTeamId = team.id;
    const legalBalls = providerOversToLegalBalls(s.o);
    const runs = typeof s.r === 'number' ? s.r : 0;
    const wickets = typeof s.w === 'number' ? s.w : 0;
    const oversStr = typeof s.o === 'number' ? `${Math.floor(legalBalls / 6)}.${legalBalls % 6}` : '0.0';
    return {
      innings: idx + 1,
      battingTeamId: team.id,
      battingTeamShort: team.shortName,
      runs,
      wickets,
      legalBalls,
      overs: oversStr,
      runRate: calculateRunRate(runs, legalBalls),
      isCompleted: status === 'completed' || idx < rawScores.length - 1,
    };
  });

  const currentScore = inningsScores.length > 0 ? inningsScores[inningsScores.length - 1] : null;
  const parsedDate = item.dateTimeGMT || item.date ? new Date(item.dateTimeGMT || item.date!) : new Date();

  return {
    provider: 'cricketdata',
    providerMatchId: item.id,
    title: item.name,
    series: item.name.includes(',') ? item.name.split(',').slice(1).join(',').trim() : item.matchType?.toUpperCase() || 'International',
    format,
    oversPerInnings,
    teams,
    venue: item.venue || 'TBD',
    startTime: Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
    status,
    statusNote: item.status || '',
    inningsScores,
    currentInnings: currentScore ? currentScore.innings : 1,
    currentScore,
    fantasyEnabled: Boolean(item.fantasyEnabled),
    // CricketData.org v1 public endpoints return score snapshots; never fabricate ball-by-ball!
    dataGranularity: 'snapshot_only',
    providerUpdatedAt: new Date(),
  };
}

interface CricApiScorecardBatter {
  batsman?: { id?: string; name?: string };
  'dismissal-text'?: string;
  dismissal?: string;
  r?: number;
  b?: number;
  '4s'?: number;
  '6s'?: number;
  sr?: number;
}

interface CricApiScorecardBowler {
  bowler?: { id?: string; name?: string };
  o?: number;
  m?: number;
  r?: number;
  w?: number;
  nb?: number;
  wd?: number;
  eco?: number;
}

interface CricApiScorecardInning {
  inning?: string;
  batting?: CricApiScorecardBatter[];
  bowling?: CricApiScorecardBowler[];
  extras?: { r?: number; b?: number; lb?: number; w?: number; nb?: number; p?: number };
  totals?: { R?: number; O?: number; W?: number; RR?: number };
}

/**
 * Normalizes a real CricketData.org /match_scorecard response into Krikbuzz Live's ScorecardDTO
 * so real players, batting, bowling, topScorer, and highestWicketTaker render cleanly and
 * power Ask the Match AI strictly from real stored data (never fabricating ball-by-ball events).
 */
export function normalizeCricApiScorecard(
  rawData: unknown,
  match: {
    matchId: string;
    currentCycle: number;
    lastSeq: number;
    teams: [TeamRefDTO, TeamRefDTO];
    inningsScores: InningsScoreDTO[];
    resultText?: string | null;
  }
): Partial<ScorecardDTO> | null {
  const payload = rawData as { scorecard?: CricApiScorecardInning[] } | null;
  if (!payload || !Array.isArray(payload.scorecard) || payload.scorecard.length === 0) {
    return null;
  }

  let prevBattingTeamId: string | null = null;
  const innings: InningsScorecardDTO[] = payload.scorecard.map((inn, idx) => {
    const [t0, t1] = match.teams;
    const battingTeam = resolveBattingTeam(inn.inning, match.teams, idx, prevBattingTeamId);
    prevBattingTeamId = battingTeam.id;
    const bowlingTeam = battingTeam.id === t0.id ? t1 : t0;

    const scoreSnap = match.inningsScores[idx];
    const runs = typeof inn.totals?.R === 'number' ? inn.totals.R : scoreSnap?.runs ?? 0;
    const wickets = typeof inn.totals?.W === 'number' ? inn.totals.W : scoreSnap?.wickets ?? 0;
    const legalBalls =
      typeof inn.totals?.O === 'number'
        ? providerOversToLegalBalls(inn.totals.O)
        : scoreSnap?.legalBalls ?? 0;
    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

    const batters: BatterStatDTO[] = (inn.batting || []).map((b, bIdx) => {
      const bRuns = typeof b.r === 'number' ? b.r : 0;
      const bBalls = typeof b.b === 'number' ? b.b : 0;
      const disText = b['dismissal-text'] || b.dismissal || 'not out';
      const isOut = !disText.toLowerCase().includes('not out');
      return {
        playerId: b.batsman?.id || `real-bat-${idx}-${bIdx}`,
        name: b.batsman?.name || 'Unknown Batter',
        runs: bRuns,
        ballsFaced: bBalls,
        fours: typeof b['4s'] === 'number' ? b['4s'] : 0,
        sixes: typeof b['6s'] === 'number' ? b['6s'] : 0,
        strikeRate:
          typeof b.sr === 'number' ? Number(b.sr.toFixed(2)) : calculateStrikeRate(bRuns, bBalls),
        isOut,
        dismissalText: disText,
        battingOrder: bIdx + 1,
      };
    });

    const bowlers: BowlerStatDTO[] = (inn.bowling || []).map((bw, bwIdx) => {
      const bwLegal = providerOversToLegalBalls(bw.o);
      const bwRuns = typeof bw.r === 'number' ? bw.r : 0;
      return {
        playerId: bw.bowler?.id || `real-bowl-${idx}-${bwIdx}`,
        name: bw.bowler?.name || 'Unknown Bowler',
        legalBalls: bwLegal,
        overs: `${Math.floor(bwLegal / 6)}.${bwLegal % 6}`,
        maidens: typeof bw.m === 'number' ? bw.m : 0,
        runsConceded: bwRuns,
        wickets: typeof bw.w === 'number' ? bw.w : 0,
        economy:
          typeof bw.eco === 'number' ? Number(bw.eco.toFixed(2)) : calculateEconomy(bwRuns, bwLegal),
        wides: typeof bw.wd === 'number' ? bw.wd : 0,
        noBalls: typeof bw.nb === 'number' ? bw.nb : 0,
      };
    });

    const ex = inn.extras || {};
    const extras = {
      wides: typeof ex.w === 'number' ? ex.w : 0,
      noBalls: typeof ex.nb === 'number' ? ex.nb : 0,
      byes: typeof ex.b === 'number' ? ex.b : 0,
      legByes: typeof ex.lb === 'number' ? ex.lb : 0,
      penaltyRuns: typeof ex.p === 'number' ? ex.p : 0,
      total: typeof ex.r === 'number' ? ex.r : 0,
    };

    return {
      innings: idx + 1,
      battingTeam,
      bowlingTeam,
      runs,
      wickets,
      legalBalls,
      overs,
      runRate:
        typeof inn.totals?.RR === 'number' ? inn.totals.RR : calculateRunRate(runs, legalBalls),
      extras,
      batters,
      bowlers,
      partnerships: [],
      fallOfWickets: [],
      didNotBat: [],
    };
  });

  let topScorer: ScorecardDTO['topScorer'] = null;
  for (const inn of innings) {
    for (const b of inn.batters) {
      if (
        !topScorer ||
        b.runs > topScorer.runs ||
        (b.runs === topScorer.runs && b.ballsFaced < topScorer.ballsFaced)
      ) {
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

  let highestWicketTaker: ScorecardDTO['highestWicketTaker'] = null;
  for (const inn of innings) {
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

  return {
    matchId: match.matchId,
    cycle: match.currentCycle,
    lastSeq: match.lastSeq,
    dataGranularity: 'snapshot_only',
    innings,
    currentBatters: [],
    currentBowler: null,
    currentPartnership: null,
    recentDeliveries: [],
    topScorer,
    highestWicketTaker,
    resultText: match.resultText ?? null,
    updatedAt: new Date().toISOString(),
  };
}
