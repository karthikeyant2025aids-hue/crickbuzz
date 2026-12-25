import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Heart,
  MessageCircle,
  MessageSquareText,
  Radio,
  Sparkles,
  Table2,
  Zap,
} from 'lucide-react';
import type {
  BallDTO,
  ChatMessageDTO,
  CommentaryEntryDTO,
  WsServerEvent,
} from '@krikbuzz/shared';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { matchService } from '../services/match.service';
import { chatService, profileService } from '../services/feature.services';
import { connectMatchSocket, type WsConnectionStatus } from '../services/websocket.service';
import {
  Badge,
  BallChip,
  Card,
  ConnectionPill,
  EmptyState,
  LiveDot,
  Skeleton,
} from '../components/common/UI';
import { CommentaryPanel } from '../components/commentary/CommentaryPanel';
import { ScorecardPanel } from '../components/scoreboard/ScorecardPanel';
import { PredictionPanel } from '../components/prediction/PredictionPanel';
import { FanChatPanel } from '../components/chat/FanChatPanel';
import { AskMatchPanel } from '../components/ai/AskMatchPanel';
import { AnalyticsPanel } from '../components/analytics/AnalyticsPanel';

type TabId = 'overview' | 'commentary' | 'scorecard' | 'predict' | 'chat' | 'analytics' | 'ai';

const TABS: { id: TabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Live', icon: Activity },
  { id: 'scorecard', label: 'Scorecard', icon: Table2 },
  { id: 'commentary', label: 'Commentary', icon: MessageSquareText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'predict', label: 'Predictions', icon: Zap },
  { id: 'chat', label: 'Fan Chat', icon: MessageCircle },
  { id: 'ai', label: 'Ask AI', icon: Sparkles },
];

