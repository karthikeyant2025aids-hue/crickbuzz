import type {
  CreateMatchVideoInput,
  MatchVideoDTO,
  MatchVideosResponseDTO,
  MatchVideoType,
} from '@krikbuzz/shared';
import { Match } from '../../models/Match.js';
import { MatchVideo, type IMatchVideo } from '../../models/MatchVideo.js';
import { AppError } from '../../utils/errors.js';

const VIDEO_TYPE_ORDER: Record<MatchVideoType, number> = {
  live: 0,
  full_replay: 1,
  highlights: 2,
};

export function isSafeHttpsUrl(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getVideoCtaLabel(video: Pick<MatchVideoDTO, 'videoType' | 'broadcasterName'>): string {
  if (video.videoType === 'full_replay') return 'Watch Replay';
  if (video.videoType === 'highlights') return 'Watch Highlights';
  return `Watch on ${video.broadcasterName}`;
}

export function toMatchVideoDTO(doc: IMatchVideo | Record<string, unknown>): MatchVideoDTO {
  const raw = doc as Record<string, unknown>;
  const embedAuthorized = Boolean(raw.embedAuthorized) && isSafeHttpsUrl(raw.embedUrl as string | null);
  const verifiedAt = raw.verifiedAt instanceof Date ? raw.verifiedAt : new Date(String(raw.verifiedAt || Date.now()));
  const regions = Array.isArray(raw.regions)
    ? (raw.regions as string[]).map((r) => String(r).toUpperCase())
    : ['GLOBAL'];

  return {
    id: String(raw._id || raw.id || ''),
    matchId: String(raw.matchId || ''),
    broadcasterName: String(raw.broadcasterName || ''),
    title: raw.title ? String(raw.title) : undefined,
    videoType: (raw.videoType as MatchVideoType) || 'highlights',
    watchUrl: String(raw.watchUrl || ''),
    embedUrl: embedAuthorized ? String(raw.embedUrl) : null,
    embedAuthorized,
    regions,
    subscriptionRequired: Boolean(raw.subscriptionRequired),
    authNote: raw.authNote ? String(raw.authNote) : undefined,
    verified: Boolean(raw.verified),
    verifiedAt: Number.isNaN(verifiedAt.getTime()) ? new Date().toISOString() : verifiedAt.toISOString(),
    source: raw.source === 'provider' ? 'provider' : 'admin_verified',
  };
}

export async function getVerifiedMatchVideos(
  matchId: string,
  region?: string
): Promise<MatchVideosResponseDTO> {
  const match = await Match.findOne({ matchId }).select('matchId sourceType status').lean<{
    matchId: string;
    sourceType: 'demo' | 'real';
    status: string;
  } | null>();

  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }

  // Never attach or return simulated/demo video as real match viewing options
  if (match.sourceType === 'demo') {
    return {
      matchId,
      videos: [],
      providerSupportsVideo: false,
      note: 'Simulated demo match — no official broadcaster video exists.',
    };
  }

  const normalizedRegion = region ? region.trim().toUpperCase() : '';
  const query: Record<string, unknown> = { matchId, verified: true };
  if (normalizedRegion && /^[A-Z]{2}$/.test(normalizedRegion)) {
    query.regions = { $in: [normalizedRegion, 'GLOBAL'] };
  }

  const docs = await MatchVideo.find(query).lean();

  const videos = docs
    .map((doc) => toMatchVideoDTO(doc as unknown as Record<string, unknown>))
    .filter((v) => isSafeHttpsUrl(v.watchUrl))
    .sort((a, b) => {
      const typeDiff = VIDEO_TYPE_ORDER[a.videoType] - VIDEO_TYPE_ORDER[b.videoType];
      if (typeDiff !== 0) return typeDiff;
      return b.verifiedAt.localeCompare(a.verifiedAt);
    });

  return {
    matchId,
    videos,
    providerSupportsVideo: false,
    note:
      videos.length > 0
        ? 'Verified official broadcaster viewing option(s). Live scores/text are sourced separately from CricketData.org.'
        : 'CricketData.org provides scores and statistics only (no live video, replays, or broadcaster stream links). Official video unavailable.',
  };
}

export async function addAdminMatchVideo(
  matchId: string,
  input: CreateMatchVideoInput,
  adminEmail: string
): Promise<MatchVideoDTO> {
  const match = await Match.findOne({ matchId }).select('matchId sourceType').lean<{
    matchId: string;
    sourceType: 'demo' | 'real';
  } | null>();

  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
  }
  if (match.sourceType === 'demo') {
    throw new AppError(
      400,
      'DEMO_VIDEO_NOT_ALLOWED',
      'Official broadcaster video records can only be attached to real matches.'
    );
  }
  if (!isSafeHttpsUrl(input.watchUrl)) {
    throw new AppError(400, 'INVALID_WATCH_URL', 'Official watchUrl must use https://');
  }
  if (input.embedAuthorized && !isSafeHttpsUrl(input.embedUrl)) {
    throw new AppError(400, 'INVALID_EMBED_URL', 'Authorized embedUrl must use https://');
  }

  const doc = await MatchVideo.create({
    matchId,
    broadcasterName: input.broadcasterName,
    title: input.title || '',
    videoType: input.videoType,
    watchUrl: input.watchUrl,
    embedUrl: input.embedAuthorized ? input.embedUrl : null,
    embedAuthorized: Boolean(input.embedAuthorized),
    regions: Array.from(new Set(input.regions.map((r) => r.toUpperCase()))),
    subscriptionRequired: Boolean(input.subscriptionRequired),
    authNote: input.authNote || '',
    verified: input.verified !== false,
    verifiedAt: new Date(),
    source: 'admin_verified',
    createdBy: adminEmail,
  });

  return toMatchVideoDTO(doc);
}

export async function removeAdminMatchVideo(matchId: string, videoId: string): Promise<boolean> {
  const deleted = await MatchVideo.findOneAndDelete({ _id: videoId, matchId });
  return Boolean(deleted);
}
