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
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
          <Shield className="h-6 w-6 text-[#087F5B]" /> Admin Dashboard
        </h1>
        <p className="text-sm text-[#64748B]">
          System telemetry, demo simulator controls, cricket provider quota, AI usage, and chat moderation.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Users', value: stats.totalUsers, icon: Users },
          { label: 'Active Matches', value: stats.activeMatches, icon: Activity },
          { label: 'WS Clients', value: stats.connectedWsClients, icon: Activity },
          { label: 'MongoDB Ready', value: stats.databaseReady ? 'Yes' : 'No', icon: Database },
        ].map((k) => (
          <Card key={k.label}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              {k.label}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#10243A] tabular-score">{k.value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Demo Simulator Control */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#10243A]">Demo Simulator</h2>
            <Badge tone={simulator.running ? 'live' : 'neutral'}>
              {simulator.running ? 'Running' : 'Paused'}
            </Badge>
          </div>
          <p className="text-xs text-[#64748B] tabular-score">
            Cycle <strong>{simulator.cycle}</strong> • Phase <strong>{simulator.phase}</strong> •
            Last seq <strong>{simulator.lastSeq}</strong> • Interval{' '}
            <strong>{simulator.intervalMs} ms</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => simMut.mutate('start')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F5B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#066347]"
            >
              <Play className="h-3.5 w-3.5" /> Start
            </button>
            <button
              type="button"
              onClick={() => simMut.mutate('pause')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-xs font-bold text-[#10243A] hover:bg-slate-50"
            >
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
            <button
              type="button"
              onClick={() => simMut.mutate('resume')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-xs font-bold text-[#10243A] hover:bg-slate-50"
            >
              <Play className="h-3.5 w-3.5" /> Resume
            </button>
          </div>
        </Card>

        {/* Real Cricket Provider & AI Usage */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#10243A]">External Cricket API</h2>
            <Badge tone={provider.configured ? 'brand' : 'amber'}>{provider.status}</Badge>
          </div>
          <p className="text-xs text-[#64748B]">{provider.note}</p>
          <p className="text-xs font-semibold text-[#10243A] tabular-score">
            Requests today: {provider.requestsUsedToday} / {provider.requestBudget}
            {provider.lastSuccessfulSync &&
              ` • Last sync: ${new Date(provider.lastSuccessfulSync).toLocaleTimeString()}`}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={!provider.configured || syncMut.isPending}
              onClick={() => syncMut.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10243A] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncMut.isPending ? 'animate-spin' : ''}`} />
              Manual Sync
            </button>
            <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B] tabular-score">
              <Sparkles className="h-3.5 w-3.5 text-[#087F5B]" />
              AI today: <strong>{aiUsage.requestsUsedToday}</strong>/{aiUsage.dailyBudget} (
              {aiUsage.totalTokensToday} tok)
              {aiUsage.commentaryQueue && (
                <> • Q: {aiUsage.commentaryQueue.queued} ({aiUsage.commentaryQueue.cachedScriptBalls} cached)</>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Chat Moderation Queue */}
      <Card>
        <h2 className="text-base font-bold text-[#10243A] mb-3">
          Chat Moderation ({stats.heldChatCount} held)
        </h2>
        {modChat.length === 0 ? (
          <p className="text-xs text-[#64748B]">No chat messages yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                  <th className="py-2 pr-3">User</th>
                  <th className="px-2 py-2">Message</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {modChat.slice(0, 20).map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#10243A]">{m.userName}</td>
                    <td className="px-2 py-2.5 max-w-xs truncate text-[#10243A]">{m.text}</td>
                    <td className="px-2 py-2.5">
                      <Badge
                        tone={
                          m.moderationStatus === 'approved'
                            ? 'brand'
                            : m.moderationStatus === 'held'
                              ? 'amber'
                              : 'live'
                        }
                      >
                        {m.moderationStatus}
                      </Badge>
                    </td>
                    <td className="py-2.5 pl-2 text-right whitespace-nowrap space-x-1.5">
                      {m.moderationStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => chatModMut.mutate({ id: m.id, action: 'approve' })}
                          aria-label="Approve message"
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-[#087F5B]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => chatModMut.mutate({ id: m.id, action: 'remove' })}
                        aria-label="Remove message"
                        className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#E53935]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => muteMut.mutate({ userId: m.userId, muted: true })}
                        aria-label="Mute user 60m"
                        title="Mute user for 60 minutes"
                        className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:text-[#10243A]"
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
        <h2 className="text-base font-bold text-[#10243A] mb-3">
          Match Visibility ({matches.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                <th className="py-2 pr-3">Match</th>
                <th className="px-2 py-2">Source</th>
                <th className="px-2 py-2">Status</th>
                <th className="py-2 pl-2 text-right">Visibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {matches.slice(0, 15).map((m: { id: string; title: string; sourceType: string; status: string; isEnabled?: boolean }) => (
                <tr key={m.id}>
                  <td className="py-2 pr-3 font-semibold text-[#10243A] max-w-xs truncate">
                    {m.title}
                  </td>
                  <td className="px-2 py-2">
                    <Badge tone={m.sourceType === 'demo' ? 'demo' : 'brand'}>{m.sourceType}</Badge>
                  </td>
                  <td className="px-2 py-2 text-[#64748B] capitalize">{m.status}</td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => toggleMatchMut.mutate(m.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        m.isEnabled !== false
                          ? 'border-emerald-200 bg-emerald-50 text-[#087F5B]'
                          : 'border-slate-300 bg-slate-100 text-[#64748B]'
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
        <h2 className="text-base font-bold text-[#10243A] mb-3">Admin Action History</h2>
        {recentAudit.length === 0 ? (
          <p className="text-xs text-[#64748B]">No admin actions logged yet.</p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0] text-xs">
            {recentAudit.slice(0, 15).map((a: { _id?: string; action: string; adminEmail: string; targetType: string; targetId?: string; createdAt: string }, idx: number) => (
              <li key={a._id || idx} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong className="text-[#10243A]">{a.action}</strong> on{' '}
                  <span className="text-[#64748B]">
                    {a.targetType} {a.targetId ? `(${a.targetId})` : ''}
                  </span>{' '}
                  by <strong>{a.adminEmail}</strong>
                </span>
                <span className="text-[11px] text-[#64748B]">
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
