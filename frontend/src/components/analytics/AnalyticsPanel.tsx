import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { AnalyticsDTO } from '@krikbuzz/shared';
import { Card, EmptyState, Skeleton } from '../common/UI';

const tooltipStyle = {
  backgroundColor: '#111936',
  border: '1px solid rgba(0, 229, 255, 0.35)',
  borderRadius: '12px',
  color: '#F1F5FF',
  fontSize: '12px',
};

export const AnalyticsPanel: React.FC<{ analytics: AnalyticsDTO | null; loading?: boolean }> = ({
  analytics,
  loading,
}) => {
  if (loading && !analytics) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <Skeleton className="h-56 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  if (!analytics || analytics.runsPerOver.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="Not enough ball data for analytics"
        description="Run rate, momentum, and boundary distribution charts will appear once ball-by-ball deliveries are recorded."
      />
    );
  }

  return (
    <div className="space-y-4">
      {analytics.winEstimate.available && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-bold text-[#F1F5FF]">Chase Estimate (Model)</h3>
            <span className="text-[11px] text-[#A8B5D1]">{analytics.winEstimate.disclaimer}</span>
          </div>
          <div className="flex items-center justify-between text-xs font-extrabold mb-1.5 tabular-score">
            <span className="text-[#00E5FF]">
              {analytics.winEstimate.team1Short} {analytics.winEstimate.team1Chance}%
            </span>
            <span className="text-[#B6FF3B]">
              {analytics.winEstimate.team2Short} {analytics.winEstimate.team2Chance}%
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#111936] border border-white/10">
            <div
              className="bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] transition-all"
              style={{ width: `${analytics.winEstimate.team1Chance ?? 50}%` }}
            />
            <div
              className="bg-[#B6FF3B] transition-all"
              style={{ width: `${analytics.winEstimate.team2Chance ?? 50}%` }}
            />
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-3">Runs per Over</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.runsPerOver}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,181,209,0.14)" />
                <XAxis dataKey="over" tick={{ fontSize: 11, fill: '#A8B5D1' }} />
                <YAxis tick={{ fontSize: 11, fill: '#A8B5D1' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="runs" fill="#00E5FF" radius={[6, 6, 0, 0]} name="Runs" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-3">Cumulative Score Progression</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.runsPerOver}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,181,209,0.14)" />
                <XAxis dataKey="over" tick={{ fontSize: 11, fill: '#A8B5D1' }} />
                <YAxis tick={{ fontSize: 11, fill: '#A8B5D1' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="cumulativeRuns"
                  stroke="#B6FF3B"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#B6FF3B' }}
                  name="Total Runs"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-1">Match Momentum Index</h3>
          <p className="text-[11px] text-[#A8B5D1] mb-3">
            Descriptive index from last-3-over run rate minus wickets lost.
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.momentum}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,181,209,0.14)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#A8B5D1' }} />
                <YAxis tick={{ fontSize: 11, fill: '#A8B5D1' }} />
                <ReferenceLine y={0} stroke="rgba(168,181,209,0.35)" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="momentumScore"
                  stroke="#8B5CF6"
                  strokeWidth={2.5}
                  dot={false}
                  name="Momentum"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold text-[#F1F5FF] mb-3">Scoring Breakdown by Innings</h3>
          <div className="space-y-3">
            {analytics.boundaryDistribution.map((bd) => (
              <div key={bd.innings} className="rounded-xl border border-white/10 bg-[#111936] p-3">
                <p className="text-xs font-bold text-[#00E5FF] mb-2">
                  Innings {bd.innings} — {bd.teamShort}
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 text-center tabular-score">
                  {[
                    ['Dots', bd.dots, '#A8B5D1'],
                    ['1s', bd.ones, '#F1F5FF'],
                    ['2s', bd.twos, '#F1F5FF'],
                    ['3s', bd.threes, '#F1F5FF'],
                    ['4s', bd.fours, '#00E5FF'],
                    ['6s', bd.sixes, '#B6FF3B'],
                    ['Ext', bd.extras, '#8B5CF6'],
                  ].map(([lbl, val, col]) => (
                    <div
                      key={String(lbl)}
                      className="rounded-lg border border-white/10 bg-[#182440] p-1.5"
                    >
                      <p className="text-[10px] font-semibold text-[#A8B5D1]">{lbl}</p>
                      <p className="text-sm font-extrabold" style={{ color: String(col) }}>
                        {val}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
