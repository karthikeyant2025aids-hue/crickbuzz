import React, { useMemo, useState } from 'react';
import { ArrowUp, Check, Copy, Sparkles } from 'lucide-react';
import type { CommentaryEntryDTO } from '@krikbuzz/shared';
import { Badge, Card, EmptyState } from '../common/UI';
import { useToast } from '../../context/ToastContext';

interface CommentaryPanelProps {
  entries: CommentaryEntryDTO[];
  onLoadOlder?: () => void;
  hasMore?: boolean;
  loading?: boolean;
}

type FilterKey = 'all' | 'boundaries' | 'wickets' | 'extras';

export const CommentaryPanel: React.FC<CommentaryPanelProps> = ({
  entries,
  onLoadOlder,
  hasMore,
  loading,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pausedScroll, setPausedScroll] = useState(false);
  const toast = useToast();

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    if (filter === 'boundaries') return entries.filter((e) => e.isBoundary);
    if (filter === 'wickets') return entries.filter((e) => e.isWicket);
    return entries.filter((e) => e.isExtra);
  }, [entries, filter]);

  const handleCopy = async (entry: CommentaryEntryDTO) => {
    try {
      await navigator.clipboard.writeText(`${entry.displayOver} — ${entry.text}`);
      setCopiedId(entry.id);
      toast.push('Commentary copied', 'success');
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.push('Clipboard unavailable', 'error');
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'All Balls'],
              ['boundaries', 'Boundaries'],
              ['wickets', 'Wickets'],
              ['extras', 'Extras'],
            ] as [FilterKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-[#10243A] text-white'
                  : 'bg-[#F5F7FA] text-[#64748B] hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPausedScroll((p) => !p)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            pausedScroll
              ? 'border-amber-300 bg-amber-50 text-amber-700'
              : 'border-[#E2E8F0] text-[#64748B] hover:bg-slate-50'
          }`}
        >
          <ArrowUp className="h-3 w-3" />
          {pausedScroll ? 'Reading Mode (Paused)' : 'Auto-updating'}
        </button>
      </div>

      {loading && entries.length === 0 ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No commentary entries yet"
          description={
            filter === 'all'
              ? 'Ball-by-ball commentary will appear here as deliveries are recorded.'
              : 'No deliveries match the selected filter yet.'
          }
        />
      ) : (
        <div className="space-y-4">
          {Array.from(
            filtered.reduce((map, entry) => {
              const overIdx = Math.floor(Number(String(entry.displayOver).split('.')[0]) || 0);
              const key = `${entry.innings}-${overIdx}`;
              const list = map.get(key) || { innings: entry.innings, overLabel: overIdx + 1, runs: 0, wickets: 0, items: [] as CommentaryEntryDTO[] };
              list.runs += entry.totalRuns;
              if (entry.isWicket) list.wickets += 1;
              list.items.push(entry);
              map.set(key, list);
              return map;
            }, new Map<string, { innings: number; overLabel: number; runs: number; wickets: number; items: CommentaryEntryDTO[] }>())
          ).map(([groupKey, group]) => (
            <div key={groupKey} className="space-y-1">
              <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-3 py-1.5 text-[11px] font-bold text-[#10243A] tabular-score">
                <span>
                  Innings {group.innings} • Over {group.overLabel}
                </span>
                <span className="text-[#64748B]">
                  {group.runs} run{group.runs === 1 ? '' : 's'}
                  {group.wickets > 0 ? ` • ${group.wickets} wkt` : ''}
                </span>
              </div>
              <ul className="divide-y divide-[#E2E8F0]">
                {group.items.map((entry) => (
                  <li
                    key={`${entry.ballSeq}-${entry.id}`}
                    className={`flex items-start gap-3 py-3.5 ${
                      entry.isWicket
                        ? 'bg-red-50/60 -mx-4 px-4 sm:-mx-5 sm:px-5'
                        : entry.isBoundary
                          ? 'bg-amber-50/40 -mx-4 px-4 sm:-mx-5 sm:px-5'
                          : ''
                    }`}
                  >
                    <div className="flex flex-col items-center shrink-0 w-12">
                      <span className="text-xs font-extrabold text-[#10243A] tabular-score">
                        {entry.displayOver}
                      </span>
                      <span
                        className={`mt-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                          entry.isWicket
                            ? 'bg-[#E53935] text-white'
                            : entry.totalRuns >= 6
                              ? 'bg-[#087F5B] text-white'
                              : entry.totalRuns === 4
                                ? 'bg-[#F5A623] text-[#10243A]'
                                : 'bg-slate-200 text-[#10243A]'
                        }`}
                      >
                        {entry.isWicket ? 'W' : entry.totalRuns}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-semibold text-[#64748B]">
                          {entry.bowlerName} to {entry.batterName}
                        </span>
                        {entry.generationType === 'ai' ? (
                          <Badge tone="brand" className="text-[10px] py-0">
                            <Sparkles className="h-2.5 w-2.5" /> AI
                          </Badge>
                        ) : entry.generationType === 'provider' ? (
                          <Badge tone="neutral" className="text-[10px] py-0">
                            Provider
                          </Badge>
                        ) : (
                          <Badge tone="neutral" className="text-[10px] py-0">
                            Fact
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#10243A]">{entry.text}</p>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Innings {entry.innings} • {new Date(entry.timestamp).toLocaleTimeString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopy(entry)}
                      aria-label="Copy commentary"
                      className="shrink-0 rounded-lg p-1.5 text-[#64748B] hover:bg-white hover:text-[#10243A]"
                    >
                      {copiedId === entry.id ? (
                        <Check className="h-4 w-4 text-[#087F5B]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {hasMore && onLoadOlder && (
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={onLoadOlder}
            className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-bold text-[#10243A] hover:bg-slate-50"
          >
            Load older deliveries
          </button>
        </div>
      )}
    </Card>
  );
};
