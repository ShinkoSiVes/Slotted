import React, { useState } from 'react';
import { Flame, LoaderCircle, Pencil, Plus, SlidersHorizontal } from 'lucide-react';
import { FixedBlock, QuizAnswers } from '../../shared/types.js';
import { LogoMark } from './Logo.js';
import { Footer } from './Footer.js';
import { fmtRange, todayLabel } from '../utils/time.js';

interface NewDayProps {
  setup: QuizAnswers;
  classesToday: FixedBlock[];
  overallStreak: number;
  account: React.ReactNode;
  onPlan: () => Promise<void>;
  onChangeSetup: () => void;
  onAddHabit: () => void;
  onEditHabit: (habitId: string) => void;
}

// A returning person on a new day: their setup is saved, so planning today is one tap.
export const NewDay: React.FC<NewDayProps> = ({ setup, classesToday, overallStreak, account, onPlan, onChangeSetup, onAddHabit, onEditHabit }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = async () => {
    setBusy(true);
    setError(null);
    try {
      await onPlan();
    } catch (err: any) {
      setError(err?.message || "Couldn't plan your day. Try again.");
      setBusy(false);
    }
  };

  const sorted = [...classesToday].sort((a, b) => a.start.localeCompare(b.start));

  return (
    <div className="min-h-[100dvh] max-w-[640px] mx-auto px-4 sm:px-6 flex flex-col">
      <header className="relative z-20 flex items-center justify-between gap-3 pt-5 pb-4">
        <div className="flex items-center gap-3 rise">
          <LogoMark className="w-10 h-10 shrink-0" />
          <div>
            <h1 className="text-[28px] leading-none font-extrabold tracking-[-0.03em]">Today</h1>
            <p className="text-[14px] text-ink-soft mt-1">{todayLabel()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rise" style={{ ['--i' as string]: 1 }}>
          {overallStreak > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-surface rounded-xl px-3 h-11 text-[14px] font-bold">
              <Flame className="w-4 h-4 text-coral" />
              {overallStreak}-day
            </span>
          )}
          {account}
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-4 pb-10">
        <section className="bg-surface rounded-[20px] p-5 rise" style={{ ['--i' as string]: 2 }}>
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">A new day. Ready to slot it?</h2>
          <p className="text-[15px] text-ink-soft mt-1">
            Slotted will fit your {setup.habits.length} {setup.habits.length === 1 ? 'habit' : 'habits'} around{' '}
            {sorted.length === 0 ? "a day with no classes. Your week's classes are saved and show on their days." : `today's ${sorted.length === 1 ? 'class' : `${sorted.length} classes`}.`}
          </p>

          {sorted.length > 0 && (
            <ul className="flex flex-col gap-2 mt-4">
              {sorted.map((b) => (
                <li key={b.id} className="rounded-card bg-block px-4 py-3">
                  <div className="text-[13px] text-ink-soft">{fmtRange(b.start, b.end)}</div>
                  <div className="text-[15px] font-semibold">{b.title}</div>
                </li>
              ))}
            </ul>
          )}

          <ul className="flex flex-wrap gap-2 mt-4" aria-label="Your habits">
            {setup.habits.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => onEditHabit(h.id)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold bg-coral-soft text-coral-ink rounded-lg px-2.5 min-h-[36px] hover:bg-coral/20 transition-colors"
                  aria-label={`Edit ${h.title}`}
                >
                  {h.title}
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={onAddHabit}
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold bg-canvas text-ink rounded-lg px-2.5 min-h-[36px] hover:bg-block transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add a habit
              </button>
            </li>
          </ul>

          {error && (
            <p role="alert" className="mt-4 text-[14px] text-coral-ink bg-coral-soft rounded-xl px-3 py-2.5">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 mt-5">
            <button type="button" onClick={plan} disabled={busy} className="btn-primary flex-1">
              {busy ? (
                <>
                  <LoaderCircle className="w-4 h-4 animate-spin" /> Planning your day…
                </>
              ) : (
                'Plan today'
              )}
            </button>
            <button type="button" onClick={onChangeSetup} disabled={busy} className="btn-quiet">
              <SlidersHorizontal className="w-4 h-4" /> Change my setup
            </button>
          </div>
        </section>
        <Footer className="mt-4" />
      </main>
    </div>
  );
};
