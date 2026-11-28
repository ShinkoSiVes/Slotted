import React, { useState } from 'react';
import { LoaderCircle, Trash2 } from 'lucide-react';
import { Habit, HabitType, TimeOfDay } from '../../shared/types.js';
import { Sheet } from './Sheet.js';

interface HabitSheetProps {
  // The habit being edited, or nothing to add a new one.
  habit?: Habit | null;
  onSave: (habit: Habit) => Promise<string | void>;
  onRemove?: (habit: Habit) => void;
  onClose: () => void;
}

const TYPES: { id: HabitType; label: string; hint: string }[] = [
  { id: 'count', label: 'Count', hint: 'Tap +1 toward a number, like 3 chess puzzles.' },
  { id: 'timer', label: 'Timer', hint: 'Minutes, with a built-in 25-minute timer.' },
  { id: 'check', label: 'Check', hint: 'Done in one tap.' },
];

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' },
];

const defaults = (type: HabitType) =>
  type === 'timer'
    ? { target: 25, unit: 'mins', estimatedMinutes: 25 }
    : type === 'count'
    ? { target: 3, unit: 'times', estimatedMinutes: 15 }
    : { target: 1, unit: 'session', estimatedMinutes: 20 };

export const HabitSheet: React.FC<HabitSheetProps> = ({ habit, onSave, onRemove, onClose }) => {
  const editing = !!habit;
  const [draft, setDraft] = useState<Habit>(
    () =>
      habit || {
        id: `h-${Date.now()}`,
        title: '',
        type: 'check',
        ...defaults('check'),
        preferredTime: 'afternoon',
        progress: 0,
        completed: false,
        streak: 0,
      }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Habit>) => setDraft((d) => ({ ...d, ...patch }));

  const save = async () => {
    const title = draft.title.trim();
    if (!title) {
      setError('Give the habit a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const problem = await onSave({
        ...draft,
        title,
        // Timers block out their target length; other habits keep their usual duration.
        estimatedMinutes: draft.type === 'timer' ? Math.min(Math.max(draft.target, 5), 180) : draft.estimatedMinutes,
      });
      if (problem) setError(problem);
    } catch (err: any) {
      setError(err?.message || "Couldn't save the habit. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={editing ? 'Edit habit' : 'Add a habit'}
      subtitle={editing ? 'Changes apply to today and every day after.' : 'It is saved to your setup and fitted into a free gap today.'}
      onBack={onClose}
      footer={
        <div className="flex gap-2.5">
          {editing && onRemove && (
            <button
              type="button"
              className="btn-quiet text-coral-ink"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Remove "${habit!.title}"? Its streak is removed too.`)) onRemove(habit!);
              }}
            >
              <Trash2 className="w-4 h-4" /> Remove
            </button>
          )}
          <button type="button" className="btn-primary flex-1" disabled={busy} onClick={save}>
            {busy ? (
              <>
                <LoaderCircle className="w-4 h-4 animate-spin" /> {editing ? 'Saving…' : 'Finding a gap…'}
              </>
            ) : editing ? (
              'Save changes'
            ) : (
              'Add habit'
            )}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 rise">
        <label className="bg-surface rounded-[20px] p-4 block">
          <span className="block text-[15px] font-bold mb-2">Name</span>
          <input
            value={draft.title}
            maxLength={60}
            placeholder="Like 20 minutes of guitar"
            onChange={(e) => set({ title: e.target.value })}
            className="field font-semibold"
          />
        </label>

        <section className="bg-surface rounded-[20px] p-4">
          <h3 className="text-[15px] font-bold mb-2">How it's tracked</h3>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="How it's tracked">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={draft.type === t.id}
                className="choice"
                onClick={() => set({ type: t.id, ...defaults(t.id) })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="text-[14px] text-ink-soft mt-2">{TYPES.find((t) => t.id === draft.type)?.hint}</p>
          {draft.type !== 'check' && (
            <div className="flex items-center gap-2 mt-3">
              <label className="text-[14px] text-ink-soft" htmlFor="habit-target">
                Target
              </label>
              <input
                id="habit-target"
                type="number"
                min={1}
                max={draft.type === 'timer' ? 180 : 100}
                value={draft.target}
                onChange={(e) => set({ target: Math.max(1, parseInt(e.target.value) || 1) })}
                className="field w-24 min-h-[44px] font-bold tabular-nums"
              />
              <span className="text-[14px] text-ink-soft">{draft.type === 'timer' ? 'minutes' : draft.unit}</span>
            </div>
          )}
        </section>

        <section className="bg-surface rounded-[20px] p-4">
          <h3 className="text-[15px] font-bold mb-2">Preferred time of day</h3>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Preferred time of day">
            {TIMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={draft.preferredTime === t.id}
                className="choice px-1 text-[13px]"
                onClick={() => set({ preferredTime: t.id })}
              >
                {t.label}
              </button>
            ))}
          </div>
          {editing && (
            <p className="text-[14px] text-ink-soft mt-2">A new preferred time takes effect from your next plan.</p>
          )}
        </section>

        {error && (
          <p role="alert" className="text-[14px] text-coral-ink bg-coral-soft rounded-xl px-3 py-2.5">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
};
