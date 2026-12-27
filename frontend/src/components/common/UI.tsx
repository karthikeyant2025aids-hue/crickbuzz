import React from 'react';
import type { BallDTO } from '@krikbuzz/shared';

export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { padded?: boolean; variant?: 'default' | 'ai' }
> = ({ className = '', padded = true, variant = 'default', ...props }) => (
  <div
    className={`rounded-2xl ${variant === 'ai' ? 'broadcast-ai-card' : 'broadcast-card'} ${
      padded ? 'p-4 sm:p-5' : ''
    } ${className}`}
    {...props}
  />
);

export const Badge: React.FC<{
  tone?: 'brand' | 'live' | 'amber' | 'navy' | 'neutral' | 'demo' | 'violet';
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => {
  const styles: Record<string, string> = {
    brand: 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/35',
    live: 'bg-[#FF4D6D]/18 text-[#FF4D6D] border-[#FF4D6D]/45',
    amber: 'bg-[#B6FF3B]/15 text-[#B6FF3B] border-[#B6FF3B]/35',
    violet: 'bg-[#8B5CF6]/20 text-[#C4B5FD] border-[#8B5CF6]/45',
    navy: 'bg-[#1F2E52] text-[#F1F5FF] border-[#A8B5D1]/25',
    demo: 'bg-[#8B5CF6]/18 text-[#C4B5FD] border-[#8B5CF6]/40',
    neutral: 'bg-[#111936] text-[#A8B5D1] border-[#A8B5D1]/20',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const LiveDot: React.FC = () => (
  <span
    className="inline-block h-2 w-2 rounded-full bg-[#FF4D6D] animate-live-pulse"
    aria-hidden="true"
  />
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`skeleton-dark rounded-xl ${className}`} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="broadcast-card flex flex-col items-center justify-center rounded-2xl border-dashed border-[#A8B5D1]/25 px-6 py-10 text-center">
    {icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111936] border border-[#00E5FF]/25 text-[#00E5FF]">
        {icon}
      </div>
    )}
    <h3 className="text-base font-bold text-[#F1F5FF]">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-[#A8B5D1]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ConnectionPill: React.FC<{ status: 'connected' | 'reconnecting' | 'offline' }> = ({
  status,
}) => {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6FF3B]/40 bg-[#B6FF3B]/12 px-2.5 py-1 text-[11px] font-bold text-[#B6FF3B]">
        <span className="h-2 w-2 rounded-full bg-[#B6FF3B]" /> Live Sync
      </span>
    );
  }
  if (status === 'reconnecting') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-2.5 py-1 text-[11px] font-bold text-[#00E5FF]">
        <span className="h-2 w-2 rounded-full bg-[#00E5FF] animate-live-pulse" /> Reconnecting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF4D6D]/45 bg-[#FF4D6D]/15 px-2.5 py-1 text-[11px] font-bold text-[#FF4D6D]">
      <span className="h-2 w-2 rounded-full bg-[#FF4D6D]" /> Offline
    </span>
  );
};

export function getBallChipInfo(ball: BallDTO): { label: string; className: string; title: string } {
  if (ball.isWicket) {
    return {
      label: 'W',
      className: 'bg-[#FF4D6D] text-white border-[#FF4D6D] shadow-[0_0_12px_rgba(255,77,109,0.5)]',
      title: `Wicket! ${ball.dismissedPlayerName || ball.batterName}`,
    };
  }
  if (ball.extraType === 'wide') {
    return {
      label: ball.totalRuns > 1 ? `${ball.totalRuns}WD` : 'WD',
      className: 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40',
      title: `Wide (${ball.totalRuns} extra)`,
    };
  }
  if (ball.extraType === 'no_ball') {
    return {
      label: 'NB',
      className: 'bg-[#8B5CF6]/25 text-[#DDD6FE] border-[#8B5CF6]/50',
      title: `No-ball (${ball.totalRuns} total)`,
    };
  }
  if (ball.extraType === 'bye') {
    return {
      label: `${ball.extras.byes}B`,
      className: 'bg-[#1F2E52] text-[#A8B5D1] border-[#A8B5D1]/30',
      title: `${ball.extras.byes} bye(s)`,
    };
  }
  if (ball.extraType === 'leg_bye') {
    return {
      label: `${ball.extras.legByes}LB`,
      className: 'bg-[#1F2E52] text-[#A8B5D1] border-[#A8B5D1]/30',
      title: `${ball.extras.legByes} leg bye(s)`,
    };
  }
  if (ball.batterRuns === 6) {
    return {
      label: '6',
      className: 'bg-[#B6FF3B] text-[#0B1026] border-[#B6FF3B] shadow-[0_0_12px_rgba(182,255,59,0.45)]',
      title: 'Six!',
    };
  }
  if (ball.batterRuns === 4) {
    return {
      label: '4',
      className: 'bg-[#00E5FF] text-[#0B1026] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.4)]',
      title: 'Four!',
    };
  }
  if (ball.totalRuns === 0) {
    return {
      label: '•',
      className: 'bg-[#111936] text-[#A8B5D1] border-[#A8B5D1]/20',
      title: 'Dot ball',
    };
  }
  return {
    label: String(ball.totalRuns),
    className: 'bg-[#1F2E52] text-[#F1F5FF] border-[#A8B5D1]/30',
    title: `${ball.totalRuns} run(s)`,
  };
}

export const BallChip: React.FC<{ ball: BallDTO; size?: 'sm' | 'md' }> = ({ ball, size = 'md' }) => {
  const info = getBallChipInfo(ball);
  return (
    <span
      title={info.title}
      aria-label={info.title}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-extrabold tabular-score transition-transform ${
        size === 'sm' ? 'h-7 min-w-7 px-1.5 text-[11px]' : 'h-8 min-w-8 px-2 text-xs'
      } ${info.className}`}
    >
      {info.label}
    </span>
  );
};
