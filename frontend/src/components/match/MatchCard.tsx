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
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  isFavourite,
  onToggleFavourite,
  featured = false,
}) => {
  const [team0, team1] = match.teams;
  const score0 = match.inningsScores.find((s) => s.battingTeamId === team0.id);
  const score1 = match.inningsScores.find((s) => s.battingTeamId === team1.id);

  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border bg-white p-4 sm:p-5 transition hover:border-[#087F5B]/45 ${
        featured ? 'border-[#087F5B]/35 ring-1 ring-[#087F5B]/10' : 'border-[#E2E8F0]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {match.status === 'live' ? (
              <Badge tone="live">
                <LiveDot /> LIVE
              </Badge>
            ) : match.status === 'upcoming' ? (
              <Badge tone="amber">Upcoming</Badge>
            ) : (
              <Badge tone="neutral">{match.status}</Badge>
            )}
            <Badge tone={match.sourceType === 'demo' ? 'demo' : 'brand'}>
              {match.sourceType === 'demo' ? (
                <>
                  <Radio className="h-3 w-3" /> Demo Sim
                </>
              ) : (
                'Real Match'
              )}
            </Badge>
            <Badge tone="neutral">{match.format.toUpperCase()}</Badge>
          </div>
          {onToggleFavourite && (
            <button
              type="button"
              onClick={() => onToggleFavourite(team0.id)}
              aria-label={`Favourite ${team0.name}`}
              className={`rounded-lg p-1.5 transition ${
                isFavourite
                  ? 'bg-red-50 text-[#E53935]'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#10243A]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavourite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <p className="mt-2.5 text-xs font-medium text-[#64748B] truncate">{match.series}</p>

        <div className="mt-3 space-y-2.5">
          {[
            { team: team0, score: score0 },
            { team: team1, score: score1 },
          ].map(({ team, score }) => (
            <div key={team.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
                  style={{ backgroundColor: team.color || '#10243A' }}
                >
                  {team.shortName.slice(0, 3)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#10243A]">{team.name}</p>
                </div>
              </div>
              <div className="text-right tabular-score shrink-0">
                {score ? (
                  <>
                    <span className="text-base font-extrabold text-[#10243A]">
                      {score.runs}/{score.wickets}
                    </span>
                    <span className="ml-1.5 text-xs font-medium text-[#64748B]">
                      ({score.overs})
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-medium text-[#64748B]">—</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3.5 rounded-xl bg-[#F5F7FA] px-3 py-2 text-xs font-medium text-[#10243A]">
          {match.resultText ? (
            <span className="font-semibold text-[#087F5B]">{match.resultText}</span>
          ) : match.status === 'live' && typeof match.target === 'number' && match.runsRequired !== null ? (
            <span>
              Target {match.target} • Need <strong>{match.runsRequired}</strong> off{' '}
              <strong>{match.ballsRemaining}</strong> balls
            </span>
          ) : match.statusNote ? (
            <span>{match.statusNote}</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#64748B]">
              <Clock className="h-3.5 w-3.5" />
              {new Date(match.startTime).toLocaleString()}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] truncate">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{match.venue}</span>
        </span>
        <Link
          to={`/matches/${match.id}`}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#087F5B] hover:text-[#066347]"
        >
          Match Centre <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
};
