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
          <Link to="/login" className="rounded-xl bg-[#087F5B] px-5 py-2 text-sm font-bold text-white">
            Log in
          </Link>
        }
      />
    );
  }

  const notifications = data?.notifications || [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
            <Bell className="h-6 w-6 text-[#087F5B]" /> Notifications
          </h1>
          <p className="text-sm text-[#64748B]">
            {data?.unreadCount ?? 0} unread alert(s).
          </p>
        </div>
        {(data?.unreadCount ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => readAllMut.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#087F5B] hover:bg-emerald-50"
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
          <ul className="divide-y divide-[#E2E8F0]">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`flex items-start justify-between gap-3 px-5 py-4 ${
                  !n.readAt ? 'bg-[#E6F4EF]/40' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#10243A]">{n.title}</p>
                    {!n.readAt && <Badge tone="brand">New</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B]">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => readMut.mutate(n.id)}
                    className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#10243A] hover:bg-slate-50"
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
