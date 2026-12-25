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
import { Card, EmptyState } from '../common/UI';

export const AnalyticsPanel: React.FC<{ analytics: AnalyticsDTO | null; loading?: boolean }> = ({
  analytics,
  loading,
}) => {
  if (loading && !analytics) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <div className="h-56 animate-pulse rounded-xl bg-slate-100" />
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
        description="Run rate, momentum, and boundary distribution charts will appear once deliveries are recorded."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Heuristic Win Estimate */}
      {analytics.winEstimate.available && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-bold text-[#10243A]">Chase Estimate (Model)</h3>
            <span className="text-[11px] text-[#64748B]">{analytics.winEstimate.disclaimer}</span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold mb-1.5 tabular-score">
            <span className="text-[#087F5B]">
              {analytics.winEstimate.team1Short} {analytics.winEstimate.team1Chance}%
            </span>
            <span className="text-[#10243A]">
              {analytics.winEstimate.team2Short} {analytics.winEstimate.team2Chance}%
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-[#087F5B] transition-all"
              style={{ width: `${analytics.winEstimate.team1Chance ?? 50}%` }}
            />
            <div
              className="bg-[#10243A] transition-all"
              style={{ width: `${analytics.winEstimate.team2Chance ?? 50}%` }}
            />
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Runs per Over */}
        <Card>
          <h3 className="text-sm font-bold text-[#10243A] mb-3">Runs per Over</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.runsPerOver}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="over" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="runs" fill="#087F5B" radius={[6, 6, 0, 0]} name="Runs" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Cumulative Runs */}
        <Card>
          <h3 className="text-sm font-bold text-[#10243A] mb-3">Cumulative Score Progression</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.runsPerOver}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="over" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="cumulativeRuns"
                  stroke="#10243A"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  name="Total Runs"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Momentum Index */}
        <Card>
          <h3 className="text-sm font-bold text-[#10243A] mb-1">Match Momentum Index</h3>
          <p className="text-[11px] text-[#64748B] mb-3">
            Descriptive index from last-3-over run rate minus wickets lost.
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.momentum}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <ReferenceLine y={0} stroke="#CBD5E1" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="momentumScore"
                  stroke="#F5A623"
                  strokeWidth={2.5}
                  dot={false}
                  name="Momentum"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Boundary Distribution */}
        <Card>
          <h3 className="text-sm font-bold text-[#10243A] mb-3">Scoring Breakdown by Innings</h3>
          <div className="space-y-3">
            {analytics.boundaryDistribution.map((bd) => (
              <div key={bd.innings} className="rounded-xl bg-[#F5F7FA] p-3">
                <p className="text-xs font-bold text-[#10243A] mb-2">
                  Innings {bd.innings} — {bd.teamShort}
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 text-center tabular-score">
                  {[
                    ['Dots', bd.dots],
                    ['1s', bd.ones],
                    ['2s', bd.twos],
                    ['3s', bd.threes],
                    ['4s', bd.fours],
                    ['6s', bd.sixes],
                    ['Ext', bd.extras],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)} className="rounded-lg bg-white border border-[#E2E8F0] p-1.5">
                      <p className="text-[10px] font-semibold text-[#64748B]">{lbl}</p>
                      <p className="text-sm font-extrabold text-[#10243A]">{val}</p>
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
