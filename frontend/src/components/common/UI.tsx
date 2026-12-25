import React from 'react';
import type { BallDTO } from '@krikbuzz/shared';

export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }
> = ({ className = '', padded = true, ...props }) => (
  <div
    className={`rounded-2xl border border-[#E2E8F0] bg-white ${padded ? 'p-4 sm:p-5' : ''} ${className}`}
    {...props}
  />
);

export const Badge: React.FC<{
  tone?: 'brand' | 'live' | 'amber' | 'navy' | 'neutral' | 'demo';
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => {
  const styles: Record<string, string> = {
    brand: 'bg-[#E6F4EF] text-[#087F5B] border-emerald-200',
    live: 'bg-red-50 text-[#E53935] border-red-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    navy: 'bg-[#10243A] text-white border-[#10243A]',
    demo: 'bg-sky-50 text-sky-700 border-sky-200',
    neutral: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const LiveDot: React.FC = () => (
  <span className="inline-block h-2 w-2 rounded-full bg-[#E53935] animate-live-pulse" aria-hidden="true" />
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-10 text-center">
    {icon && (
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#64748B]">
        {icon}
      </div>
    )}
    <h3 className="text-base font-bold text-[#10243A]">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-[#64748B]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ConnectionPill: React.FC<{ status: 'connected' | 'reconnecting' | 'offline' }> = ({
  status,
}) => {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#E6F4EF] px-2.5 py-1 text-xs font-semibold text-[#087F5B]">
        <span className="h-2 w-2 rounded-full bg-[#087F5B]" /> Connected
      </span>
    );
  }
  if (status === 'reconnecting') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
        <span className="h-2 w-2 rounded-full bg-[#F5A623] animate-live-pulse" /> Reconnecting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#E53935]">
      <span className="h-2 w-2 rounded-full bg-[#E53935]" /> Offline
    </span>
  );
};

export function getBallChipInfo(ball: BallDTO): { label: string; className: string; title: string } {
  if (ball.isWicket) {
    return {
      label: 'W',
      className: 'bg-[#E53935] text-white border-[#E53935]',
      title: `Wicket! ${ball.dismissedPlayerName || ball.batterName}`,
    };
  }
  if (ball.extraType === 'wide') {
    return {
      label: ball.totalRuns > 1 ? `${ball.totalRuns}WD` : 'WD',
      className: 'bg-sky-50 text-sky-700 border-sky-200',
      title: `Wide (${ball.totalRuns} extra)`,
    };
  }
  if (ball.extraType === 'no_ball') {
    return {
      label: 'NB',
      className: 'bg-purple-50 text-purple-700 border-purple-200',
      title: `No-ball (${ball.totalRuns} total)`,
    };
  }
  if (ball.extraType === 'bye') {
    return {
      label: `${ball.extras.byes}B`,
      className: 'bg-slate-100 text-slate-700 border-slate-300',
      title: `${ball.extras.byes} bye(s)`,
    };
  }
  if (ball.extraType === 'leg_bye') {
    return {
      label: `${ball.extras.legByes}LB`,
      className: 'bg-slate-100 text-slate-700 border-slate-300',
      title: `${ball.extras.legByes} leg bye(s)`,
    };
  }
  if (ball.batterRuns === 6) {
    return {
      label: '6',
      className: 'bg-[#087F5B] text-white border-[#087F5B]',
      title: 'Six!',
    };
  }
  if (ball.batterRuns === 4) {
    return {
      label: '4',
      className: 'bg-[#F5A623] text-[#10243A] border-[#F5A623]',
      title: 'Four!',
    };
  }
  if (ball.totalRuns === 0) {
    return {
      label: '•',
      className: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
      title: 'Dot ball',
    };
  }
  return {
    label: String(ball.totalRuns),
    className: 'bg-white text-[#10243A] border-[#CBD5E1]',
    title: `${ball.totalRuns} run(s)`,
  };
}

export const BallChip: React.FC<{ ball: BallDTO; size?: 'sm' | 'md' }> = ({ ball, size = 'md' }) => {
  const info = getBallChipInfo(ball);
  return (
    <span
      title={info.title}
      aria-label={info.title}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold tabular-score ${
        size === 'sm' ? 'h-7 min-w-7 px-1.5 text-[11px]' : 'h-8 min-w-8 px-2 text-xs'
      } ${info.className}`}
    >
      {info.label}
    </span>
  );
};
