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
  const realMatches = matches.filter((m) => m.sourceType === 'real');
  const demoMatches = matches.filter((m) => m.sourceType === 'demo');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#10243A]">Matches</h1>
          <p className="text-sm text-[#64748B]">
            Browse real-world fixtures and the always-live T20 demo simulator.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#10243A] hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team, series, or venue..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] py-2 pl-9 pr-3 text-sm focus:border-[#087F5B] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Statuses</option>
            <option value="live">Live</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            aria-label="Filter by format"
            className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Formats</option>
            <option value="t20">T20</option>
            <option value="odi">ODI</option>
            <option value="test">Test</option>
            <option value="t10">T10</option>
          </select>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-label="Filter by source"
            className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-xs font-semibold"
          >
            <option value="">Demo + Real</option>
            <option value="demo">Demo Sim</option>
            <option value="real">Real Matches</option>
          </select>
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
          title="No matches found"
          description="Try clearing your search or filters to see available matches."
        />
      ) : (
        <div className="space-y-6">
          {realMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-[#10243A]">
                Real Cricket Matches ({realMatches.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {realMatches.map((m) => (
                  <MatchCard key={m.id} match={m} featured={m.status === 'live'} />
                ))}
              </div>
            </section>
          )}
          {demoMatches.length > 0 && (
            <section className="space-y-3 border-t border-[#E2E8F0] pt-5">
              <h2 className="text-base font-extrabold text-[#10243A]">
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
