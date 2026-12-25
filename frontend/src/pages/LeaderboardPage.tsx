import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Flame, Trophy } from 'lucide-react';
import { predictionService } from '../services/feature.services';
import { Badge, Card, EmptyState, Skeleton } from '../components/common/UI';

export const LeaderboardPage: React.FC = () => {
  const [scope, setScope] = useState<'global' | 'daily'>('global');

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['leaderboard', scope],
    queryFn: () => predictionService.getGlobalLeaderboard(scope),
    refetchInterval: 20_000,
  });

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
            <Trophy className="h-6 w-6 text-[#F5A623]" /> Leaderboard
          </h1>
          <p className="text-sm text-[#64748B]">
            Top fans ranked by Prediction Arena points, exact calls, and streaks.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
          {(['global', 'daily'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition ${
                scope === s ? 'bg-[#087F5B] text-white' : 'text-[#64748B] hover:text-[#10243A]'
              }`}
            >
              {s === 'global' ? 'All-Time' : 'Today'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<Award className="h-5 w-5" />}
          title="No rankings yet"
          description="Submit predictions in the Prediction Arena to appear on the leaderboard."
        />
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid gap-4 sm:grid-cols-3">
            {topThree.map((p) => (
              <Card
                key={p.userId}
                className={`text-center ${
                  p.rank === 1
                    ? 'border-[#F5A623] bg-amber-50/40'
                    : p.rank === 2
                      ? 'border-slate-300'
                      : 'border-[#E2E8F0]'
                }`}
              >
                <Badge tone={p.rank === 1 ? 'amber' : 'neutral'} className="mb-2">
                  #{p.rank}
                </Badge>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#10243A] text-lg font-extrabold text-white">
                  {p.name.slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-2 font-bold text-[#10243A] truncate">{p.name}</p>
                <p className="text-2xl font-extrabold text-[#087F5B] tabular-score">
                  {p.totalPoints} <span className="text-xs font-semibold text-[#64748B]">pts</span>
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {p.exactCount} exact • {p.accuracy}% accuracy
                </p>
              </Card>
            ))}
          </div>

          <Card padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 pl-5">Rank</th>
                    <th className="px-3 py-3">Fan</th>
                    <th className="px-3 py-3 text-right">Points</th>
                    <th className="px-3 py-3 text-right">Predictions</th>
                    <th className="px-3 py-3 text-right">Exact</th>
                    <th className="px-3 py-3 text-right">Accuracy</th>
                    <th className="py-3 pr-5 text-right">Streak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {entries.map((e) => (
                    <tr key={e.userId} className="hover:bg-slate-50/60">
                      <td className="py-3 pl-5 font-extrabold text-[#10243A] tabular-score">
                        #{e.rank}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#10243A]">{e.name}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-[#087F5B] tabular-score">
                        {e.totalPoints}
                      </td>
                      <td className="px-3 py-3 text-right text-[#64748B] tabular-score">
                        {e.predictions}
                      </td>
                      <td className="px-3 py-3 text-right text-[#64748B] tabular-score">
                        {e.exactCount}
                      </td>
                      <td className="px-3 py-3 text-right font-medium tabular-score">
                        {e.accuracy}%
                      </td>
                      <td className="py-3 pr-5 text-right tabular-score">
                        {e.streak > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600">
                            <Flame className="h-3.5 w-3.5" /> {e.streak}
                          </span>
                        ) : (
                          <span className="text-[#64748B]">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
