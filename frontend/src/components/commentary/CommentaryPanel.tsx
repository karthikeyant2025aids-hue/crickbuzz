import React, { useMemo, useState } from 'react';
import { ArrowUp, Check, Copy, Sparkles } from 'lucide-react';
import type { CommentaryEntryDTO } from '@krikbuzz/shared';
import { Badge, Card, EmptyState, Skeleton } from '../common/UI';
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
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                filter === key
                  ? 'bg-[#00E5FF] text-[#0B1026] shadow-[0_0_12px_-3px_rgba(0,229,255,0.55)]'
                  : 'border border-[#A8B5D1]/20 bg-[#111936] text-[#A8B5D1] hover:border-[#00E5FF]/40 hover:text-[#F1F5FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPausedScroll((p) => !p)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
            pausedScroll
              ? 'border-[#B6FF3B]/45 bg-[#B6FF3B]/15 text-[#B6FF3B]'
              : 'border-[#A8B5D1]/20 bg-[#111936] text-[#A8B5D1] hover:text-[#F1F5FF]'
          }`}
        >
          <ArrowUp className="h-3 w-3" />
          {pausedScroll ? 'Reading Mode' : 'Auto-updating'}
        </button>
      </div>

      {loading && entries.length === 0 ? (
        <div className="space-y-3 py-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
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
              const list = map.get(key) || {
                innings: entry.innings,
                overLabel: overIdx + 1,
                runs: 0,
                wickets: 0,
                items: [] as CommentaryEntryDTO[],
              };
              list.runs += entry.totalRuns;
              if (entry.isWicket) list.wickets += 1;
              list.items.push(entry);
              map.set(key, list);
              return map;
            }, new Map<string, { innings: number; overLabel: number; runs: number; wickets: number; items: CommentaryEntryDTO[] }>())
          ).map(([groupKey, group]) => (
            <div key={groupKey} className="space-y-1">
              <div className="flex items-center justify-between rounded-xl border border-[#00E5FF]/20 bg-[#111936] px-3.5 py-2 text-[11px] font-bold text-[#F1F5FF] tabular-score">
                <span className="text-[#00E5FF]">
                  Innings {group.innings} • Over {group.overLabel}
                </span>
                <span className="text-[#A8B5D1]">
                  <strong className="text-[#B6FF3B]">{group.runs}</strong> run
                  {group.runs === 1 ? '' : 's'}
                  {group.wickets > 0 ? (
                    <span className="text-[#FF4D6D]"> • {group.wickets} wkt</span>
                  ) : null}
                </span>
              </div>
              <ul className="divide-y divide-[#A8B5D1]/12">
                {group.items.map((entry) => (
                  <li
                    key={`${entry.ballSeq}-${entry.id}`}
                    className={`flex items-start gap-3 py-3.5 px-2 rounded-xl transition ${
                      entry.isWicket
                        ? 'bg-[#FF4D6D]/12 border-l-2 border-[#FF4D6D]'
                        : entry.isBoundary
                          ? 'bg-[#B6FF3B]/8 border-l-2 border-[#B6FF3B]'
                          : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex flex-col items-center shrink-0 w-12">
                      <span className="text-xs font-extrabold text-[#F1F5FF] tabular-score">
                        {entry.displayOver}
                      </span>
                      <span
                        className={`mt-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                          entry.isWicket
                            ? 'bg-[#FF4D6D] text-white'
                            : entry.totalRuns >= 6
                              ? 'bg-[#B6FF3B] text-[#0B1026]'
                              : entry.totalRuns === 4
                                ? 'bg-[#00E5FF] text-[#0B1026]'
                                : 'bg-[#1F2E52] text-[#F1F5FF]'
                        }`}
                      >
                        {entry.isWicket ? 'W' : entry.totalRuns}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-xs font-semibold text-[#A8B5D1]">
                          {entry.bowlerName} to {entry.batterName}
                        </span>
                        {entry.generationType === 'ai' ? (
                          <Badge tone="violet" className="text-[9px] py-0">
                            <Sparkles className="h-2.5 w-2.5" /> AI
                          </Badge>
                        ) : entry.generationType === 'provider' ? (
                          <Badge tone="brand" className="text-[9px] py-0">
                            Provider
                          </Badge>
                        ) : (
                          <Badge tone="neutral" className="text-[9px] py-0">
                            Fact
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#F1F5FF]">{entry.text}</p>
                      <p className="mt-1 text-[11px] text-[#A8B5D1]">
                        Innings {entry.innings} • {new Date(entry.timestamp).toLocaleTimeString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopy(entry)}
                      aria-label="Copy commentary"
                      className="shrink-0 rounded-lg p-1.5 text-[#A8B5D1] hover:bg-white/10 hover:text-[#00E5FF] transition"
                    >
                      {copiedId === entry.id ? (
                        <Check className="h-4 w-4 text-[#B6FF3B]" />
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
            className="rounded-xl border border-[#A8B5D1]/25 bg-[#111936] px-4 py-2 text-xs font-bold text-[#F1F5FF] hover:border-[#00E5FF]/50 transition"
          >
            Load older deliveries
          </button>
        </div>
      )}
    </Card>
  );
};
