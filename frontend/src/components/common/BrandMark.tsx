import React from 'react';

export const BrandMark: React.FC<{ size?: number; showWordmark?: boolean }> = ({
  size = 34,
  showWordmark = true,
}) => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#087F5B" />
      <rect x="20" y="18" width="4" height="30" rx="2" fill="#FFFFFF" opacity="0.94" />
      <rect x="30" y="18" width="4" height="30" rx="2" fill="#FFFFFF" opacity="0.94" />
      <rect x="40" y="18" width="4" height="30" rx="2" fill="#FFFFFF" opacity="0.94" />
      <rect x="19" y="14" width="12" height="3.5" rx="1.75" fill="#F5A623" />
      <rect x="33" y="14" width="12" height="3.5" rx="1.75" fill="#F5A623" />
      <circle cx="43" cy="41" r="10" fill="#E53935" stroke="#FFFFFF" strokeWidth="2.5" />
      <path
        d="M36.5 34.5C40 38 45 43 49.5 47.5"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeDasharray="2 2"
        strokeLinecap="round"
      />
    </svg>
    {showWordmark && (
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-extrabold tracking-tight text-[#10243A]">
          Krikbuzz <span className="text-[#087F5B]">Live</span>
        </span>
        <span className="hidden sm:block text-[10px] font-medium tracking-wide text-[#64748B] mt-0.5">
          Every Ball. Every Fan.
        </span>
      </span>
    )}
  </span>
);
