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
            className="inline-flex rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-bold text-white"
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
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#087F5B] text-2xl font-extrabold text-white">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold text-[#10243A]">{user.name}</h1>
              <p className="truncate text-xs text-[#64748B]">{user.email}</p>
              <Badge tone={user.role === 'admin' ? 'navy' : 'brand'} className="mt-1">
                {user.role}
              </Badge>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
            className="space-y-3 border-t border-[#E2E8F0] pt-4"
          >
            <label className="block text-xs font-bold text-[#10243A]">
              Display name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-sm font-normal focus:border-[#087F5B] focus:bg-white focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F5B] px-4 py-2 text-xs font-bold text-white hover:bg-[#066347]"
            >
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          </form>

          <div className="border-t border-[#E2E8F0] pt-4 space-y-2">
            <p className="text-xs font-bold text-[#10243A]">Notification Preferences</p>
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
              <label key={key} className="flex items-center justify-between text-xs text-[#64748B]">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(user.notificationPreferences[key])}
                  onChange={(e) => prefMut.mutate({ [key]: e.target.checked })}
                  className="h-4 w-4 accent-[#087F5B]"
                />
              </label>
            ))}
          </div>
        </Card>

        {/* Stats & Achievements */}
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Points', value: s?.totalPoints ?? user.totalPoints, icon: Trophy },
              { label: 'Global Rank', value: s?.rank ? `#${s.rank}` : '—', icon: Award },
              { label: 'Accuracy', value: `${s?.accuracy ?? 0}%`, icon: Award },
              { label: 'Best Streak', value: s?.bestStreak ?? 0, icon: Flame },
            ].map((stat) => (
              <Card key={stat.label} className="text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  {stat.label}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#10243A] tabular-score">
                  {stat.value}
                </p>
              </Card>
            ))}
          </div>

          <Card>
            <h2 className="text-sm font-bold text-[#10243A] mb-3">Achievements</h2>
            {user.achievements.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Make predictions in the Arena to unlock badges!
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {user.achievements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-[#E6F4EF]/50 p-3"
                  >
                    <span className="text-xl">{a.icon}</span>
                    <div>
                      <p className="text-xs font-bold text-[#10243A]">{a.title}</p>
                      <p className="text-[11px] text-[#64748B]">{a.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#10243A] mb-3">
              <Heart className="h-4 w-4 text-[#E53935]" /> Favourite Teams
            </h2>
            {user.favouriteTeams.length === 0 ? (
              <p className="text-xs text-[#64748B]">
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
              <h2 className="text-sm font-bold text-[#10243A] mb-3">Recent Prediction History</h2>
              <ul className="divide-y divide-[#E2E8F0]">
                {perf.history.slice(0, 12).map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-xs">
                    <span>
                      <strong>{p.matchId}</strong> • Inn {p.innings}, Over {p.displayOver} • Pick:{' '}
                      <strong>{p.bucket}</strong>
                      {p.status === 'scored' && ` (Actual ${p.actualRuns})`}
                    </span>
                    <Badge tone={p.points === 10 ? 'brand' : p.points === 3 ? 'amber' : 'neutral'}>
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