export const MatchCentrePage: React.FC = () => {
  const { id: matchId = 'demo' } = useParams();
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const [tab, setTab] = useState<TabId>('overview');
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('reconnecting');
  const [viewers, setViewers] = useState<number>(0);
  const [flashBanner, setFlashBanner] = useState<{ kind: 'wicket' | 'six' | 'four'; text: string } | null>(null);
  const [liveCommentary, setLiveCommentary] = useState<CommentaryEntryDTO[]>([]);
  const [liveChat, setLiveChat] = useState<ChatMessageDTO[]>([]);
  const [recentBalls, setRecentBalls] = useState<BallDTO[]>([]);

  const { data: matchPayload, isLoading: loadingMatch } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => matchService.getById(matchId),
    refetchInterval: 15_000,
  });

  const { data: scorecardPayload, isLoading: loadingScorecard } = useQuery({
    queryKey: ['scorecard', matchId],
    queryFn: () => matchService.getScorecard(matchId),
  });

  const { data: analyticsData, isLoading: loadingAnalytics } = useQuery({
    queryKey: ['analytics', matchId],
    queryFn: () => matchService.getAnalytics(matchId),
    enabled: tab === 'analytics' || tab === 'overview',
  });

  const { data: insights = [] } = useQuery({
    queryKey: ['insights', matchId],
    queryFn: () => matchService.getInsights(matchId),
    refetchInterval: 20_000,
  });

  // Initial load for commentary, chat, recent balls
  useEffect(() => {
    let active = true;
    setLiveCommentary([]);
    setLiveChat([]);
    setRecentBalls([]);

    void matchService.getCommentary(matchId, 'all', undefined, 50).then((rows) => {
      if (active) setLiveCommentary(rows);
    }).catch(() => undefined);

    void chatService.list(matchId, 60).then((rows) => {
      if (active) setLiveChat(rows);
    }).catch(() => undefined);

    void matchService.getBalls(matchId, 0, 200).then((rows) => {
      if (active) setRecentBalls(rows.slice(-18));
    }).catch(() => undefined);

    return () => {
      active = false;
    };
  }, [matchId]);

  // Real-time WebSocket subscription with replay & dedup
  useEffect(() => {
    const disconnect = connectMatchSocket(matchId, {
      onStatusChange: setWsStatus,
      onEvent: (evt: WsServerEvent) => {
        if (evt.type === 'ball') {
          const b = evt.data;
          setRecentBalls((prev) => {
            if (prev.some((x) => x.seq === b.seq)) return prev;
            return [...prev, b].slice(-18);
          });

          if (b.isWicket) {
            setFlashBanner({
              kind: 'wicket',
              text: `WICKET! ${b.dismissedPlayerName || b.batterName} out (${b.scoreAfter.runs}/${b.scoreAfter.wickets})`,
            });
            window.setTimeout(() => setFlashBanner(null), 3500);
          } else if (b.batterRuns === 6) {
            setFlashBanner({ kind: 'six', text: `SIX! ${b.batterName} clears the rope!` });
            window.setTimeout(() => setFlashBanner(null), 2600);
          } else if (b.batterRuns === 4) {
            setFlashBanner({ kind: 'four', text: `FOUR! ${b.batterName} finds the boundary!` });
            window.setTimeout(() => setFlashBanner(null), 2200);
          }

          void qc.invalidateQueries({ queryKey: ['match', matchId] });
          void qc.invalidateQueries({ queryKey: ['scorecard', matchId] });
          void qc.invalidateQueries({ queryKey: ['analytics', matchId] });
        } else if (evt.type === 'commentary') {
          const c = evt.data;
          setLiveCommentary((prev) => {
            const idx = prev.findIndex((x) => x.ballSeq === c.ballSeq);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = c;
              return copy;
            }
            return [c, ...prev].slice(0, 120);
          });
        } else if (evt.type === 'chat') {
          const m = evt.data;
          setLiveChat((prev) => {
            if (prev.some((x) => x.id === m.id)) return prev;
            return [...prev, m].slice(-100);
          });
        } else if (evt.type === 'chat_removed') {
          setLiveChat((prev) => prev.filter((x) => x.id !== evt.data.messageId));
        } else if (evt.type === 'reaction') {
          setLiveChat((prev) =>
            prev.map((m) =>
              m.id === evt.data.targetEventId ? { ...m, reactions: evt.data.counts } : m
            )
          );
        } else if (evt.type === 'prediction_result' || evt.type === 'leaderboard') {
          void qc.invalidateQueries({ queryKey: ['predictions', 'me', matchId] });
          void qc.invalidateQueries({ queryKey: ['leaderboard', matchId] });
        } else if (evt.type === 'match_status') {
          if (typeof evt.data.viewers === 'number') setViewers(evt.data.viewers);
          void qc.invalidateQueries({ queryKey: ['match', matchId] });
        } else if (evt.type === 'score_snapshot' || evt.type === 'innings_end' || evt.type === 'match_end') {
          void qc.invalidateQueries({ queryKey: ['match', matchId] });
          void qc.invalidateQueries({ queryKey: ['scorecard', matchId] });
        }
      },
    });
    return disconnect;
  }, [matchId, qc]);

  const match = matchPayload?.match;
  const scorecard = scorecardPayload?.scorecard || null;
  const cur = match?.currentScore;

  const isFav = Boolean(
    match && user && match.teams.some((t) => user.favouriteTeams.includes(t.id))
  );

  const toggleFav = async () => {
    if (!user || !match) {
      toast.push('Log in to save favourite teams', 'info');
      return;
    }
    const tid = match.teams[0].id;
    try {
      if (isFav) await profileService.removeFavourite(tid);
      else await profileService.addFavourite(tid);
      await refreshUser();
      toast.push(isFav ? 'Removed from favourites' : 'Added to favourites', 'success');
    } catch {
      toast.push('Failed to update favourites', 'error');
    }
  };

  if (loadingMatch) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 rounded-3xl" />
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (!match) {
    return (
      <EmptyState
        title="Match not found"
        description={`No match with ID "${matchId}" exists in Krikbuzz Live.`}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Scoreboard Header (high-contrast dark sports dashboard card) */}
      <section className="rounded-3xl border border-[#1E3A5F] bg-[#10243A] p-5 sm:p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            {match.status === 'live' ? (
              <Badge tone="live">
                <LiveDot /> LIVE
              </Badge>
            ) : (
              <Badge tone="neutral">{match.status}</Badge>
            )}
            <Badge tone={match.sourceType === 'demo' ? 'demo' : 'brand'}>
              {match.sourceType === 'demo' ? (
                <>
                  <Radio className="h-3 w-3" /> Demo Sim (Cycle {match.currentCycle})
                </>
              ) : match.dataGranularity === 'snapshot_only' ? (
                'Real Match (Snapshot)'
              ) : (
                'Real Match'
              )}
            </Badge>
            {match.isDelayed && <Badge tone="amber">Data Delayed</Badge>}
            <span className="text-xs font-medium text-slate-300">{match.series}</span>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionPill status={wsStatus} />
            <button
              type="button"
              onClick={toggleFav}
              aria-label="Toggle favourite team"
              className={`rounded-xl border p-2 transition ${
                isFav
                  ? 'border-red-400/50 bg-red-500/20 text-red-300'
                  : 'border-white/15 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Event Flash Banner */}
        {flashBanner && (
          <div
            role="status"
            className={`mt-4 animate-pop-in rounded-xl px-4 py-2.5 text-center text-sm font-extrabold tracking-wide ${
              flashBanner.kind === 'wicket'
                ? 'bg-[#E53935] text-white'
                : flashBanner.kind === 'six'
                  ? 'bg-[#087F5B] text-white'
                  : 'bg-[#F5A623] text-[#10243A]'
            }`}
          >
            {flashBanner.text}
          </div>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-3 md:items-center">
          <div className="md:col-span-2 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {match.teams.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1 text-xs font-bold text-white"
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[9px] font-extrabold text-white"
                    style={{ backgroundColor: t.color || '#087F5B' }}
                  >
                    {t.shortName.slice(0, 2)}
                  </span>
                  {t.shortName}
                </span>
              ))}
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold text-white">{match.title}</h1>
            <p className="text-xs text-slate-300">
              {match.venue} • {match.format.toUpperCase()} ({match.oversPerInnings} overs)
              {match.lastSyncedAt && (
                <> • Last updated {new Date(match.lastSyncedAt).toLocaleTimeString()}</>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              {match.resultText ? (
                <Badge tone="brand" className="text-xs px-3 py-1">
                  {match.resultText}
                </Badge>
              ) : match.statusNote ? (
                <span className="text-xs font-semibold text-[#45d3a3]">{match.statusNote}</span>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/10 p-4 text-left md:text-right tabular-score">
            {cur ? (
              <>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {cur.battingTeamShort} • Innings {cur.innings}
                </p>
                <p className="text-4xl font-extrabold text-white leading-tight">
                  {cur.runs}/{cur.wickets}
                </p>
                <p className="text-sm font-semibold text-slate-300">
                  Overs {cur.overs} • CRR <strong className="text-white">{cur.runRate}</strong>
                </p>
                {typeof match.target === 'number' && cur.innings === 2 && (
                  <p className="mt-1 text-xs font-bold text-[#45d3a3]">
                    Target {match.target} • Need {match.runsRequired ?? 0} off{' '}
                    {match.ballsRemaining ?? 0} (RRR {match.requiredRunRate ?? '—'})
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm font-semibold text-slate-300">Score awaiting first update</p>
            )}
          </div>
        </div>

        {/* Recent Deliveries Strip */}
        {recentBalls.length > 0 && (
          <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/10 pt-4 no-scrollbar">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Recent
            </span>
            {recentBalls.slice(-12).map((b) => (
              <BallChip key={b.seq} ball={b} />
            ))}
          </div>
        )}
      </section>

      {/* Horizontally Scrollable Match Tabs */}
      <div
        role="tablist"
        aria-label="Match Centre sections"
        className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white p-1.5 no-scrollbar"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                active
                  ? 'bg-[#087F5B] text-white'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#10243A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-5">
            {/* Crease & Bowler Summary */}
            <Card>
              <h2 className="text-sm font-bold text-[#10243A] mb-3">At the Crease</h2>
              {scorecard && (scorecard.currentBatters.length > 0 || scorecard.currentBowler) ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Batters
                    </p>
                    {scorecard.currentBatters.map((b) => (
                      <div
                        key={b.playerId}
                        className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-3 py-2 text-sm"
                      >
                        <span className="font-semibold text-[#10243A]">
                          {b.name}
                          {b.isOnStrike && <span className="ml-1 text-[#087F5B]">*</span>}
                        </span>
                        <span className="font-extrabold tabular-score">
                          {b.runs}{' '}
                          <span className="text-xs font-normal text-[#64748B]">
                            ({b.ballsFaced}) • SR {b.strikeRate.toFixed(0)}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                  {scorecard.currentBowler && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Current Bowler
                      </p>
                      <div className="rounded-xl bg-[#F5F7FA] px-3 py-2.5">
                        <p className="text-sm font-bold text-[#10243A]">
                          {scorecard.currentBowler.name}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#64748B] tabular-score">
                          {scorecard.currentBowler.overs} ov • {scorecard.currentBowler.runsConceded}{' '}
                          runs •{' '}
                          <strong className="text-[#087F5B]">
                            {scorecard.currentBowler.wickets} wkts
                          </strong>{' '}
                          • Econ {scorecard.currentBowler.economy}
                        </p>
                      </div>
                      {scorecard.currentPartnership && (
                        <p className="text-xs text-[#64748B] tabular-score">
                          Partnership:{' '}
                          <strong className="text-[#10243A]">
                            {scorecard.currentPartnership.runs} runs
                          </strong>{' '}
                          ({scorecard.currentPartnership.balls} balls)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  Live crease details will populate once ball-by-ball updates arrive.
                </p>
              )}
            </Card>

            {/* AI / Deterministic Match Insights */}
            {insights.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-4 w-4 text-[#087F5B]" />
                  <h2 className="text-sm font-bold text-[#10243A]">Match Insights</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {insights.slice(0, 4).map((ins) => (
                    <div key={ins.id} className="rounded-xl bg-[#F5F7FA] p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-[#10243A]">{ins.title}</span>
                        <Badge tone={ins.generationType === 'ai' ? 'brand' : 'neutral'} className="text-[9px] py-0">
                          {ins.generationType === 'ai' ? 'AI' : 'Fact'}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[#64748B]">{ins.content}</p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <CommentaryPanel entries={liveCommentary.slice(0, 10)} />
          </div>

          <div className="space-y-5">
            <FanChatPanel
              matchId={match.id}
              messages={liveChat}
              viewers={viewers || matchPayload?.viewers}
              compact
            />
            <Card className="bg-[#E6F4EF]/60 border-emerald-200">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#10243A]">
                <Zap className="h-4 w-4 text-[#F5A623]" /> Predict the Next Over
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Score +10 points for an exact bucket call. Free to play!
              </p>
              <button
                type="button"
                onClick={() => setTab('predict')}
                className="mt-3 w-full rounded-xl bg-[#087F5B] py-2 text-xs font-bold text-white hover:bg-[#066347]"
              >
                Open Prediction Arena
              </button>
            </Card>
          </div>
        </div>
      )}

      {tab === 'commentary' && <CommentaryPanel entries={liveCommentary} />}
      {tab === 'scorecard' && (
        <ScorecardPanel
          scorecard={scorecard}
          fromOfflineCache={scorecardPayload?.fromOfflineCache}
          loading={loadingScorecard}
        />
      )}
      {tab === 'predict' && <PredictionPanel match={match} />}
      {tab === 'chat' && (
        <FanChatPanel
          matchId={match.id}
          messages={liveChat}
          viewers={viewers || matchPayload?.viewers}
        />
      )}
      {tab === 'analytics' && (
        <AnalyticsPanel analytics={analyticsData || null} loading={loadingAnalytics} />
      )}
      {tab === 'ai' && <AskMatchPanel matchId={match.id} />}
    </div>
  );
};
