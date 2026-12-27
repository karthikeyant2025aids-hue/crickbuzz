import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationService } from '../services/feature.services';
import { Badge, Card, EmptyState, Skeleton } from '../components/common/UI';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationService.list,
    enabled: Boolean(user),
  });

  const readMut = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const readAllMut = useMutation({
    mutationFn: notificationService.markAllRead,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!user) {
    return (
      <EmptyState
        icon={<Bell className="h-5 w-5" />}
        title="Sign in for notifications"
        description="Get notified about prediction scores, achievements, and match updates."
        action={
          <Link to="/login" className="btn-primary-cyan rounded-xl px-5 py-2.5 text-sm">
            Log in
          </Link>
        }
      />
    );
  }

  const notifications = data?.notifications || [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="broadcast-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#F1F5FF]">
            <Bell className="h-6 w-6 text-[#00E5FF]" /> Notifications
          </h1>
          <p className="mt-1 text-sm text-[#A8B5D1]">
            <span className="font-bold text-[#00E5FF] tabular-score">{data?.unreadCount ?? 0}</span>{' '}
            unread alert(s).
          </p>
        </div>
        {(data?.unreadCount ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => readAllMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/12 px-3.5 py-2 text-xs font-bold text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up"
          description="You have no notifications yet."
        />
      ) : (
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-[#A8B5D1]/12">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`flex items-start justify-between gap-3 px-5 py-4 transition ${
                  !n.readAt ? 'bg-[#00E5FF]/[0.06]' : 'hover:bg-[#1F2E52]/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#F1F5FF]">{n.title}</p>
                    {!n.readAt && <Badge tone="brand">New</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-[#A8B5D1]">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#A8B5D1]/70">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => readMut.mutate(n.id)}
                    className="shrink-0 rounded-lg border border-[#A8B5D1]/25 bg-[#111936] px-2.5 py-1.5 text-[11px] font-semibold text-[#F1F5FF] transition hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};
