import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Ban,
  Check,
  Database,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../services/api';
import { adminService } from '../services/feature.services';
import { matchService } from '../services/match.service';
import { Badge, Card, EmptyState, Skeleton } from '../components/common/UI';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const { data: overview, isLoading } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: adminService.getOverview,
    enabled: user?.role === 'admin',
    refetchInterval: 10_000,
  });

  const { data: modChat = [] } = useQuery({
    queryKey: ['admin', 'chat'],
    queryFn: adminService.listChat,
    enabled: user?.role === 'admin',
    refetchInterval: 12_000,
  });

  const simMut = useMutation({
    mutationFn: (action: 'start' | 'pause' | 'resume') => matchService.simulate('demo', action),
    onSuccess: (_d, action) => {
      toast.push(`Demo simulator ${action} succeeded`, 'success');
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.push(extractApiError(err, 'Simulator control failed'), 'error'),
  });

  const syncMut = useMutation({
    mutationFn: adminService.syncProvider,
    onSuccess: (res) => {
      toast.push(
        res.ok ? `Synced ${res.syncedMatches} real match(es)` : res.reason || 'Sync skipped',
        res.ok ? 'success' : 'info'
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.push(extractApiError(err, 'Sync failed'), 'error'),
  });

  const chatModMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'remove' }) =>
      adminService.moderateChat(id, action),
    onSuccess: () => {
      toast.push('Moderation action applied', 'success');
      void qc.invalidateQueries({ queryKey: ['admin', 'chat'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.push(extractApiError(err, 'Failed'), 'error'),
  });

  const muteMut = useMutation({
    mutationFn: ({ userId, muted }: { userId: string; muted: boolean }) =>
      adminService.muteUser(userId, muted, 60, 'Moderation violation'),
    onSuccess: () => {
      toast.push('User mute status updated', 'success');
      void qc.invalidateQueries({ queryKey: ['admin', 'chat'] });
    },
  });

  const toggleMatchMut = useMutation({
    mutationFn: (matchId: string) => adminService.toggleMatch(matchId),
    onSuccess: () => {
      toast.push('Match visibility updated', 'success');
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err) => toast.push(extractApiError(err, 'Failed to toggle match'), 'error'),
  });

  if (!user || user.role !== 'admin') {
    return (
      <EmptyState
        icon={<Shield className="h-5 w-5" />}
        title="Admin access required"
        description="This dashboard is restricted to authorized Krikbuzz Live administrators."
      />
    );
  }

  if (isLoading || !overview) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  const { stats, simulator, provider, aiUsage, matches = [], recentAudit = [] } = overview;

  return (
    <div className="space-y-6">
      <div className="broadcast-ai-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#F1F5FF]">
              <Shield className="h-6 w-6 text-[#C4B5FD]" /> Admin Dashboard
            </h1>
            <Badge tone="violet">Control Room</Badge>
          </div>
          <p className="mt-1 text-sm text-[#A8B5D1]">
            System telemetry, demo simulator controls, cricket provider quota, AI usage, and chat moderation.
          </p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-[#00E5FF]' },
          { label: 'Active Matches', value: stats.activeMatches, icon: Activity, color: 'text-[#B6FF3B]' },
          { label: 'WS Clients', value: stats.connectedWsClients, icon: Activity, color: 'text-[#C4B5FD]' },
          {
            label: 'MongoDB Ready',
            value: stats.databaseReady ? 'Yes' : 'No',
            icon: Database,
            color: stats.databaseReady ? 'text-[#B6FF3B]' : 'text-[#FF4D6D]',
          },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                  {k.label}
                </p>
                <Icon className={`h-4 w-4 ${k.color}`} />
              </div>
              <p className={`mt-1.5 text-2xl font-extrabold tabular-score ${k.color}`}>{k.value}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Demo Simulator Control */}
        <Card className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F1F5FF]">Demo Simulator</h2>
            <Badge tone={simulator.running ? 'live' : 'neutral'}>
              {simulator.running ? 'Running' : 'Paused'}
            </Badge>
          </div>
          <p className="text-xs text-[#A8B5D1] tabular-score">
            Cycle <strong className="text-[#F1F5FF]">{simulator.cycle}</strong> • Phase{' '}
            <strong className="text-[#F1F5FF]">{simulator.phase}</strong> • Last seq{' '}
            <strong className="text-[#00E5FF]">{simulator.lastSeq}</strong> • Interval{' '}
            <strong className="text-[#F1F5FF]">{simulator.intervalMs} ms</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => simMut.mutate('start')}
              className="btn-primary-cyan inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" /> Start
            </button>
            <button
              type="button"
              onClick={() => simMut.mutate('pause')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8B5D1]/25 bg-[#111936] px-3.5 py-2 text-xs font-bold text-[#F1F5FF] transition hover:border-[#FF4D6D]/50 hover:text-[#FF4D6D]"
            >
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
            <button
              type="button"
              onClick={() => simMut.mutate('resume')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A8B5D1]/25 bg-[#111936] px-3.5 py-2 text-xs font-bold text-[#F1F5FF] transition hover:border-[#B6FF3B]/50 hover:text-[#B6FF3B]"
            >
              <Play className="h-3.5 w-3.5" /> Resume
            </button>
          </div>
        </Card>

        {/* Real Cricket Provider & AI Usage */}
        <Card className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F1F5FF]">External Cricket API</h2>
            <Badge tone={provider.configured ? 'brand' : 'amber'}>{provider.status}</Badge>
          </div>
          <p className="text-xs text-[#A8B5D1]">{provider.note}</p>
          <p className="text-xs font-semibold text-[#F1F5FF] tabular-score">
            Requests today:{' '}
            <span className="text-[#00E5FF]">
              {provider.requestsUsedToday} / {provider.requestBudget}
            </span>
            {provider.lastSuccessfulSync &&
              ` • Last sync: ${new Date(provider.lastSuccessfulSync).toLocaleTimeString()}`}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={!provider.configured || syncMut.isPending}
              onClick={() => syncMut.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-bold text-[#00E5FF] transition hover:bg-[#00E5FF]/25 disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncMut.isPending ? 'animate-spin' : ''}`} />
              Manual Sync
            </button>
            <div className="inline-flex items-center gap-1.5 text-xs text-[#A8B5D1] tabular-score">
              <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
              AI today: <strong className="text-[#F1F5FF]">{aiUsage.requestsUsedToday}</strong>/
              {aiUsage.dailyBudget} ({aiUsage.totalTokensToday} tok)
              {aiUsage.commentaryQueue && (
                <>
                  {' '}
                  • Q: {aiUsage.commentaryQueue.queued} ({aiUsage.commentaryQueue.cachedScriptBalls}{' '}
                  cached)
                </>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Chat Moderation Queue */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#F1F5FF]">
          Chat Moderation{' '}
          <span className="text-xs font-semibold text-[#A8B5D1]">
            ({stats.heldChatCount} held)
          </span>
        </h2>
        {modChat.length === 0 ? (
          <p className="text-xs text-[#A8B5D1]">No chat messages yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#A8B5D1]/15 text-[11px] uppercase tracking-wider text-[#A8B5D1]">
                  <th className="py-2.5 pr-3">User</th>
                  <th className="px-2 py-2.5">Message</th>
                  <th className="px-2 py-2.5">Status</th>
                  <th className="py-2.5 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A8B5D1]/10">
                {modChat.slice(0, 20).map((m) => (
                  <tr key={m.id} className="hover:bg-[#1F2E52]/35">
                    <td className="py-2.5 pr-3 font-semibold text-[#F1F5FF]">{m.userName}</td>
                    <td className="max-w-xs truncate px-2 py-2.5 text-[#A8B5D1]">{m.text}</td>
                    <td className="px-2 py-2.5">
                      <Badge
                        tone={
                          m.moderationStatus === 'approved'
                            ? 'amber'
                            : m.moderationStatus === 'held'
                              ? 'brand'
                              : 'live'
                        }
                      >
                        {m.moderationStatus}
                      </Badge>
                    </td>
                    <td className="space-x-1.5 whitespace-nowrap py-2.5 pl-2 text-right">
                      {m.moderationStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => chatModMut.mutate({ id: m.id, action: 'approve' })}
                          aria-label="Approve message"
                          className="rounded-lg border border-[#B6FF3B]/35 bg-[#B6FF3B]/12 p-1.5 text-[#B6FF3B] hover:bg-[#B6FF3B]/20"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => chatModMut.mutate({ id: m.id, action: 'remove' })}
                        aria-label="Remove message"
                        className="rounded-lg border border-[#FF4D6D]/35 bg-[#FF4D6D]/12 p-1.5 text-[#FF4D6D] hover:bg-[#FF4D6D]/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => muteMut.mutate({ userId: m.userId, muted: true })}
                        aria-label="Mute user 60m"
                        title="Mute user for 60 minutes"
                        className="rounded-lg border border-[#A8B5D1]/20 bg-[#111936] p-1.5 text-[#A8B5D1] hover:border-[#FF4D6D]/40 hover:text-[#F1F5FF]"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Match Visibility Controls */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#F1F5FF]">
          Match Visibility{' '}
          <span className="text-xs font-semibold text-[#A8B5D1]">({matches.length})</span>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#A8B5D1]/15 text-[11px] uppercase tracking-wider text-[#A8B5D1]">
                <th className="py-2.5 pr-3">Match</th>
                <th className="px-2 py-2.5">Source</th>
                <th className="px-2 py-2.5">Status</th>
                <th className="py-2.5 pl-2 text-right">Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A8B5D1]/10">
              {matches.slice(0, 15).map((m: { id: string; title: string; sourceType: string; status: string; isEnabled?: boolean }) => (
                <tr key={m.id} className="hover:bg-[#1F2E52]/35">
                  <td className="max-w-xs truncate py-2.5 pr-3 font-semibold text-[#F1F5FF]">
                    {m.title}
                  </td>
                  <td className="px-2 py-2.5">
                    <Badge tone={m.sourceType === 'demo' ? 'demo' : 'brand'}>{m.sourceType}</Badge>
                  </td>
                  <td className="px-2 py-2.5 capitalize text-[#A8B5D1]">{m.status}</td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => toggleMatchMut.mutate(m.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        m.isEnabled !== false
                          ? 'border-[#B6FF3B]/35 bg-[#B6FF3B]/12 text-[#B6FF3B]'
                          : 'border-[#A8B5D1]/25 bg-[#111936] text-[#A8B5D1]'
                      }`}
                    >
                      {m.isEnabled !== false ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Admin Action Audit Log */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#F1F5FF]">Admin Action History</h2>
        {recentAudit.length === 0 ? (
          <p className="text-xs text-[#A8B5D1]">No admin actions logged yet.</p>
        ) : (
          <ul className="divide-y divide-[#A8B5D1]/10 text-xs">
            {recentAudit.slice(0, 15).map((a: { _id?: string; action: string; adminEmail: string; targetType: string; targetId?: string; createdAt: string }, idx: number) => (
              <li key={a._id || idx} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[#A8B5D1]">
                <span>
                  <strong className="text-[#00E5FF]">{a.action}</strong> on{' '}
                  <span className="text-[#A8B5D1]">
                    {a.targetType} {a.targetId ? `(${a.targetId})` : ''}
                  </span>{' '}
                  by <strong className="text-[#F1F5FF]">{a.adminEmail}</strong>
                </span>
                <span className="text-[11px] text-[#A8B5D1]/70">
                  {new Date(a.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};
