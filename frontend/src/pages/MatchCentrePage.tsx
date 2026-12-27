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
import { MatchVideoPanel } from '../components/video/MatchVideoPanel';

type TabId = 'overview' | 'scorecard' | 'commentary' | 'analytics' | 'predict' | 'chat' | 'ai';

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
  const [flashBanner, setFlashBanner] = useState<{
    kind: 'wicket' | 'six' | 'four';
    text: string;
  } | null>(null);
  const [liveCommentary, setLiveCommentary] = useState<CommentaryEntryDTO[]>([]);
  const [liveChat, setLiveChat] = useState<ChatMessageDTO[]>([]);
  const [recentBalls, setRecentBalls] = useState<BallDTO[]>([]);
  const [scoreKey, setScoreKey] = useState<string>('0-0');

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

  const {
    data: videosData,
    isLoading: loadingVideos,
    isError: errorVideos,
  } = useQuery({
    queryKey: ['videos', matchId],
    queryFn: () => matchService.getVideos(matchId),
    enabled: Boolean(matchPayload?.match && matchPayload.match.sourceType === 'real'),
    staleTime: 60_000,
  });

  useEffect(() => {
    let active = true;
    setLiveCommentary([]);
    setLiveChat([]);
    setRecentBalls([]);

    void matchService
      .getCommentary(matchId, 'all', undefined, 50)
      .then((rows) => {
        if (active) setLiveCommentary(rows);
      })
      .catch(() => undefined);

    void chatService
      .list(matchId, 60)
      .then((rows) => {
        if (active) setLiveChat(rows);
      })
      .catch(() => undefined);

    void matchService
      .getBalls(matchId, 0, 200)
      .then((rows) => {
        if (active) setRecentBalls(rows.slice(-18));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    const disconnect = connectMatchSocket(matchId, {
      onStatusChange: setWsStatus,
      onEvent: (evt: WsServerEvent) => {
        if (evt.type === 'ball') {
          const b = evt.data;
          setScoreKey(`${b.scoreAfter.runs}-${b.scoreAfter.wickets}-${b.seq}`);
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
        } else if (
          evt.type === 'score_snapshot' ||
          evt.type === 'innings_end' ||
          evt.type === 'match_end'
        ) {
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
        <Skeleton className="h-48 rounded-3xl" />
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
      {/* Official Video Player / Broadcaster Link (Real Matches Only) */}
      {match.sourceType === 'real' && (
        <MatchVideoPanel
          data={videosData}
          matchStatus={match.status}
          isLoading={loadingVideos}
          isError={errorVideos}
        />
      )}

      {/* Stadium Broadcast Live Scoreboard Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#00E5FF]/30 bg-gradient-to-br from-[#182440] via-[#111936] to-[#0B1026] p-5 sm:p-6 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85),0_0_32px_-18px_rgba(0,229,255,0.4)]">
        <div className="pointer-events-none absolute -top-20 right-10 h-56 w-56 rounded-full bg-[#8B5CF6]/18 blur-3xl" aria-hidden="true" />

        <div className="relative flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            {match.status === 'live' ? (
              <Badge tone="live">
                <LiveDot /> LIVE
              </Badge>
            ) : (
              <Badge tone="neutral">{match.status}</Badge>
            )}
            <Badge tone={match.sourceType === 'demo' ? 'demo' : 'amber'}>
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
            {match.isDelayed && <Badge tone="live">Data Delayed</Badge>}
            <span className="text-xs font-medium text-[#A8B5D1]">{match.series}</span>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionPill status={wsStatus} />
            <button
              type="button"
              onClick={toggleFav}
              aria-label="Toggle favourite team"
              className={`rounded-xl border p-2 transition ${
                isFav
                  ? 'border-[#FF4D6D]/50 bg-[#FF4D6D]/20 text-[#FF4D6D]'
                  : 'border-white/15 bg-[#111936] text-[#A8B5D1] hover:text-[#F1F5FF]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Confirmed Delivery Flash Banner */}
        {flashBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`relative mt-4 animate-pop-in rounded-xl px-4 py-2.5 text-center text-sm font-extrabold tracking-wide ${
              flashBanner.kind === 'wicket'
                ? 'bg-[#FF4D6D] text-white shadow-[0_0_24px_-4px_rgba(255,77,109,0.7)]'
                : flashBanner.kind === 'six'
                  ? 'bg-[#B6FF3B] text-[#0B1026] shadow-[0_0_24px_-4px_rgba(182,255,59,0.65)]'
                  : 'bg-[#00E5FF] text-[#0B1026] shadow-[0_0_22px_-4px_rgba(0,229,255,0.65)]'
            }`}
          >
            {flashBanner.text}
          </div>
        )}

        <div className="relative mt-5 grid gap-5 md:grid-cols-3 md:items-center">
          <div className="md:col-span-2 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {match.teams.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1026]/60 px-2.5 py-1 text-xs font-bold text-[#F1F5FF]"
                >
                  {t.logoUrl ? (
                    <img
                      src={t.logoUrl}
                      alt={`${t.name} flag`}
                      className="h-5 w-5 rounded-md object-cover bg-[#182440]"
                    />
                  ) : (
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-md text-[9px] font-extrabold text-white"
                      style={{ backgroundColor: t.color || '#00E5FF' }}
                    >
                      {t.shortName.slice(0, 2)}
                    </span>
                  )}
                  {t.shortName}
                </span>
              ))}
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold text-[#F1F5FF]">{match.title}</h1>
            <p className="text-xs text-[#A8B5D1]">
              {match.venue} • {match.format.toUpperCase()} ({match.oversPerInnings} overs)
              {match.lastSyncedAt && (
                <> • Last updated {new Date(match.lastSyncedAt).toLocaleTimeString()}</>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              {match.resultText ? (
                <Badge tone="amber" className="text-xs px-3 py-1">
                  {match.resultText}
                </Badge>
              ) : match.statusNote ? (
                <span className="text-xs font-bold text-[#B6FF3B]">{match.statusNote}</span>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl border border-[#00E5FF]/25 bg-[#0B1026]/70 p-4 text-left md:text-right tabular-score">
            {cur ? (
              <>
                <p className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                  {cur.battingTeamShort} • Innings {cur.innings}
                </p>
                <p
                  key={scoreKey}
                  className="animate-score-tick text-4xl sm:text-5xl font-extrabold text-[#F1F5FF] leading-tight"
                >
                  {cur.runs}/{cur.wickets}
                </p>
                <p className="text-sm font-semibold text-[#A8B5D1]">
                  Overs <strong className="text-[#F1F5FF]">{cur.overs}</strong> • CRR{' '}
                  <strong className="text-[#00E5FF]">{cur.runRate}</strong>
                </p>
                {typeof match.target === 'number' && cur.innings === 2 && (
                  <p className="mt-1 text-xs font-bold text-[#B6FF3B]">
                    Target {match.target} • Need {match.runsRequired ?? 0} off{' '}
                    {match.ballsRemaining ?? 0} (RRR {match.requiredRunRate ?? '—'})
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm font-semibold text-[#A8B5D1]">Score awaiting first update</p>
            )}
          </div>
        </div>

        {/* Recent Deliveries Strip */}
        {recentBalls.length > 0 && (
          <div className="relative mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/10 pt-4 no-scrollbar">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
              Recent
            </span>
            {recentBalls.slice(-12).map((b) => (
              <BallChip key={b.seq} ball={b} />
            ))}
          </div>
        )}
      </section>

      {/* Horizontally Scrollable Broadcast Tabs */}
      <div
        role="tablist"
        aria-label="Match Centre sections"
        className="broadcast-card flex items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5 no-scrollbar"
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
                  ? id === 'ai'
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] text-[#0B1026]'
                    : 'bg-[#00E5FF] text-[#0B1026] shadow-[0_0_16px_-4px_rgba(0,229,255,0.6)]'
                  : 'text-[#A8B5D1] hover:bg-white/5 hover:text-[#F1F5FF]'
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
            <Card>
              <h2 className="text-sm font-bold text-[#F1F5FF] mb-3">At the Crease</h2>
              {scorecard && (scorecard.currentBatters.length > 0 || scorecard.currentBowler) ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                      Batters
                    </p>
                    {scorecard.currentBatters.map((b) => (
                      <div
                        key={b.playerId}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111936] px-3 py-2.5 text-sm"
                      >
                        <span className="font-semibold text-[#F1F5FF]">
                          {b.name}
                          {b.isOnStrike && <span className="ml-1 text-[#B6FF3B]">*</span>}
                        </span>
                        <span className="font-extrabold text-[#B6FF3B] tabular-score">
                          {b.runs}{' '}
                          <span className="text-xs font-normal text-[#A8B5D1]">
                            ({b.ballsFaced}) • SR {b.strikeRate.toFixed(0)}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                  {scorecard.currentBowler && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                        Current Bowler
                      </p>
                      <div className="rounded-xl border border-white/10 bg-[#111936] px-3 py-2.5">
                        <p className="text-sm font-bold text-[#F1F5FF]">
                          {scorecard.currentBowler.name}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#A8B5D1] tabular-score">
                          {scorecard.currentBowler.overs} ov •{' '}
                          {scorecard.currentBowler.runsConceded} runs •{' '}
                          <strong className="text-[#FF4D6D]">
                            {scorecard.currentBowler.wickets} wkts
                          </strong>{' '}
                          • Econ{' '}
                          <strong className="text-[#00E5FF]">
                            {scorecard.currentBowler.economy}
                          </strong>
                        </p>
                      </div>
                      {scorecard.currentPartnership && (
                        <p className="text-xs text-[#A8B5D1] tabular-score">
                          Partnership:{' '}
                          <strong className="text-[#B6FF3B]">
                            {scorecard.currentPartnership.runs} runs
                          </strong>{' '}
                          ({scorecard.currentPartnership.balls} balls)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#A8B5D1]">
                  Live crease details populate once ball-by-ball updates arrive. For real matches,
                  open the <strong className="text-[#00E5FF]">Scorecard</strong> tab for full
                  batting and bowling tables.
                </p>
              )}
            </Card>

            {insights.length > 0 && (
              <Card variant="ai">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-4 w-4 text-[#00E5FF]" />
                  <h2 className="text-sm font-bold text-[#F1F5FF]">Match Insights</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {insights.slice(0, 4).map((ins) => (
                    <div
                      key={ins.id}
                      className="rounded-xl border border-white/10 bg-[#0B1026]/65 p-3"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-[#F1F5FF]">{ins.title}</span>
                        <Badge
                          tone={ins.generationType === 'ai' ? 'violet' : 'neutral'}
                          className="text-[9px] py-0"
                        >
                          {ins.generationType === 'ai' ? 'AI' : 'Fact'}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[#A8B5D1]">{ins.content}</p>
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
            <Card variant="ai">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#F1F5FF]">
                <Zap className="h-4 w-4 text-[#B6FF3B]" /> Predict the Next Over
              </h3>
              <p className="mt-1 text-xs text-[#A8B5D1]">
                Score +10 points for an exact bucket call. Free to play!
              </p>
              <button
                type="button"
                onClick={() => setTab('predict')}
                className="btn-primary-cyan mt-3 w-full rounded-xl py-2.5 text-xs"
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
