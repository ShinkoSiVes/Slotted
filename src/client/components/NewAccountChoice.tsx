import React, { useEffect, useRef } from 'react';
import { CloudUpload, RotateCcw } from 'lucide-react';
import { SavedData } from '../utils/storage.js';

interface NewAccountChoiceProps {
  data: SavedData;
  name?: string | null;
  onChoose: (keep: boolean) => void;
}

// Shown once, right after signing in to a new account on a device that already has a schedule.
export const NewAccountChoice: React.FC<NewAccountChoiceProps> = ({ data, name, onChoose }) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  const classes = data.schedule.length;
  const habits = data.setup?.habits.length || 0;
  const parts = [
    classes ? `${classes} ${classes === 1 ? 'class' : 'classes'}` : '',
    habits ? `${habits} ${habits === 1 ? 'habit' : 'habits'}` : '',
    data.day ? "today's plan" : '',
  ].filter(Boolean);
  const summary = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40 backdrop-in" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-account-title"
        className="relative w-full max-w-[440px] bg-surface rounded-[20px] shadow-pop p-5 screen-in"
      >
        <h2 ref={headingRef} tabIndex={-1} id="new-account-title" className="text-[22px] font-extrabold tracking-[-0.02em] outline-none">
          Welcome{name ? `, ${name.split(' ')[0]}` : ''}! Your account is new.
        </h2>
        <p className="text-[15px] text-ink-soft mt-2">
          This device already has a schedule{summary ? ` (${summary})` : ''}. What should your account start with?
        </p>
        <div className="flex flex-col gap-2.5 mt-5">
          <button type="button" className="btn-primary w-full" onClick={() => onChoose(true)}>
            <CloudUpload className="w-4 h-4" /> Save my current schedule
          </button>
          <button type="button" className="btn-quiet w-full" onClick={() => onChoose(false)}>
            <RotateCcw className="w-4 h-4" /> Start a fresh schedule
          </button>
        </div>
        <p className="text-[13px] text-ink-soft mt-3">
          Starting fresh clears the schedule on this device too. Either way, you can change your setup later.
        </p>
      </div>
    </div>
  );
};
