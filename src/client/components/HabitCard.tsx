import React, { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Flame, Pause, Pencil, Play, Plus, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { PlannedBlock } from '../../shared/types.js';
import { getGoogleCalendarUrl } from '../utils/calendar.js';
import { fmtRange } from '../utils/time.js';
import { usePomodoro } from './PomodoroTimer.js';

interface HabitCardProps {
  block: PlannedBlock;
  streak: number;
  isSampleData?: boolean;
  onUpdateProgress: (habitId: string, delta: number) => void;
  onToggleComplete: (habitId: string) => void;
  onEdit?: (habitId: string) => void;
}

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A small burst in the app's own colours, from the card that was finished.
function celebrate(from: HTMLElement | null) {
  if (reduceMotion()) return;
  const r = from?.getBoundingClientRect();
  confetti({
    particleCount: 46,
    spread: 62,
    startVelocity: 28,
    scalar: 0.8,
    ticks: 140,
    colors: ['#FF6B4A', '#14213D', '#FFB4A2', '#AEB7C7'],
    origin: r
      ? { x: (r.left + r.width - 40) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight }
      : { y: 0.7 },
  });
}

export const HabitCard: React.FC<HabitCardProps> = ({
  block,
  streak,
  isSampleData,
  onUpdateProgress,
  onToggleComplete,
  onEdit,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isComplete = block.completed || block.progress >= block.target;
  const [settling, setSettling] = useState(false);
  const wasComplete = useRef(isComplete);

  useEffect(() => {
    if (isComplete && !wasComplete.current) {
      setSettling(true);
      celebrate(cardRef.current);
      const id = setTimeout(() => setSettling(false), 450);
      wasComplete.current = isComplete;
      return () => clearTimeout(id);
    }
    wasComplete.current = isComplete;
  }, [isComplete]);

  const timer = usePomodoro((minutes) => onUpdateProgress(block.habitId, minutes));

  const progressChip =
    block.type === 'count'
      ? `${block.progress}/${block.target}`
      : block.type === 'timer' && block.progress > 0
      ? `${block.progress}m done`
      : null;

  return (
    <div
      ref={cardRef}
      className={`relative rounded-card overflow-hidden ${isComplete ? 'bg-surface/70' : 'bg-surface'} ${
        settling ? 'settle' : ''
      }`}
    >
      {!isComplete && <span className="absolute left-0 top-0 bottom-0 w-1 bg-coral" aria-hidden="true" />}

      <div className="flex items-center gap-3 pl-4 pr-3 py-3">
        {isComplete && block.type !== 'check' && (
          <span className="w-9 h-9 rounded-xl bg-done-soft text-done flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5 check-draw" fill="none" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-[13px] font-semibold ${isComplete ? 'text-ink-faint' : 'text-coral-ink'}`}>
              {fmtRange(block.start, block.end)}
            </span>
            {progressChip && !isComplete && (
              <span className="text-[12px] font-bold text-coral-ink bg-coral-soft rounded-md px-1.5 py-0.5">
                <span key={progressChip} className="tick">
                  {progressChip}
                </span>
              </span>
            )}
            {block.isSqueezed && (
              <span className="text-[12px] font-bold text-ink-soft bg-block rounded-md px-1.5 py-0.5">
                Squeezed to {block.target} {block.unit || 'min'}
              </span>
            )}
          </div>
          <h3
            className={`text-[16px] font-bold leading-snug mt-0.5 ${
              isComplete ? 'line-through text-ink-faint' : 'text-ink'
            }`}
          >
            {block.title}
          </h3>
          {!isComplete && <p className="text-[14px] text-ink-soft leading-snug mt-0.5">{block.reason}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2">
            {(streak > 0 || isSampleData) && (
              <span
                className={`inline-flex items-center gap-1 text-[13px] font-semibold ${
                  isComplete ? 'text-done' : 'text-ink-soft'
                }`}
                title={isSampleData ? 'Sample streak' : 'Habit streak'}
              >
                <Flame className="w-3.5 h-3.5" />
                {streak}-day streak
              </span>
            )}
            <a
              href={getGoogleCalendarUrl(block)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-coral-soft text-coral-ink text-[13px] font-bold px-2.5 min-h-[32px] transition-[background-color,transform] duration-150 hover:bg-coral/20 active:scale-95"
              aria-label={`Set ${block.title} in Google Calendar`}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Set in calendar
            </a>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(block.habitId)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink-soft underline decoration-transparent underline-offset-2 hover:decoration-current transition-[text-decoration-color]"
                aria-label={`Edit ${block.title}`}
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
          </div>
        </div>

        {/* The control matches the habit's type. */}
        {block.type === 'count' && !isComplete && (
          <button
            type="button"
            onClick={() => onUpdateProgress(block.habitId, 1)}
            className="btn-primary min-h-[48px] w-14 px-0 shrink-0"
            aria-label={`Add one to ${block.title}`}
          >
            <Plus className="w-4 h-4" strokeWidth={3} />1
          </button>
        )}

        {block.type === 'timer' && !isComplete && (
          <button
            type="button"
            onClick={timer.toggle}
            className={`${timer.isRunning ? 'btn-quiet' : 'btn-primary'} px-3.5 shrink-0 tabular-nums`}
            aria-label={timer.isRunning ? 'Pause timer' : 'Start timer'}
          >
            {timer.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-ink" />}
            {timer.label}
          </button>
        )}

        {block.type === 'check' && (
          <button
            type="button"
            onClick={() => onToggleComplete(block.habitId)}
            aria-pressed={isComplete}
            aria-label={isComplete ? `Mark ${block.title} not done` : `Mark ${block.title} done`}
            className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-[background-color,transform] duration-150 active:scale-95 ${
              isComplete ? 'bg-done text-white' : 'bg-coral-soft text-coral-ink'
            }`}
          >
            <svg viewBox="0 0 24 24" className={`w-5 h-5 ${isComplete ? 'check-draw' : ''}`} fill="none" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>

      {/* Timer details appear once a sprint has started. */}
      {block.type === 'timer' && timer.started && !isComplete && (
        <div className="pl-4 pr-3 pb-3 rise">
          <div className="h-1.5 rounded-full bg-block overflow-hidden">
            <span
              className="fill-bar linear block h-full bg-coral"
              style={{ transform: `scaleX(${timer.elapsed})` }}
            />
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-[13px] font-semibold text-ink-soft">
              {timer.mode === 'work' ? '25-minute focus sprint' : '5-minute break'} · {block.progress} of {block.target} min
            </span>
            <div className="flex gap-1">
              <button type="button" onClick={timer.reset} className="icon-btn w-9 h-9 bg-canvas" aria-label="Reset timer">
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={timer.logNow}
                className="rounded-xl px-3 h-9 bg-canvas text-[13px] font-bold transition-[background-color] hover:bg-block"
              >
                Log 25 min
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
