import React, { useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { ScorecardDTO } from '@krikbuzz/shared';
import { Badge, Card, EmptyState, Skeleton } from '../common/UI';

interface ScorecardPanelProps {
  scorecard: ScorecardDTO | null;
  fromOfflineCache?: boolean;
  loading?: boolean;
}

export const ScorecardPanel: React.FC<ScorecardPanelProps> = ({
  scorecard,
  fromOfflineCache,
  loading,
}) => {
  const [selectedInnings, setSelectedInnings] = useState<number>(1);

  if (loading && !scorecard) {
    return (
      <Card>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  if (!scorecard || scorecard.innings.length === 0) {
    return (
      <EmptyState
        title="Scorecard unavailable"
        description={
          scorecard?.dataGranularity === 'snapshot_only'
            ? 'This provider match currently supplies score snapshots only, not a detailed batting/bowling scorecard.'
            : 'Scorecard tables will populate as soon as the first delivery is recorded.'
        }
      />
    );
  }

  const activeInn =
    scorecard.innings.find((i) => i.innings === selectedInnings) ||
    scorecard.innings[scorecard.innings.length - 1];

  return (
    <div className="space-y-4">
      {fromOfflineCache && (
        <div className="flex items-center gap-2 rounded-xl border border-[#B6FF3B]/35 bg-[#B6FF3B]/10 px-4 py-2.5 text-xs font-semibold text-[#B6FF3B]">
          <WifiOff className="h-4 w-4 shrink-0" />
          Showing cached offline scorecard (last synced{' '}
          {new Date(scorecard.updatedAt).toLocaleString()}). Live updates paused.
        </div>
      )}

      {scorecard.innings.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {scorecard.innings.map((inn) => (
            <button
              key={inn.innings}
              type="button"
              onClick={() => setSelectedInnings(inn.innings)}
              className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-bold transition tabular-score ${
                activeInn.innings === inn.innings
                  ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF] shadow-[0_0_16px_-6px_rgba(0,229,255,0.5)]'
                  : 'border-[#A8B5D1]/20 bg-[#182440] text-[#A8B5D1] hover:border-[#00E5FF]/40 hover:text-[#F1F5FF]'
              }`}
            >
              {inn.battingTeam.shortName} {inn.runs}/{inn.wickets} ({inn.overs})
            </button>
          ))}
        </div>
      )}

      {/* Batting Table */}
      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#A8B5D1]/15 bg-[#111936] px-4 py-3.5 sm:px-5">
          <div>
            <h3 className="text-sm font-bold text-[#F1F5FF]">
              {activeInn.battingTeam.name} Innings
            </h3>
            <p className="text-xs text-[#A8B5D1]">
              Run Rate: <strong className="text-[#00E5FF]">{activeInn.runRate}</strong> • Overs:{' '}
              {activeInn.overs}
            </p>
          </div>
          <span className="text-2xl font-extrabold text-[#B6FF3B] tabular-score">
            {activeInn.runs}/{activeInn.wickets}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#A8B5D1]/15 text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                <th className="py-2.5 pl-4 pr-2 sm:pl-5">Batter</th>
                <th className="px-2 py-2.5 text-right">R</th>
                <th className="px-2 py-2.5 text-right">B</th>
                <th className="px-2 py-2.5 text-right">4s</th>
                <th className="px-2 py-2.5 text-right">6s</th>
                <th className="py-2.5 pl-2 pr-4 text-right sm:pr-5">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A8B5D1]/12">
              {activeInn.batters.map((b) => (
                <tr key={b.playerId} className={b.isOnStrike ? 'bg-[#00E5FF]/8' : 'hover:bg-white/[0.02]'}>
                  <td className="py-2.5 pl-4 pr-2 sm:pl-5">
                    <div className="font-semibold text-[#F1F5FF]">
                      {b.name}
                      {!b.isOut && <span className="ml-1 text-[#B6FF3B]">*</span>}
                    </div>
                    <div className="text-[11px] text-[#A8B5D1]">{b.dismissalText}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-extrabold text-[#F1F5FF] tabular-score">
                    {b.runs}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#A8B5D1] tabular-score">
                    {b.ballsFaced}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#00E5FF] tabular-score">{b.fours}</td>
                  <td className="px-2 py-2.5 text-right text-[#B6FF3B] tabular-score">{b.sixes}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-medium text-[#A8B5D1] tabular-score sm:pr-5">
                    {b.strikeRate.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#A8B5D1]/15 bg-[#111936] px-4 py-2.5 text-xs text-[#A8B5D1] sm:px-5">
          <span>
            <strong className="text-[#F1F5FF]">Extras:</strong> {activeInn.extras.total} (wd{' '}
            {activeInn.extras.wides}, nb {activeInn.extras.noBalls}, b {activeInn.extras.byes}, lb{' '}
            {activeInn.extras.legByes})
          </span>
          {activeInn.didNotBat.length > 0 && (
            <span className="truncate">
              <strong className="text-[#F1F5FF]">Yet to bat:</strong>{' '}
              {activeInn.didNotBat.map((p) => p.name).join(', ')}
            </span>
          )}
        </div>
      </Card>

      {/* Bowling Table */}
      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-[#A8B5D1]/15 bg-[#111936] px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold text-[#F1F5FF]">
            {activeInn.bowlingTeam.name} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#A8B5D1]/15 text-[11px] font-bold uppercase tracking-wider text-[#A8B5D1]">
                <th className="py-2.5 pl-4 pr-2 sm:pl-5">Bowler</th>
                <th className="px-2 py-2.5 text-right">O</th>
                <th className="px-2 py-2.5 text-right">M</th>
                <th className="px-2 py-2.5 text-right">R</th>
                <th className="px-2 py-2.5 text-right">W</th>
                <th className="py-2.5 pl-2 pr-4 text-right sm:pr-5">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A8B5D1]/12">
              {activeInn.bowlers.map((bw) => (
                <tr key={bw.playerId} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pl-4 pr-2 font-semibold text-[#F1F5FF] sm:pl-5">
                    {bw.name}
                    {(bw.wides > 0 || bw.noBalls > 0) && (
                      <span className="ml-2 text-[10px] font-normal text-[#A8B5D1]">
                        ({bw.wides}wd, {bw.noBalls}nb)
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#A8B5D1] tabular-score">{bw.overs}</td>
                  <td className="px-2 py-2.5 text-right text-[#A8B5D1] tabular-score">
                    {bw.maidens}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#F1F5FF] tabular-score">
                    {bw.runsConceded}
                  </td>
                  <td className="px-2 py-2.5 text-right font-extrabold text-[#FF4D6D] tabular-score">
                    {bw.wickets}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-medium text-[#00E5FF] tabular-score sm:pr-5">
                    {bw.economy.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Partnerships & Fall of Wickets */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-3">Partnerships</h3>
          {activeInn.partnerships.length === 0 ? (
            <p className="text-xs text-[#A8B5D1]">No partnership breakdown supplied for this match.</p>
          ) : (
            <ul className="space-y-2.5">
              {activeInn.partnerships.map((p) => (
                <li key={p.wicketNumber} className="rounded-xl border border-white/10 bg-[#111936] p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#F1F5FF]">
                      {p.batter1Name} &amp; {p.batter2Name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {p.isActive && (
                        <Badge tone="brand" className="text-[9px]">
                          Active
                        </Badge>
                      )}
                      <span className="font-extrabold text-[#B6FF3B] tabular-score">
                        {p.runs} ({p.balls})
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-3">Fall of Wickets</h3>
          {activeInn.fallOfWickets.length === 0 ? (
            <p className="text-xs text-[#A8B5D1]">No fall-of-wicket records yet.</p>
          ) : (
            <ul className="space-y-2">
              {activeInn.fallOfWickets.map((f) => (
                <li
                  key={f.wicketNumber}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#FF4D6D]/30 bg-[#FF4D6D]/10 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-extrabold text-[#FF4D6D] tabular-score">
                      {f.wicketNumber}-{f.score}
                    </span>{' '}
                    <span className="font-semibold text-[#F1F5FF]">{f.batterName}</span>
                    <span className="text-[#A8B5D1]"> • {f.dismissalText}</span>
                  </div>
                  <span className="shrink-0 font-semibold text-[#A8B5D1] tabular-score">
                    ({f.overs})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};
