import React, { useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { ScorecardDTO } from '@krikbuzz/shared';
import { Badge, Card, EmptyState } from '../common/UI';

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
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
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
            ? 'This provider match currently supplies score snapshots only, not a detailed ball-by-ball scorecard.'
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
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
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
                  ? 'border-[#087F5B] bg-[#087F5B] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#10243A] hover:bg-slate-50'
              }`}
            >
              {inn.battingTeam.shortName} {inn.runs}/{inn.wickets} ({inn.overs})
            </button>
          ))}
        </div>
      )}

      {/* Batting Table */}
      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-5">
          <div>
            <h3 className="text-sm font-bold text-[#10243A]">
              {activeInn.battingTeam.name} Innings
            </h3>
            <p className="text-xs text-[#64748B]">
              Run Rate: {activeInn.runRate} • Overs: {activeInn.overs}
            </p>
          </div>
          <span className="text-xl font-extrabold text-[#10243A] tabular-score">
            {activeInn.runs}/{activeInn.wickets}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-2.5 pl-4 pr-2 sm:pl-5">Batter</th>
                <th className="px-2 py-2.5 text-right">R</th>
                <th className="px-2 py-2.5 text-right">B</th>
                <th className="px-2 py-2.5 text-right">4s</th>
                <th className="px-2 py-2.5 text-right">6s</th>
                <th className="py-2.5 pl-2 pr-4 text-right sm:pr-5">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {activeInn.batters.map((b) => (
                <tr key={b.playerId} className={b.isOnStrike ? 'bg-[#E6F4EF]/40' : ''}>
                  <td className="py-2.5 pl-4 pr-2 sm:pl-5">
                    <div className="font-semibold text-[#10243A]">
                      {b.name}
                      {!b.isOut && <span className="ml-1 text-[#087F5B]">*</span>}
                    </div>
                    <div className="text-[11px] text-[#64748B]">{b.dismissalText}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-bold tabular-score">{b.runs}</td>
                  <td className="px-2 py-2.5 text-right text-[#64748B] tabular-score">
                    {b.ballsFaced}
                  </td>
                  <td className="px-2 py-2.5 text-right text-[#64748B] tabular-score">{b.fours}</td>
                  <td className="px-2 py-2.5 text-right text-[#64748B] tabular-score">{b.sixes}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-medium tabular-score sm:pr-5">
                    {b.strikeRate.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#64748B] sm:px-5">
          <span>
            <strong className="text-[#10243A]">Extras:</strong> {activeInn.extras.total} (wd{' '}
            {activeInn.extras.wides}, nb {activeInn.extras.noBalls}, b {activeInn.extras.byes}, lb{' '}
            {activeInn.extras.legByes})
          </span>
          {activeInn.didNotBat.length > 0 && (
            <span className="truncate">
              <strong className="text-[#10243A]">Yet to bat:</strong>{' '}
              {activeInn.didNotBat.map((p) => p.name).join(', ')}
            </span>
          )}
        </div>
      </Card>

      {/* Bowling Table */}
      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-5">
          <h3 className="text-sm font-bold text-[#10243A]">
            {activeInn.bowlingTeam.name} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-2.5 pl-4 pr-2 sm:pl-5">Bowler</th>
                <th className="px-2 py-2.5 text-right">O</th>
                <th className="px-2 py-2.5 text-right">M</th>
                <th className="px-2 py-2.5 text-right">R</th>
                <th className="px-2 py-2.5 text-right">W</th>
                <th className="py-2.5 pl-2 pr-4 text-right sm:pr-5">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {activeInn.bowlers.map((bw) => (
                <tr key={bw.playerId}>
                  <td className="py-2.5 pl-4 pr-2 font-semibold text-[#10243A] sm:pl-5">
                    {bw.name}
                    {(bw.wides > 0 || bw.noBalls > 0) && (
                      <span className="ml-2 text-[10px] font-normal text-[#64748B]">
                        ({bw.wides}wd, {bw.noBalls}nb)
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-score">{bw.overs}</td>
                  <td className="px-2 py-2.5 text-right text-[#64748B] tabular-score">
                    {bw.maidens}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-score">{bw.runsConceded}</td>
                  <td className="px-2 py-2.5 text-right font-bold text-[#087F5B] tabular-score">
                    {bw.wickets}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-medium tabular-score sm:pr-5">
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
          <h3 className="text-sm font-bold text-[#10243A] mb-3">Partnerships</h3>
          {activeInn.partnerships.length === 0 ? (
            <p className="text-xs text-[#64748B]">No partnerships recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {activeInn.partnerships.map((p) => (
                <li key={p.wicketNumber} className="rounded-xl bg-[#F5F7FA] p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#10243A]">
                      {p.batter1Name} &amp; {p.batter2Name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {p.isActive && (
                        <Badge tone="brand" className="text-[9px]">
                          Active
                        </Badge>
                      )}
                      <span className="font-extrabold text-[#087F5B] tabular-score">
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
          <h3 className="text-sm font-bold text-[#10243A] mb-3">Fall of Wickets</h3>
          {activeInn.fallOfWickets.length === 0 ? (
            <p className="text-xs text-[#64748B]">No wickets have fallen yet.</p>
          ) : (
            <ul className="space-y-2">
              {activeInn.fallOfWickets.map((f) => (
                <li
                  key={f.wicketNumber}
                  className="flex items-center justify-between gap-2 rounded-xl bg-red-50/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-extrabold text-[#E53935] tabular-score">
                      {f.wicketNumber}-{f.score}
                    </span>{' '}
                    <span className="font-semibold text-[#10243A]">{f.batterName}</span>
                    <span className="text-[#64748B]"> • {f.dismissalText}</span>
                  </div>
                  <span className="shrink-0 font-semibold text-[#64748B] tabular-score">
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
