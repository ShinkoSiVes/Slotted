import React, { useEffect, useRef, useState } from 'react';
import { CalendarArrowDown, Flame, MoreHorizontal, Plus, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { DayState } from '../../shared/types.js';
import { LogoMark } from './Logo.js';
import { Timeline } from './Timeline.js';
import { Footer } from './Footer.js';
import { downloadICS } from '../utils/calendar.js';
import { todayLabel } from '../utils/time.js';

interface TodayProps {
  day: DayState;
  isSample: boolean;
  account: React.ReactNode;
  // Classes saved for the whole week, so a day without classes can say so.
  scheduleCount?: number;
  onSomethingCameUp: () => void;
  onNewPlan: () => void;
  onReset: () => void;
  onUpdateProgress: (habitId: string, delta: number) => void;
  onToggleComplete: (habitId: string) => void;
  onAddHabit?: () => void;
  onEditHabit?: (habitId: string) => void;
}

const plannerName = (day: DayState, isSample: boolean) =>
  isSample ? 'Sample day' : day.plannedBy === 'gemini' ? 'Planned by Gemini' : 'Backup planner';

const Menu: React.FC<{ onNewPlan: () => void; onReset: () => void; isSample: boolean }> = ({ onNewPlan, onReset, isSample }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && ref.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="icon-btn"
        aria-label="More options"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
      {open && (
        <div role="menu" className="menu-in absolute right-0 top-12 z-40 w-52 rounded-card bg-surface shadow-pop p-1.5">
          <button
            type="button"
            role="menuitem"
            className="w-full flex items-center gap-2.5 rounded-xl px-3 min-h-[44px] text-[15px] font-semibold hover:bg-canvas"
            onClick={() => {
              setOpen(false);
              onNewPlan();
            }}
          >
            <Sparkles className="w-4 h-4" /> Change my setup
          </button>
          <button
            type="button"
            role="menuitem"
            className="w-full flex items-center gap-2.5 rounded-xl px-3 min-h-[44px] text-[15px] font-semibold text-coral-ink hover:bg-canvas"
            onClick={() => {
              setOpen(false);
              onReset();
            }}
          >
            <RotateCcw className="w-4 h-4" /> {isSample ? 'Leave the sample day' : "Clear today's plan"}
          </button>
        </div>
      )}
    </div>
  );
};

const Progress: React.FC<{ day: DayState; isSample: boolean }> = ({ day, isSample }) => {
  const total = day.plan.length;
  const done = day.plan.filter((p) => p.completed || p.progress >= p.target).length;
  return (
    <section className="bg-surface rounded-[20px] p-5" aria-label="Today's progress">
      <h2 className="text-[18px] font-bold">Today's progress</h2>
      <div className="grid grid-cols-2 gap-2.5 mt-3">
        <div className="bg-canvas rounded-card px-3.5 py-3">
          <div className="text-[13px] text-ink-soft">Habits done</div>
          <div className="text-[22px] font-extrabold tracking-[-0.02em] tabular-nums">
            <span key={done} className="tick">{done}</span> of {total}
          </div>
        </div>
        <div className="bg-canvas rounded-card px-3.5 py-3">
          <div className="text-[13px] text-ink-soft">Overall streak</div>
          <div className="text-[22px] font-extrabold tracking-[-0.02em] tabular-nums">
            {day.overallStreak} {day.overallStreak === 1 ? 'day' : 'days'}
          </div>
        </div>
      </div>
      <div className="h-2 rounded-full bg-block overflow-hidden mt-4">
        <span
          className="fill-bar block h-full bg-coral"
          style={{ transform: `scaleX(${total ? done / total : 0})` }}
        />
      </div>
      <p className="text-[14px] text-ink-soft mt-2">
        {done === total && total > 0
          ? 'Everything is done for today.'
          : `${total - done} ${total - done === 1 ? 'habit' : 'habits'} still slotted for later today.`}
        {isSample && ' Streaks here are sample numbers.'}
      </p>
    </section>
  );
};

