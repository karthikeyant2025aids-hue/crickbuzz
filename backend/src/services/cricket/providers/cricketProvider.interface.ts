import type { InningsScoreDTO, MatchFormat, MatchStatus, TeamRefDTO } from '@krikbuzz/shared';

export interface NormalizedProviderMatch {
  provider: string;
  providerMatchId: string;
  title: string;
  series: string;
  format: MatchFormat;
  oversPerInnings: number;
  teams: [TeamRefDTO, TeamRefDTO];
  venue: string;
  startTime: Date;
  status: MatchStatus;
  statusNote?: string;
  inningsScores: InningsScoreDTO[];
  currentInnings: number;
  currentScore: InningsScoreDTO | null;
  fantasyEnabled?: boolean;
  dataGranularity: 'ball_by_ball' | 'snapshot_only';
  providerUpdatedAt: Date;
}

export interface NormalizedProviderBall {
  providerEventId: string;
  innings: number;
  overNumber: number;
  deliveryNumber: number;
  battingTeamId: string;
  bowlingTeamId: string;
  batterName: string;
  nonStrikerName: string;
  bowlerName: string;
  batterRuns: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  totalRuns: number;
  extraType: 'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty';
  isLegalDelivery: boolean;
  isWicket: boolean;
  dismissedPlayerName?: string;
  commentaryText?: string;
}

export interface CricketDataProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchCurrentMatches(): Promise<NormalizedProviderMatch[]>;
  fetchFixtures(): Promise<NormalizedProviderMatch[]>;
  fetchMatchDetails(providerMatchId: string): Promise<NormalizedProviderMatch | null>;
  fetchScorecard(providerMatchId: string): Promise<unknown | null>;
  fetchBallByBall?(providerMatchId: string): Promise<NormalizedProviderBall[]>;
  fetchSquads?(providerMatchId: string): Promise<unknown | null>;
}
