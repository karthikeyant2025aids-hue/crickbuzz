import React from 'react';

export const BrandMark: React.FC<{ size?: number; showWordmark?: boolean }> = ({
  size = 36,
  showWordmark = true,
}) => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_0_12px_rgba(0,229,255,0.35)]"
    >
      <defs>
        <linearGradient id="kbzBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00E5FF" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#kbzBg)" />
      <rect x="4" y="4" width="56" height="56" rx="13" fill="#0B1026" fillOpacity="0.88" />
      <rect x="20" y="19" width="4" height="29" rx="2" fill="#F1F5FF" />
      <rect x="30" y="19" width="4" height="29" rx="2" fill="#F1F5FF" />
      <rect x="40" y="19" width="4" height="29" rx="2" fill="#F1F5FF" />
      <rect x="19" y="14.5" width="12" height="3.5" rx="1.75" fill="#B6FF3B" />
      <rect x="33" y="14.5" width="12" height="3.5" rx="1.75" fill="#B6FF3B" />
      <circle cx="43.5" cy="41.5" r="9.5" fill="#FF4D6D" stroke="#0B1026" strokeWidth="2.5" />
      <path
        d="M37 35C40.5 38.5 45.5 43.5 50 48"
        stroke="#F1F5FF"
        strokeWidth="1.5"
        strokeDasharray="2 2"
        strokeLinecap="round"
      />
    </svg>
    {showWordmark && (
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-extrabold tracking-tight text-[#F1F5FF]">
          Krikbuzz{' '}
          <span className="bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] bg-clip-text text-transparent">
            Live
          </span>
        </span>
        <span className="hidden sm:block text-[10px] font-semibold tracking-wider uppercase text-[#A8B5D1] mt-0.5">
          Broadcast Centre
        </span>
      </span>
    )}
  </span>
);
