import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { matchService } from '../services/match.service';
import { PredictionPanel } from '../components/prediction/PredictionPanel';
import { EmptyState, Skeleton } from '../components/common/UI';

export const PredictionArenaPage: React.FC = () => {
  const [selectedMatchId, setSelectedMatchId] = useState('demo');

  const { data } = useQuery({
    queryKey: ['matches', 'arena'],
    queryFn: () => matchService.list({ status: 'live', limit: 10 }),
    refetchInterval: 15_000,
  });

  const liveMatches = data?.matches || [];
  const { data: matchData, isLoading } = useQuery({
    queryKey: ['match', selectedMatchId],
    queryFn: () => matchService.getById(selectedMatchId),
    refetchInterval: 5_000,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
            <Zap className="h-6 w-6 text-[#F5A623]" /> Prediction Arena
          </h1>
          <p className="text-sm text-[#64748B]">
            Predict the next over&apos;s run bucket. Free points only — no real-money betting.
          </p>
        </div>

        {liveMatches.length > 1 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            aria-label="Choose live match"
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold"
          >
            {liveMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : matchData?.match ? (
        <PredictionPanel match={matchData.match} />
      ) : (
        <EmptyState
          title="No active match selected"
          description="Start the demo simulator or wait for a live match to begin."
        />
      )}
    </div>
  );
};
