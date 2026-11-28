import React from 'react';

// The S is drawn like a schedule: two grey strokes for classes and the middle stroke, in coral,
// is the habit slotted between them.
export const LogoMark: React.FC<{ className?: string; animate?: boolean }> = ({
  className = 'w-9 h-9',
  animate = false,
}) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <rect width="48" height="48" rx="13" fill="#14213D" />
    <path
      d="M33 13H19.5a5 5 0 0 0 0 10M28.5 23a5 5 0 0 1 0 10H15"
      fill="none"
      stroke="#AEB7C7"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      className={animate ? 'logo-slot' : undefined}
      d="M19.5 23h9"
      fill="none"
      stroke="#FF6B4A"
      strokeWidth="6"
      strokeLinecap="round"
    />
  </svg>
);

export const Wordmark: React.FC<{ animate?: boolean }> = ({ animate }) => (
  <div className="flex items-center gap-2.5">
    <LogoMark animate={animate} />
    <span className="text-[19px] font-extrabold tracking-[-0.02em] text-ink">Slotted</span>
  </div>
);
