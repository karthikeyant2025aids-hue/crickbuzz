import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { matchService } from '../services/match.service';
import { AskMatchPanel } from '../components/ai/AskMatchPanel';
import { Badge } from '../components/common/UI';

export const AskMatchPage: React.FC = () => {
  const [matchId, setMatchId] = useState('demo');
  const { data } = useQuery({
    queryKey: ['matches', 'ask-list'],
    queryFn: () => matchService.list({ limit: 20 }),
  });
  const matches = data?.matches || [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="broadcast-ai-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#F1F5FF]">
              <Sparkles className="h-6 w-6 text-[#C4B5FD]" /> Ask the Match
            </h1>
            <Badge tone="violet">Grounded AI</Badge>
          </div>
          <p className="mt-1 text-sm text-[#A8B5D1]">
            Ask questions answered strictly from stored match statistics and ball-by-ball records.
          </p>
        </div>
        {matches.length > 0 && (
          <select
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            aria-label="Select match for AI assistant"
            className="rounded-xl border border-[#8B5CF6]/45 bg-[#111936] px-3.5 py-2 text-sm font-semibold text-[#F1F5FF] focus:border-[#00E5FF] focus:outline-none"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#111936] text-[#F1F5FF]">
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
