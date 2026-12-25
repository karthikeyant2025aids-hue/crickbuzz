import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { matchService } from '../services/match.service';
import { AskMatchPanel } from '../components/ai/AskMatchPanel';

export const AskMatchPage: React.FC = () => {
  const [matchId, setMatchId] = useState('demo');
  const { data } = useQuery({
    queryKey: ['matches', 'ask-list'],
    queryFn: () => matchService.list({ limit: 20 }),
  });
  const matches = data?.matches || [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
            <Sparkles className="h-6 w-6 text-[#087F5B]" /> Ask the Match
          </h1>
          <p className="text-sm text-[#64748B]">
            Ask questions answered strictly from stored match statistics and ball-by-ball records.
          </p>
        </div>
        {matches.length > 0 && (
          <select
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            aria-label="Select match for AI assistant"
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.sourceType})
              </option>
            ))}
          </select>
        )}
      </div>
      <AskMatchPanel matchId={matchId} />
    </div>
  );
};
