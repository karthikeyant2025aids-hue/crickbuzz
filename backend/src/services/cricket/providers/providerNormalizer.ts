import { calculateRunRate, type InningsScoreDTO, type MatchFormat, type MatchStatus, type TeamRefDTO } from '@krikbuzz/shared';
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

export function normalizeFormat(raw?: string): { format: MatchFormat; oversPerInnings: number } {
  const f = (raw || '').toLowerCase();
  if (f.includes('t20')) return { format: 't20', oversPerInnings: 20 };
  if (f.includes('t10')) return { format: 't10', oversPerInnings: 10 };
  if (f.includes('odi')) return { format: 'odi', oversPerInnings: 50 };
  if (f.includes('test')) return { format: 'test', oversPerInnings: 90 };
  return { format: 'other', oversPerInnings: 20 };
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

  const { format, oversPerInnings } = normalizeFormat(item.matchType);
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
  const inningsScores: InningsScoreDTO[] = rawScores.map((s, idx) => {
    const rawLabel = (s.inning || '').toLowerCase().replace(/\binning\s*\d*/g, '').trim();
    const battingToken = rawLabel.split(',')[0].trim();
    const matches0 =
      battingToken.length > 0 &&
      (battingToken.includes(name0.toLowerCase()) ||
        (short0.length >= 2 && battingToken === short0.toLowerCase()));
    const matches1 =
      battingToken.length > 0 &&
      (battingToken.includes(name1.toLowerCase()) ||
        (short1.length >= 2 && battingToken === short1.toLowerCase()));
    const team = matches0 ? teams[0] : matches1 ? teams[1] : idx === 0 ? teams[0] : teams[1];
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
