import React from 'react';

export const Footer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <footer className={`text-[16px] text-ink-soft leading-relaxed max-w-[62ch] ${className}`}>
    How it works: Gemini reads your schedule and plans your habits around it. Your plan stays on this
    device; there is no account and no database.
  </footer>
);
