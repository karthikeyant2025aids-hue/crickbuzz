import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import { matchService } from '../services/match.service';
import { MatchCard } from '../components/match/MatchCard';
import { EmptyState, Skeleton } from '../components/common/UI';

export const MatchesPage: React.FC = () => {
  const [status, setStatus] = useState('');
  const [format, setFormat] = useState('');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['matches', { status, format, source, search }],
    queryFn: () =>
      matchService.list({
        status: status || undefined,
        format: format || undefined,
        source: source || undefined,
        search: search || undefined,
        limit: 40,
      }),
    refetchInterval: 15_000,
  });

  const matches = data?.matches || [];
  const providerStale =
    data?.provider?.status === 'quota_exhausted' || data?.provider?.status === 'degraded';
  const realMatches = matches.filter((m) => m.sourceType === 'real');
  const demoMatches = matches.filter((m) => m.sourceType === 'demo');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F1F5FF]">Matches</h1>
          <p className="text-sm text-[#A8B5D1]">
            Browse real-world fixtures, results, and the always-live T20 demo simulator.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/35 bg-[#182440] px-3.5 py-2 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/15 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="broadcast-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8B5D1]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team, series, or venue..."
            className="w-full rounded-xl border border-[#A8B5D1]/20 bg-[#111936] py-2 pl-9 pr-3 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/60 focus:border-[#00E5FF] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              value: status,
              onChange: setStatus,
              label: 'Filter by status',
              options: [
                ['', 'All Statuses'],
                ['live', 'Live'],
                ['upcoming', 'Upcoming'],
                ['completed', 'Completed'],
              ],
            },
            {
              value: format,
              onChange: setFormat,
              label: 'Filter by format',
              options: [
                ['', 'All Formats'],
                ['t20', 'T20'],
                ['odi', 'ODI'],
                ['test', 'Test'],
                ['t10', 'T10'],
              ],
            },
            {
              value: source,
              onChange: setSource,
              label: 'Filter by source',
              options: [
                ['', 'Real + Demo'],
                ['real', 'Real Matches'],
                ['demo', 'Demo Sim'],
              ],
            },
          ].map((sel) => (
            <select
              key={sel.label}
              value={sel.value}
              onChange={(e) => sel.onChange(e.target.value)}
              aria-label={sel.label}
              className="rounded-xl border border-[#A8B5D1]/20 bg-[#111936] px-3 py-2 text-xs font-semibold text-[#F1F5FF] focus:border-[#00E5FF] focus:outline-none"
            >
              {sel.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <EmptyState
          title={status === 'live' && source === 'real' ? 'No live matches currently' : 'No matches found'}
          description={
            status === 'live' && source === 'real'
              ? 'No real-world match is live right now. Clear the Live filter to browse real upcoming fixtures and recent results.'
              : 'Try clearing your search or filters to see available matches.'
          }
        />
      ) : (
        <div className="space-y-6">
          {realMatches.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#F1F5FF]">
                  Real Cricket Matches ({realMatches.length})
                </h2>
                {providerStale && (
                  <span className="text-xs font-semibold text-[#B6FF3B]">
                    Daily API quota reached — showing cached snapshots
                  </span>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {realMatches.map((m) => (
                  <MatchCard key={m.id} match={m} featured={m.status === 'live'} isCached={providerStale} />
                ))}
              </div>
            </section>
          )}
          {demoMatches.length > 0 && (
            <section className="space-y-3 border-t border-[#A8B5D1]/15 pt-5">
              <h2 className="text-base font-extrabold text-[#F1F5FF]">
                Always-Live Demo Simulator (Simulated)
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {demoMatches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
