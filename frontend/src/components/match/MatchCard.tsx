import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Heart, MapPin, Radio } from 'lucide-react';
import type { MatchDTO } from '@krikbuzz/shared';
import { Badge, LiveDot } from '../common/UI';

interface MatchCardProps {
  match: MatchDTO;
  isFavourite?: boolean;
  onToggleFavourite?: (teamId: string) => void;
  featured?: boolean;
  isCached?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  isFavourite,
  onToggleFavourite,
  featured = false,
  isCached = false,
}) => {
  const [team0, team1] = match.teams;
  const score0 = match.inningsScores.find((s) => s.battingTeamId === team0.id);
  const score1 = match.inningsScores.find((s) => s.battingTeamId === team1.id);
  const showCached = match.sourceType === 'real' && (match.isDelayed || isCached);

  return (
    <article
      className={`broadcast-card broadcast-card-interactive group flex flex-col justify-between rounded-2xl p-4 sm:p-5 ${
        featured
          ? 'border-[#00E5FF]/40 ring-1 ring-[#00E5FF]/20'
          : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {match.status === 'live' ? (
              showCached ? (
                <Badge tone="amber">Cached Score</Badge>
              ) : (
                <Badge tone="live">
                  <LiveDot /> LIVE
                </Badge>
              )
            ) : match.status === 'upcoming' ? (
              <Badge tone="brand">Upcoming</Badge>
            ) : (
              <Badge tone="neutral">{match.status}</Badge>
            )}
            <Badge tone={match.sourceType === 'demo' ? 'demo' : 'amber'}>
              {match.sourceType === 'demo' ? (
                <>
                  <Radio className="h-3 w-3" /> Demo Sim
                </>
              ) : (
                'Real Match'
              )}
            </Badge>
            <Badge tone="navy">{match.format.toUpperCase()}</Badge>
          </div>
          {onToggleFavourite && (
            <button
              type="button"
              onClick={() => onToggleFavourite(team0.id)}
              aria-label={`Favourite ${team0.name}`}
              className={`rounded-lg p-1.5 transition ${
                isFavourite
                  ? 'bg-[#FF4D6D]/20 text-[#FF4D6D]'
                  : 'text-[#A8B5D1] hover:bg-white/10 hover:text-[#F1F5FF]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavourite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <p className="mt-2.5 text-xs font-medium text-[#A8B5D1] truncate">{match.series}</p>

        <div className="mt-3.5 space-y-2.5">
          {[
            { team: team0, score: score0 },
            { team: team1, score: score1 },
          ].map(({ team, score }) => (
            <div key={team.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {team.logoUrl ? (
                  <img
                    src={team.logoUrl}
                    alt={`${team.name} flag`}
                    className="h-8 w-8 shrink-0 rounded-lg border border-white/10 bg-[#111936] object-cover"
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 text-[11px] font-extrabold text-white"
                    style={{
                      background: `linear-gradient(135deg, ${team.color || '#00E5FF'}88, #111936)`,
                    }}
                  >
                    {team.shortName.slice(0, 3)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#F1F5FF]">{team.name}</p>
                </div>
              </div>
              <div className="text-right tabular-score shrink-0">
                {score ? (
                  <>
                    <span className="text-lg font-extrabold text-[#F1F5FF]">
                      {score.runs}/{score.wickets}
                    </span>
                    <span className="ml-1.5 text-xs font-medium text-[#A8B5D1]">
                      ({score.overs})
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-medium text-[#A8B5D1]">—</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3.5 rounded-xl border border-white/10 bg-[#111936]/90 px-3 py-2 text-xs font-medium text-[#F1F5FF]">
          {match.resultText ? (
            <span className="font-bold text-[#B6FF3B]">{match.resultText}</span>
          ) : match.status === 'live' && typeof match.target === 'number' && match.runsRequired !== null ? (
            <span>
              Target <strong className="text-[#00E5FF]">{match.target}</strong> • Need{' '}
              <strong className="text-[#B6FF3B]">{match.runsRequired}</strong> off{' '}
              <strong>{match.ballsRemaining}</strong> balls
            </span>
          ) : match.statusNote ? (
            <span className="text-[#00E5FF]">{match.statusNote}</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#A8B5D1]">
              <Clock className="h-3.5 w-3.5" />
              {new Date(match.startTime).toLocaleString()}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#A8B5D1]/15 pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-[#A8B5D1] truncate">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
          <span className="truncate">
            {showCached && match.lastSyncedAt
              ? `Cached • ${new Date(match.lastSyncedAt).toLocaleTimeString()}`
              : match.venue}
          </span>
        </span>
        <Link
          to={`/matches/${match.id}`}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-[#00E5FF] hover:text-[#B6FF3B] transition"
        >
          Match Centre <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
};
