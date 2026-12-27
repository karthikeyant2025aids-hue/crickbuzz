import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe, Lock, Play, Tv, VideoOff } from 'lucide-react';
import type { MatchStatus, MatchVideoDTO, MatchVideosResponseDTO } from '@krikbuzz/shared';
import { Badge, Card, LiveDot, Skeleton } from '../common/UI';

function isSafeHttps(url?: string | null): boolean {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function getVideoButtonLabel(video: Pick<MatchVideoDTO, 'videoType' | 'broadcasterName'>): string {
  if (video.videoType === 'full_replay') return 'Watch Replay';
  if (video.videoType === 'highlights') return 'Watch Highlights';
  return `Watch on ${video.broadcasterName}`;
}

function getVideoTypeBadge(video: MatchVideoDTO): { tone: 'live' | 'brand' | 'violet'; label: string } {
  if (video.videoType === 'live') return { tone: 'live', label: 'Live Broadcast' };
  if (video.videoType === 'full_replay') return { tone: 'brand', label: 'Full Replay' };
  return { tone: 'violet', label: 'Highlights' };
}

export const MatchVideoPanel: React.FC<{
  data?: MatchVideosResponseDTO;
  matchStatus: MatchStatus;
  isLoading: boolean;
  isError: boolean;
}> = ({ data, matchStatus, isLoading, isError }) => {
  const [selectedId, setSelectedId] = useState<string>('');

  const videos = useMemo(() => {
    const list = data?.videos || [];
    return list.filter((v) => v.verified && isSafeHttps(v.watchUrl));
  }, [data]);

  const active = useMemo(() => {
    if (videos.length === 0) return null;
    return videos.find((v) => v.id === selectedId) || videos[0];
  }, [videos, selectedId]);

  if (isLoading) {
    return <Skeleton className="h-16 rounded-2xl" />;
  }

  if (isError || !active) {
    return (
      <Card
        padded={false}
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5 border-dashed border-[#A8B5D1]/25"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111936] border border-[#A8B5D1]/20 text-[#A8B5D1]">
            <VideoOff className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#F1F5FF]">Official video unavailable</p>
            <p className="text-xs text-[#A8B5D1]">
              {data?.note ||
                'No verified official broadcaster video is linked for this match. Live scores and stats continue independently.'}
            </p>
          </div>
        </div>
        <Badge tone="neutral">Scores Only</Badge>
      </Card>
    );
  }

  const canEmbed = active.embedAuthorized && isSafeHttps(active.embedUrl);
  const typeMeta = getVideoTypeBadge(active);
  const ctaLabel = getVideoButtonLabel(active);

  return (
    <Card padded={false} className="overflow-hidden border-[#00E5FF]/30">
      {/* Top Option Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#111936]/90 px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={typeMeta.tone}>
            {active.videoType === 'live' && matchStatus === 'live' && <LiveDot />}
            {typeMeta.label}
          </Badge>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F1F5FF]">
            <Tv className="h-3.5 w-3.5 text-[#00E5FF]" /> {active.broadcasterName}
          </span>
          {active.subscriptionRequired && (
            <Badge tone="amber">
              <Lock className="h-2.5 w-2.5" /> Subscription
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#A8B5D1]/20 bg-[#182440] px-2.5 py-0.5 text-[10px] font-semibold text-[#A8B5D1]">
            <Globe className="h-3 w-3 text-[#00E5FF]" />
            {active.regions.join(', ')}
          </span>
          {videos.length > 1 &&
            videos.map((v) => {
              const isSelected = v.id === active.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    isSelected
                      ? 'bg-[#00E5FF] text-[#0B1026]'
                      : 'border border-white/10 bg-[#182440] text-[#A8B5D1] hover:text-[#F1F5FF]'
                  }`}
                >
                  {v.videoType === 'full_replay'
                    ? 'Replay'
                    : v.videoType === 'highlights'
                      ? 'Highlights'
                      : v.broadcasterName}
                </button>
              );
            })}
        </div>
      </div>

      {/* Authorized Embed Player OR Official External Watch Card */}
      {canEmbed && active.embedUrl ? (
        <div className="bg-[#0B1026]">
          <div className="relative aspect-video w-full">
            <iframe
              src={active.embedUrl}
              title={active.title || `${active.broadcasterName} — ${typeMeta.label}`}
              className="absolute inset-0 h-full w-full border-0"
              allow="encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 text-xs text-[#A8B5D1]">
            <span>
              {active.authNote ||
                (active.subscriptionRequired
                  ? `Sign in with your ${active.broadcasterName} account if prompted.`
                  : `Embedded from authorized player (${active.broadcasterName}).`)}
            </span>
            <a
              href={active.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#00E5FF] hover:underline"
            >
              {ctaLabel} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 bg-gradient-to-r from-[#182440] via-[#121B38] to-[#0B1026] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-extrabold text-[#F1F5FF] truncate">
              {active.title || `${active.broadcasterName} — Official ${typeMeta.label}`}
            </p>
            <p className="text-xs text-[#A8B5D1]">
              {active.authNote ||
                `Embedding is not authorized by ${active.broadcasterName}. Open the official watch page to stream legally.`}
              {active.subscriptionRequired && ' Subscription may be required.'}
            </p>
          </div>
          <a
            href={active.watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary-cyan inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            {ctaLabel}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </Card>
  );
};
