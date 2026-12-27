import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Award, Flame, Heart, Save, Trophy, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { profileService } from '../services/feature.services';
import { Badge, Card, EmptyState } from '../components/common/UI';

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name || '');

  const { data: perf } = useQuery({
    queryKey: ['profile', 'performance'],
    queryFn: profileService.getPerformance,
    enabled: Boolean(user),
  });

  const saveMut = useMutation({
    mutationFn: () => profileService.updateMe({ name }),
    onSuccess: async () => {
      await refreshUser();
      toast.push('Profile updated', 'success');
    },
    onError: () => toast.push('Failed to update profile', 'error'),
  });

  const prefMut = useMutation({
    mutationFn: (prefs: Record<string, boolean>) =>
      profileService.updateMe({ notificationPreferences: prefs }),
    onSuccess: async () => {
      await refreshUser();
      toast.push('Notification preferences saved', 'success');
    },
  });

  if (!user) {
    return (
      <EmptyState
        icon={<User className="h-5 w-5" />}
        title="Sign in to view your profile"
        description="Track your prediction points, achievements, accuracy, and favourite teams."
        action={
          <Link
            to="/login"
            className="btn-primary-cyan inline-flex rounded-xl px-5 py-2.5 text-sm"
          >
            Log in
          </Link>
        }
      />
    );
  }

  const s = perf?.summary;

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Profile Card */}
        <Card className="space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-2xl font-extrabold text-[#0B1026] shadow-[0_0_20px_-6px_rgba(0,229,255,0.5)]">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold text-[#F1F5FF]">{user.name}</h1>
              <p className="truncate text-xs text-[#A8B5D1]">{user.email}</p>
              <Badge tone={user.role === 'admin' ? 'violet' : 'brand'} className="mt-1.5">
                {user.role}
              </Badge>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
            className="space-y-3 border-t border-[#A8B5D1]/15 pt-4"
          >
            <label className="block text-xs font-bold text-[#F1F5FF]">
              Display name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3.5 py-2.5 text-sm font-normal text-[#F1F5FF] placeholder:text-[#A8B5D1]/60 focus:border-[#00E5FF] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="btn-primary-cyan inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          </form>

          <div className="border-t border-[#A8B5D1]/15 pt-4 space-y-2.5">
            <p className="text-xs font-bold text-[#F1F5FF]">Notification Preferences</p>
            {(
              [
                ['predictions', 'Prediction Results'],
                ['achievements', 'Achievement Unlocks'],
                ['inningsBreak', 'Innings Break'],
                ['matchResult', 'Match Results'],
                ['wickets', 'Wicket Alerts'],
                ['boundaries', 'Boundary Alerts'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between text-xs text-[#A8B5D1] hover:text-[#F1F5FF]"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(user.notificationPreferences[key])}
                  onChange={(e) => prefMut.mutate({ [key]: e.target.checked })}
                  className="h-4 w-4 accent-[#00E5FF]"
                />
              </label>
            ))}
          </div>
        </Card>

        {/* Stats & Achievements */}
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: 'Total Points',
                value: s?.totalPoints ?? user.totalPoints,
                icon: Trophy,
                color: 'text-[#B6FF3B]',
              },
              {
                label: 'Global Rank',
                value: s?.rank ? `#${s.rank}` : '—',
                icon: Award,
                color: 'text-[#00E5FF]',
              },
              {
                label: 'Accuracy',
                value: `${s?.accuracy ?? 0}%`,
                icon: Award,
                color: 'text-[#C4B5FD]',
              },
              {
                label: 'Best Streak',
                value: s?.bestStreak ?? 0,
                icon: Flame,
                color: 'text-[#FF4D6D]',
              },
            ].map((stat) => (
              <Card key={stat.label} className="text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                  {stat.label}
                </p>
                <p className={`mt-1.5 text-2xl font-extrabold tabular-score ${stat.color}`}>
                  {stat.value}
                </p>
              </Card>
            ))}
          </div>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#F1F5FF]">
              <Award className="h-4 w-4 text-[#B6FF3B]" /> Achievements
            </h2>
            {user.achievements.length === 0 ? (
              <p className="text-xs text-[#A8B5D1]">
                Make predictions in the Arena to unlock badges!
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {user.achievements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 rounded-xl border border-[#B6FF3B]/30 bg-[#B6FF3B]/10 p-3"
                  >
                    <span className="text-xl">{a.icon}</span>
                    <div>
                      <p className="text-xs font-bold text-[#F1F5FF]">{a.title}</p>
                      <p className="text-[11px] text-[#A8B5D1]">{a.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#F1F5FF]">
              <Heart className="h-4 w-4 text-[#FF4D6D]" /> Favourite Teams
            </h2>
            {user.favouriteTeams.length === 0 ? (
              <p className="text-xs text-[#A8B5D1]">
                Tap the heart icon on any match card to follow your favourite teams.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {user.favouriteTeams.map((tid) => (
                  <Badge key={tid} tone="brand">
                    {tid}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          {perf && perf.history.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-bold text-[#F1F5FF]">Recent Prediction History</h2>
              <ul className="divide-y divide-[#A8B5D1]/12">
                {perf.history.slice(0, 12).map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs text-[#A8B5D1]"
                  >
                    <span>
                      <strong className="text-[#F1F5FF]">{p.matchId}</strong> • Inn {p.innings},
                      Over {p.displayOver} • Pick: <strong className="text-[#00E5FF]">{p.bucket}</strong>
                      {p.status === 'scored' && ` (Actual ${p.actualRuns})`}
                    </span>
                    <Badge tone={p.points === 10 ? 'amber' : p.points === 3 ? 'brand' : 'neutral'}>
                      {p.status === 'scored' ? `+${p.points} pts` : p.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
