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
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#F1F5FF]">
            <Zap className="h-6 w-6 text-[#B6FF3B]" /> Prediction Arena
          </h1>
          <p className="text-sm text-[#A8B5D1]">
            Predict the next over&apos;s run bucket. Free points only — no real-money betting.
          </p>
        </div>

        {liveMatches.length > 1 && (
          <select
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            aria-label="Choose live match"
            className="rounded-xl border border-[#A8B5D1]/20 bg-[#182440] px-3 py-2 text-sm font-semibold text-[#F1F5FF]"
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
