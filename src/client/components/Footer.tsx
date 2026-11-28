import React from 'react';

export const Footer: React.FC<{ className?: string }> = ({ className = '' }) => (
  <footer className={`text-[16px] text-ink-soft leading-relaxed max-w-[62ch] ${className}`}>
    How it works: Gemini reads your schedule and plans your habits around it. Without signing in, your plan
    stays on this device; signed in, it is saved to your account. <a className="underline underline-offset-2" href="/privacy">Privacy</a>
  </footer>
);
