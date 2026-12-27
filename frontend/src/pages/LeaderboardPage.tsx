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
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#F1F5FF]">
            <Trophy className="h-6 w-6 text-[#B6FF3B]" /> Leaderboard
          </h1>
          <p className="text-sm text-[#A8B5D1]">
            Top fans ranked by Prediction Arena points, exact calls, and streaks.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#A8B5D1]/20 bg-[#182440] p-1">
          {(['global', 'daily'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`rounded-lg px-4 py-1.5 text-xs font-extrabold capitalize transition ${
                scope === s
                  ? 'bg-[#00E5FF] text-[#0B1026]'
                  : 'text-[#A8B5D1] hover:text-[#F1F5FF]'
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
          <div className="grid gap-4 sm:grid-cols-3">
            {topThree.map((p) => (
              <Card
                key={p.userId}
                className={`text-center ${
                  p.rank === 1
                    ? 'border-[#B6FF3B]/50 ring-1 ring-[#B6FF3B]/25'
                    : p.rank === 2
                      ? 'border-[#00E5FF]/40'
                      : 'border-[#8B5CF6]/40'
                }`}
              >
                <Badge
                  tone={p.rank === 1 ? 'amber' : p.rank === 2 ? 'brand' : 'violet'}
                  className="mb-2"
                >
                  #{p.rank}
                </Badge>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#00E5FF] to-[#8B5CF6] text-lg font-extrabold text-[#0B1026]">
                  {p.name.slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-2 font-bold text-[#F1F5FF] truncate">{p.name}</p>
                <p className="text-2xl font-extrabold text-[#B6FF3B] tabular-score">
                  {p.totalPoints} <span className="text-xs font-semibold text-[#A8B5D1]">pts</span>
                </p>
                <p className="mt-1 text-xs text-[#A8B5D1]">
                  {p.exactCount} exact • {p.accuracy}% accuracy
                </p>
              </Card>
            ))}
          </div>

          <Card padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#A8B5D1]/15 bg-[#111936] text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                    <th className="py-3 pl-5">Rank</th>
                    <th className="px-3 py-3">Fan</th>
                    <th className="px-3 py-3 text-right">Points</th>
                    <th className="px-3 py-3 text-right">Predictions</th>
                    <th className="px-3 py-3 text-right">Exact</th>
                    <th className="px-3 py-3 text-right">Accuracy</th>
                    <th className="py-3 pr-5 text-right">Streak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A8B5D1]/12">
                  {entries.map((e) => (
                    <tr key={e.userId} className="hover:bg-white/[0.03]">
                      <td className="py-3 pl-5 font-extrabold text-[#00E5FF] tabular-score">
                        #{e.rank}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#F1F5FF]">{e.name}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-[#B6FF3B] tabular-score">
                        {e.totalPoints}
                      </td>
                      <td className="px-3 py-3 text-right text-[#A8B5D1] tabular-score">
                        {e.predictions}
                      </td>
                      <td className="px-3 py-3 text-right text-[#A8B5D1] tabular-score">
                        {e.exactCount}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-[#F1F5FF] tabular-score">
                        {e.accuracy}%
                      </td>
                      <td className="py-3 pr-5 text-right tabular-score">
                        {e.streak > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#B6FF3B]">
                            <Flame className="h-3.5 w-3.5" /> {e.streak}
                          </span>
                        ) : (
                          <span className="text-[#A8B5D1]">0</span>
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
