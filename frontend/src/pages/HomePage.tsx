import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Radio, Sparkles, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { matchService } from '../services/match.service';
import { predictionService, profileService } from '../services/feature.services';
import { MatchCard } from '../components/match/MatchCard';
import { Badge, Card, EmptyState, LiveDot, Skeleton } from '../components/common/UI';

export const HomePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['matches', 'home'],
    queryFn: () => matchService.list({ limit: 35 }),
    refetchInterval: 10_000,
  });

  const { data: globalBoard = [] } = useQuery({
    queryKey: ['leaderboard', 'global', 'preview'],
    queryFn: () => predictionService.getGlobalLeaderboard('global'),
    refetchInterval: 30_000,
  });

  const favMut = useMutation({
    mutationFn: async (teamId: string) => {
      if (!user) throw new Error('Login required');
      if (user.favouriteTeams.includes(teamId)) {
        return profileService.removeFavourite(teamId);
      }
      return profileService.addFavourite(teamId);
    },
    onSuccess: async () => {
      await refreshUser();
      void qc.invalidateQueries({ queryKey: ['matches'] });
      toast.push('Favourites updated', 'success');
    },
    onError: () => toast.push('Log in to save favourite teams', 'info'),
  });

  const matches = data?.matches || [];
  const providerStale =
    data?.provider?.status === 'quota_exhausted' || data?.provider?.status === 'degraded';
  const demoMatch = matches.find((m) => m.id === 'demo') || null;
  const realMatches = matches.filter((m) => m.sourceType === 'real');
  const realLiveMatches = realMatches.filter((m) => m.status === 'live');
  const upcomingMatches = realMatches.filter((m) => m.status === 'upcoming');
  const completedMatches = realMatches.filter((m) => m.status === 'completed');
  const featured = realLiveMatches[0] || upcomingMatches[0] || completedMatches[0] || demoMatch;

  return (
    <div className="space-y-6">
      {/* Stadium Broadcast Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#00E5FF]/25 bg-gradient-to-br from-[#182440] via-[#121A38] to-[#0B1026] p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85),0_0_40px_-20px_rgba(0,229,255,0.35)]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#8B5CF6]/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#00E5FF]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative grid gap-6 lg:grid-cols-3 lg:items-center">
          <div className="lg:col-span-2 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="live">
                <LiveDot /> Broadcast Match Centre
              </Badge>
              <Badge tone="amber">Points-Only Arena</Badge>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight text-[#F1F5FF]">
              Every Ball. Every Fan.{' '}
              <span className="bg-gradient-to-r from-[#00E5FF] via-[#8B5CF6] to-[#B6FF3B] bg-clip-text text-transparent">
                Every Moment.
              </span>
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-[#A8B5D1]">
              Real international &amp; domestic cricket scores alongside an always-live T20 simulator
              — powered by gap-free WebSocket replay, grounded Gemini AI, predictions, and live fan
              chat.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={featured ? `/matches/${featured.id}` : '/matches/demo'}
                className="btn-primary-cyan inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
              >
                <Radio className="h-4 w-4" />
                {realLiveMatches.length > 0 ? 'Watch Live Match' : 'Open Featured Match'}
              </Link>
              <Link
                to="/matches/demo"
                className="inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-4 py-2.5 text-sm font-bold text-[#F1F5FF] hover:bg-[#8B5CF6]/25 transition"
              >
                <Zap className="h-4 w-4 text-[#B6FF3B]" /> Live Demo Simulator
              </Link>
            </div>
          </div>

          {featured && (
            <Link
              to={`/matches/${featured.id}`}
              className="broadcast-card-interactive block rounded-2xl border border-[#00E5FF]/35 bg-[#0B1026]/75 p-5 backdrop-blur-md"
            >
              <div className="flex items-center justify-between text-[11px] text-[#A8B5D1] mb-3">
                <span className="font-bold uppercase tracking-wider text-[#00E5FF]">
                  {featured.sourceType === 'demo'
                    ? 'Demo Simulator'
                    : featured.status === 'live'
                      ? 'Featured Real Live'
                      : featured.status === 'upcoming'
                        ? 'Next Real Fixture'
                        : 'Latest Real Result'}
                </span>
                <ArrowRight className="h-4 w-4 text-[#00E5FF]" />
              </div>
              <p className="text-xs text-[#A8B5D1] truncate">{featured.series}</p>
              <div className="mt-3 space-y-2.5 tabular-score">
                {featured.teams.map((t) => {
                  const sc = featured.inningsScores.find((s) => s.battingTeamId === t.id);
                  return (
                    <div key={t.id} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F1F5FF] min-w-0">
                        {t.logoUrl && (
                          <img
                            src={t.logoUrl}
                            alt=""
                            className="h-6 w-6 rounded-md object-cover bg-[#182440]"
                          />
                        )}
                        <span className="truncate">{t.shortName}</span>
                      </span>
                      <span className="text-xl font-extrabold text-[#F1F5FF] shrink-0">
                        {sc ? `${sc.runs}/${sc.wickets}` : '—'}
                        {sc && (
                          <span className="ml-1.5 text-xs font-medium text-[#A8B5D1]">
                            ({sc.overs})
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs font-bold text-[#B6FF3B] truncate">
                {featured.resultText || featured.statusNote || 'Tap to open Match Centre'}
              </p>
            </Link>
          )}
        </div>
      </section>

      {data?.provider && !data.provider.configured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/12 px-4 py-3 text-xs text-[#F1F5FF]">
          <span>
            <strong className="text-[#00E5FF]">Real cricket API note:</strong> External provider key
            is not configured. The always-live T20 demo simulator remains fully operational.
          </span>
          <Link to="/matches/demo" className="font-bold text-[#B6FF3B] underline">
            Open Demo
          </Link>
        </div>
      )}

      {data?.provider &&
        data.provider.configured &&
        (data.provider.status === 'quota_exhausted' || data.provider.status === 'degraded') && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B6FF3B]/40 bg-[#B6FF3B]/10 px-4 py-3 text-xs text-[#F1F5FF]"
          >
            <span>
              <strong className="text-[#B6FF3B]">Cached real-match scores:</strong>{' '}
              {data.provider.status === 'quota_exhausted'
                ? 'Daily cricket API quota is exhausted — displayed real scores are cached snapshots until the daily reset.'
                : 'External cricket provider is temporarily delayed — displayed real scores are cached snapshots.'}{' '}
              The Always-Live Demo Simulator continues updating every 3 seconds.
            </span>
            <Link to="/matches/demo" className="font-bold text-[#00E5FF] underline">
              Open Live Demo
            </Link>
          </div>
        )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Primary Section: Real Live Cricket */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#F1F5FF]">
                <LiveDot /> Real Live Cricket
              </h2>
              <Link
                to="/matches?source=real"
                className="text-xs font-bold text-[#00E5FF] hover:text-[#B6FF3B] transition"
              >
                View all real matches →
              </Link>
            </div>

            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-52 rounded-2xl" />
                <Skeleton className="h-52 rounded-2xl" />
              </div>
            ) : isError ? (
              <EmptyState
                title="Unable to load matches"
                description="Check that the Krikbuzz Live backend and MongoDB are running."
              />
            ) : realLiveMatches.length === 0 ? (
              <Card className="border-dashed border-[#A8B5D1]/25">
                <p className="text-sm font-bold text-[#F1F5FF]">No live matches currently</p>
                <p className="mt-1 text-xs text-[#A8B5D1]">
                  Real upcoming fixtures and recent completed results appear below. Simulated data
                  is never substituted as a real match.
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {realLiveMatches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    featured
                    isCached={providerStale}
                    isFavourite={m.teams.some((t) => user?.favouriteTeams.includes(t.id))}
                    onToggleFavourite={(tid) => favMut.mutate(tid)}
                  />
                ))}
              </div>
            )}
          </section>

          {upcomingMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#F1F5FF]">Upcoming Real Fixtures</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {upcomingMatches.slice(0, 6).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {completedMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#F1F5FF]">Recent Real Results</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {completedMatches.slice(0, 6).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {/* Clearly Separated Mandatory Demo Match */}
          {demoMatch && (
            <section className="space-y-3 border-t border-[#A8B5D1]/15 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#F1F5FF]">
                  <Radio className="h-4 w-4 text-[#8B5CF6]" /> Always-Live Demo Simulator
                </h2>
                <Badge tone="demo">Simulated • Not a Real Match</Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <MatchCard
                  match={demoMatch}
                  isFavourite={demoMatch.teams.some((t) => user?.favouriteTeams.includes(t.id))}
                  onToggleFavourite={(tid) => favMut.mutate(tid)}
                />
              </div>
            </section>
          )}
        </div>

        {/* Sidebar: Leaderboard + Ask AI */}
        <aside className="space-y-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#F1F5FF]">
                <Trophy className="h-4 w-4 text-[#B6FF3B]" /> Top Predictors
              </h3>
              <Link
                to="/leaderboard"
                className="text-xs font-bold text-[#00E5FF] hover:underline"
              >
                Leaderboard
              </Link>
            </div>
            {globalBoard.length === 0 ? (
              <p className="text-xs text-[#A8B5D1]">
                No scored predictions yet. Jump into the Arena to claim #1!
              </p>
            ) : (
              <ul className="space-y-2">
                {globalBoard.slice(0, 5).map((entry) => (
                  <li
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111936] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                          entry.rank === 1
                            ? 'bg-[#B6FF3B] text-[#0B1026]'
                            : 'bg-[#1F2E52] text-[#F1F5FF]'
                        }`}
                      >
                        {entry.rank}
                      </span>
                      <span className="truncate font-semibold text-[#F1F5FF]">{entry.name}</span>
                    </div>
                    <span className="font-extrabold text-[#B6FF3B] tabular-score">
                      {entry.totalPoints} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card variant="ai">
            <div className="flex items-center gap-2 text-[#C4B5FD] mb-2">
              <Sparkles className="h-4 w-4 text-[#00E5FF]" />
              <h3 className="text-sm font-extrabold text-[#F1F5FF]">Ask the Match AI</h3>
            </div>
            <p className="text-xs text-[#A8B5D1] leading-relaxed">
              Ask about top scorers, bowling economy, last-five-over runs, or current partnerships.
              Every figure is strictly verified against stored match records.
            </p>
            <Link
              to="/ask-match"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] px-4 py-2 text-xs font-extrabold text-[#0B1026] hover:brightness-110 transition"
            >
              Launch AI Assistant <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
};
