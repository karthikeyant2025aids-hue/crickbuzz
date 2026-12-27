import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Lock, Trophy, Zap } from 'lucide-react';
import type { MatchDTO, PredictionBucket } from '@krikbuzz/shared';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { predictionService } from '../../services/feature.services';
import { Badge, Card } from '../common/UI';

const BUCKETS: { value: PredictionBucket; label: string; desc: string }[] = [
  { value: '0-5', label: '0–5 Runs', desc: 'Tight over or wicket' },
  { value: '6-10', label: '6–10 Runs', desc: 'Steady scoring over' },
  { value: '11+', label: '11+ Runs', desc: 'Big boundary over' },
];

export const PredictionPanel: React.FC<{ match: MatchDTO }> = ({ match }) => {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<PredictionBucket | null>(null);

  const targetInnings = match.predictionAvailability.targetInnings ?? match.currentInnings;
  const targetOver = match.predictionAvailability.targetOver ?? 1;
  const displayOver = targetOver + 1;

  const { data: myPredictions = [] } = useQuery({
    queryKey: ['predictions', 'me', match.id],
    queryFn: () => predictionService.getMine(match.id),
    enabled: Boolean(user),
    refetchInterval: 10_000,
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ['leaderboard', match.id],
    queryFn: () => predictionService.getMatchLeaderboard(match.id),
    refetchInterval: 12_000,
  });

  const existingForTarget = myPredictions.find(
    (p) => p.cycle === match.currentCycle && p.innings === targetInnings && p.over === targetOver
  );

  const submitMut = useMutation({
    mutationFn: (bucket: PredictionBucket) =>
      predictionService.submit(match.id, {
        innings: targetInnings,
        over: targetOver,
        bucket,
      }),
    onSuccess: () => {
      toast.push(`Prediction locked in for Over ${displayOver}!`, 'success');
      setSelected(null);
      void qc.invalidateQueries({ queryKey: ['predictions', 'me', match.id] });
    },
    onError: (err) => {
      toast.push(extractApiError(err, 'Could not submit prediction'), 'error');
    },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#F1F5FF]">Next-Over Prediction</h3>
                <Badge tone="amber">Points Only</Badge>
              </div>
              <p className="mt-1 text-xs text-[#A8B5D1]">
                Exact: <strong className="text-[#B6FF3B]">+10 pts</strong> • Adjacent:{' '}
                <strong className="text-[#00E5FF]">+3 pts</strong> • Non-adjacent: 0 pts (extras
                included; locks on 1st ball incl. wide/no-ball)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {match.currentScore && (
                <Badge tone="navy">Now: {match.currentScore.overs} ov</Badge>
              )}
              {match.predictionAvailability.enabled && (
                <Badge tone="brand">
                  Target: Inn {targetInnings}, Over {displayOver}
                </Badge>
              )}
            </div>
          </div>

          {!match.predictionAvailability.enabled ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111936] p-4 text-sm text-[#A8B5D1]">
              <Lock className="h-5 w-5 shrink-0 text-[#8B5CF6]" />
              <span>
                {match.predictionAvailability.reason ||
                  'Predictions are currently closed for this match.'}
              </span>
            </div>
          ) : !user ? (
            <div className="rounded-xl border border-dashed border-[#00E5FF]/35 bg-[#111936] p-6 text-center">
              <Zap className="mx-auto h-7 w-7 text-[#B6FF3B]" />
              <p className="mt-2 text-sm font-bold text-[#F1F5FF]">
                Sign in to predict Over {displayOver}
              </p>
              <p className="mt-1 text-xs text-[#A8B5D1]">
                Earn leaderboard points and unlock achievements — free points only, no real money.
              </p>
              <Link
                to="/login"
                className="btn-primary-cyan mt-4 inline-flex rounded-xl px-5 py-2 text-sm"
              >
                Log in to Play
              </Link>
            </div>
          ) : existingForTarget ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#B6FF3B]/40 bg-[#B6FF3B]/10 p-4">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#B6FF3B]" />
              <div>
                <p className="text-sm font-bold text-[#F1F5FF]">
                  Submitted: <span className="text-[#B6FF3B]">{existingForTarget.bucket} runs</span>{' '}
                  for Innings {targetInnings}, Over {displayOver}
                </p>
                <p className="text-xs text-[#A8B5D1]">
                  Status: {existingForTarget.status.toUpperCase()} — locks automatically at the
                  first delivery of Over {displayOver}.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {BUCKETS.map((b) => {
                  const active = selected === b.value;
                  return (
                    <button
                      key={b.value}
                      type="button"
                      onClick={() => setSelected(b.value)}
                      className={`rounded-2xl border-2 p-4 text-left transition ${
                        active
                          ? 'border-[#00E5FF] bg-[#00E5FF]/15 shadow-[0_0_20px_-6px_rgba(0,229,255,0.5)]'
                          : 'border-[#A8B5D1]/20 bg-[#111936] hover:border-[#00E5FF]/45'
                      }`}
                    >
                      <p className="text-lg font-extrabold text-[#F1F5FF] tabular-score">
                        {b.label}
                      </p>
                      <p className="mt-1 text-xs text-[#A8B5D1]">{b.desc}</p>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={!selected || submitMut.isPending}
                onClick={() => selected && submitMut.mutate(selected)}
                className="btn-primary-cyan w-full sm:w-auto rounded-xl px-6 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitMut.isPending ? 'Submitting...' : `Submit Prediction for Over ${displayOver}`}
              </button>
            </div>
          )}
        </Card>

        {/* My Prediction History */}
        {user && (
          <Card>
            <h4 className="text-sm font-bold text-[#F1F5FF] mb-3">Your Match Predictions</h4>
            {myPredictions.length === 0 ? (
              <p className="text-xs text-[#A8B5D1]">
                No predictions placed for this match yet. Pick a bucket above!
              </p>
            ) : (
              <ul className="divide-y divide-[#A8B5D1]/12">
                {myPredictions.slice(0, 12).map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-bold text-[#F1F5FF]">
                        Inn {p.innings}, Over {p.displayOver}
                      </span>{' '}
                      <span className="text-[#A8B5D1]">
                        (Cycle {p.cycle}) • Pick:{' '}
                        <strong className="text-[#00E5FF]">{p.bucket}</strong>
                      </span>
                      {p.status === 'scored' && p.actualBucket && (
                        <span className="ml-2 text-[#A8B5D1]">
                          • Actual: <strong className="text-[#F1F5FF]">{p.actualRuns}</strong> (
                          {p.actualBucket})
                        </span>
                      )}
                    </div>
                    <Badge
                      tone={
                        p.points === 10
                          ? 'amber'
                          : p.points === 3
                            ? 'brand'
                            : p.status === 'locked'
                              ? 'violet'
                              : 'neutral'
                      }
                    >
                      {p.status === 'scored' ? `+${p.points} pts` : p.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      {/* Match Leaderboard Preview */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#F1F5FF]">
            <Trophy className="h-4 w-4 text-[#B6FF3B]" /> Match Rankings
          </h4>
          <Link to="/leaderboard" className="text-xs font-bold text-[#00E5FF] hover:underline">
            Full Table
          </Link>
        </div>
        {leaderboard.length === 0 ? (
          <p className="text-xs text-[#A8B5D1]">Be the first to score points in this match!</p>
        ) : (
          <ul className="space-y-2">
            {leaderboard.slice(0, 8).map((entry) => (
              <li
                key={entry.userId}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111936] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      entry.rank === 1
                        ? 'bg-[#B6FF3B] text-[#0B1026]'
                        : 'bg-[#1F2E52] text-[#F1F5FF]'
                    }`}
                  >
                    {entry.rank}
                  </span>
                  <span className="truncate font-semibold text-[#F1F5FF]">{entry.name}</span>
                </div>
                <span className="shrink-0 font-extrabold text-[#B6FF3B] tabular-score">
                  {entry.totalPoints} pts
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};