const Streaks: React.FC<{ day: DayState }> = ({ day }) => (
  <section className="bg-surface rounded-[20px] p-5" aria-label="Habit streaks">
    <h2 className="text-[18px] font-bold">Habit streaks</h2>
    <ul className="mt-2">
      {day.habits.map((h) => (
        <li key={h.id} className="flex items-center justify-between py-2 text-[15px]">
          <span className="truncate pr-3">{h.title}</span>
          <span className="inline-flex items-center gap-1 text-[13px] font-bold text-coral-ink bg-coral-soft rounded-md px-2 py-0.5 shrink-0">
            <Flame className="w-3.5 h-3.5" />
            {h.streak}d
          </span>
        </li>
      ))}
    </ul>
  </section>
);

export const Today: React.FC<TodayProps> = ({
  day,
  isSample,
  account,
  scheduleCount = 0,
  onSomethingCameUp,
  onNewPlan,
  onReset,
  onUpdateProgress,
  onToggleComplete,
  onAddHabit,
  onEditHabit,
}) => {
  const actions = (
    <>
      <button type="button" onClick={onSomethingCameUp} className="btn-primary flex-[1.3] lg:flex-1 px-3 whitespace-nowrap">
        <Zap className="w-4 h-4" /> Something came up?
      </button>
      <button
        type="button"
        onClick={() => downloadICS(day.plan)}
        disabled={day.plan.length === 0}
        className="btn-quiet flex-1 px-3 whitespace-nowrap"
        title="Download a calendar file with 10-minute reminders"
      >
        <CalendarArrowDown className="w-4 h-4 hidden min-[400px]:block lg:block" /> Add to calendar
      </button>
    </>
  );

  return (
    <div className="min-h-[100dvh] max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10">
      <header className="sticky top-0 z-20 bg-canvas flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-5 pb-4">
        <div className="flex items-center gap-3 min-w-0 rise">
          <LogoMark className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[28px] leading-none font-extrabold tracking-[-0.03em]">Today</h1>
            <p className="hidden sm:block text-[14px] text-ink-soft mt-1 leading-snug">
              {todayLabel()} · {plannerName(day, isSample)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 rise" style={{ ['--i' as string]: 1 }}>
          {(day.overallStreak > 0 || isSample) && (
            <span
              className="inline-flex items-center gap-1.5 bg-surface rounded-xl px-3 h-11 text-[14px] font-bold"
              title={isSample ? 'Sample streak' : 'Days in a row you met your habits'}
            >
              <Flame className="w-4 h-4 text-coral" />
              <span className="tabular-nums">{day.overallStreak}-day</span>
              <span className="hidden sm:inline">streak</span>
            </span>
          )}
          {account}
          <Menu onNewPlan={onNewPlan} onReset={onReset} isSample={isSample} />
        </div>
        <p className="sm:hidden basis-full text-[14px] text-ink-soft leading-snug rise">
          {todayLabel()} · {plannerName(day, isSample)}
        </p>
      </header>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start pb-32 lg:pb-12">
        <main>
          {!isSample && scheduleCount > 0 && !day.fixedBlocks.some((b) => !b.id.startsWith('surprise')) && (
            <p className="bg-surface rounded-card px-4 py-3 mb-3 text-[15px] text-ink-soft rise">
              No classes today. Your other {scheduleCount === 1 ? 'class is' : `${scheduleCount} classes are`} saved and will show on their days.
            </p>
          )}
          <Timeline
            wakeTime={day.wakeTime}
            sleepTime={day.sleepTime}
            fixedBlocks={day.fixedBlocks}
            habits={day.habits}
            plan={day.plan}
            isSampleData={isSample}
            onUpdateProgress={onUpdateProgress}
            onToggleComplete={onToggleComplete}
            onEdit={onEditHabit}
          />
          {onAddHabit && (
            <button type="button" onClick={onAddHabit} className="btn-secondary w-full mt-3">
              <Plus className="w-4 h-4" /> Add a habit
            </button>
          )}
          <Footer className="mt-8 lg:hidden" />
        </main>

        <aside className="hidden lg:flex flex-col gap-4 sticky top-[96px] rise" style={{ ['--i' as string]: 3 }}>
          <Progress day={day} isSample={isSample} />
          <section className="bg-surface rounded-[20px] p-5 flex flex-col gap-2.5">{actions}</section>
          <Streaks day={day} />
          <Footer />
        </aside>
      </div>

      {/* Phones: the two actions stay under the thumb. */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-surface shadow-float px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="flex gap-2.5 max-w-[640px] mx-auto">{actions}</div>
      </div>
    </div>
  );
};
