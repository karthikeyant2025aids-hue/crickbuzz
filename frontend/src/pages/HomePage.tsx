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
  const demoMatch = matches.find((m) => m.id === 'demo') || null;
  const realMatches = matches.filter((m) => m.sourceType === 'real');
  const realLiveMatches = realMatches.filter((m) => m.status === 'live');
  const upcomingMatches = realMatches.filter((m) => m.status === 'upcoming');
  const completedMatches = realMatches.filter((m) => m.status === 'completed');
  const featured = realLiveMatches[0] || upcomingMatches[0] || completedMatches[0] || demoMatch;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl border border-[#E2E8F0] bg-[#10243A] p-6 sm:p-8 text-white">
        <div className="grid gap-6 lg:grid-cols-3 lg:items-center">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="live">
                <LiveDot /> Real-Time Match Centre
              </Badge>
              <Badge tone="amber">Points-Only Predictions</Badge>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              Every Ball. Every Fan.{' '}
              <span className="text-[#45d3a3]">Every Moment.</span>
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-slate-300">
              Follow real-world cricket snapshots alongside our always-live T20 simulator — complete
              with ball-by-ball replay, grounded AI insights, next-over predictions, and moderated
              fan chat.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/matches/demo"
                className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#09946b]"
              >
                <Radio className="h-4 w-4" /> Open Live Demo Match
              </Link>
              <Link
                to="/arena"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                <Zap className="h-4 w-4 text-[#F5A623]" /> Prediction Arena
              </Link>
            </div>
          </div>

          {featured && (
            <Link
              to={`/matches/${featured.id}`}
              className="block rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur transition hover:bg-white/15"
            >
              <div className="flex items-center justify-between text-xs text-slate-300 mb-3">
                <span className="font-semibold uppercase tracking-wide">
                  {featured.sourceType === 'demo' ? 'Featured Demo Live' : 'Featured Live'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </div>
              <p className="text-xs text-slate-300 truncate">{featured.series}</p>
              <div className="mt-3 space-y-2 tabular-score">
                {featured.teams.map((t) => {
                  const sc = featured.inningsScores.find((s) => s.battingTeamId === t.id);
                  return (
                    <div key={t.id} className="flex items-center justify-between">
                      <span className="text-sm font-bold">{t.shortName}</span>
                      <span className="text-xl font-extrabold">
                        {sc ? `${sc.runs}/${sc.wickets}` : '—'}
                        {sc && (
                          <span className="ml-1.5 text-xs font-medium text-slate-300">
                            ({sc.overs})
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs font-medium text-[#45d3a3]">
                {featured.resultText || featured.statusNote || 'Tap to enter Match Centre'}
              </p>
            </Link>
          )}
        </div>
      </section>

      {/* Provider Status Banner (honest, never pretends missing API key is live real data) */}
      {data?.provider && !data.provider.configured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <span>
            <strong>Real cricket API note:</strong> External provider key is not configured in this
            environment. The always-live T20 demo simulator is running continuously so every feature
            works end-to-end.
          </span>
          <Link to="/matches/demo" className="font-bold text-sky-800 underline">
            Watch Demo
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Real Live Matches (Primary Section) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#10243A]">
                <LiveDot /> Real Live Cricket
              </h2>
              <Link to="/matches?source=real" className="text-xs font-bold text-[#087F5B] hover:underline">
                View all real matches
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
              <Card className="bg-[#F8FAFC] border-dashed border-[#CBD5E1]">
                <p className="text-sm font-bold text-[#10243A]">
                  No real match is currently live on CricketData.org
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Real upcoming fixtures and recent completed results appear below. We never substitute simulated data as a real match.
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {realLiveMatches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    featured
                    isFavourite={m.teams.some((t) => user?.favouriteTeams.includes(t.id))}
                    onToggleFavourite={(tid) => favMut.mutate(tid)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Real Fixtures */}
          {upcomingMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#10243A]">Upcoming Real Fixtures</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {upcomingMatches.slice(0, 6).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {/* Recently Completed Real Matches */}
          {completedMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#10243A]">Recent Real Results</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {completedMatches.slice(0, 6).map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {/* Separate Always-Live Demo Simulator Section */}
          {demoMatch && (
            <section className="space-y-3 border-t border-[#E2E8F0] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#10243A]">
                  <Radio className="h-4 w-4 text-sky-600" /> Always-Live Demo Simulator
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

        {/* Right Sidebar: Leaderboard Preview + Quick AI */}
        <aside className="space-y-4">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#10243A]">
                <Trophy className="h-4 w-4 text-[#F5A623]" /> Top Predictors
              </h3>
              <Link to="/leaderboard" className="text-xs font-semibold text-[#087F5B] hover:underline">
                Leaderboard
              </Link>
            </div>
            {globalBoard.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No scored predictions yet. Jump into the Arena to claim #1!
              </p>
            ) : (
              <ul className="space-y-2">
                {globalBoard.slice(0, 5).map((entry) => (
                  <li
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          entry.rank === 1
                            ? 'bg-[#F5A623] text-[#10243A]'
                            : 'bg-white border border-[#E2E8F0] text-[#10243A]'
                        }`}
                      >
                        {entry.rank}
                      </span>
                      <span className="truncate font-semibold text-[#10243A]">{entry.name}</span>
                    </div>
                    <span className="font-extrabold text-[#087F5B] tabular-score">
                      {entry.totalPoints} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="bg-gradient-to-br from-[#E6F4EF] to-white border-emerald-200">
            <div className="flex items-center gap-2 text-[#087F5B] mb-2">
              <Sparkles className="h-4 w-4" />
              <h3 className="text-sm font-bold">Ask the Match AI</h3>
            </div>
            <p className="text-xs text-[#10243A]/80 leading-relaxed">
              Ask about top scorers, bowling economy, last-five-over runs, or current partnerships.
              Every figure is verified against MongoDB match records.
            </p>
            <Link
              to="/ask-match"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#087F5B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#066347]"
            >
              Open AI Assistant <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
};
