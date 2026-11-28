import React, { useState } from 'react';
import { LoaderCircle, Moon, Plus, Sun, Sunrise, Sunset, Trash2 } from 'lucide-react';
import { DayState, FixedBlock, Habit, HabitType, QuizAnswers, TimeOfDay } from '../../shared/types.js';
import { planDay } from '../utils/progress.js';
import { Sheet } from './Sheet.js';

interface QuizModalProps {
  // Only today's classes: the plan is for today.
  fixedBlocks: FixedBlock[];
  // Answers saved from last time, so setup never starts from scratch twice.
  initialSetup?: QuizAnswers | null;
  // A habit typed on the landing page, added to the top of the list.
  extraHabit?: string;
  onBack: () => void;
  onPlanComplete: (day: DayState, quiz: QuizAnswers) => void;
  onClose: () => void;
}

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' },
];

const TYPES: { id: HabitType; label: string; hint: string }[] = [
  { id: 'count', label: 'Count', hint: 'like 3 chess puzzles' },
  { id: 'timer', label: 'Timer', hint: 'minutes, with a 25-minute timer' },
  { id: 'check', label: 'Check', hint: 'done in one tap' },
];

const ENERGY: { id: TimeOfDay; label: string; detail: string; Icon: typeof Sun }[] = [
  { id: 'morning', label: 'Morning', detail: 'Sharpest before lunch', Icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', detail: 'Warmed up after classes', Icon: Sun },
  { id: 'evening', label: 'Evening', detail: 'Focused once the day is quiet', Icon: Sunset },
  { id: 'night', label: 'Night', detail: 'A night owl', Icon: Moon },
];

const COMMITMENT = ['Flexible', 'Easygoing', 'Balanced', 'Firm', 'Protect all'];

const STEPS = [
  { title: 'When does your day start and end?', subtitle: 'Habits only go between these times.' },
  { title: 'What habits do you want to slot?', subtitle: 'Pick how each one is tracked and when you like doing it.' },
  { title: 'When is your energy highest?', subtitle: 'Harder habits go where you have the most energy.' },
  { title: 'How hard should we protect them?', subtitle: 'When the day gets tight, this decides what gives way.' },
];


export const QuizModal: React.FC<QuizModalProps> = ({ fixedBlocks, initialSetup, extraHabit, onBack, onPlanComplete, onClose: _onClose }) => {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [wakeTime, setWakeTime] = useState(initialSetup?.wakeTime || '07:00');
  const [sleepTime, setSleepTime] = useState(initialSetup?.sleepTime || '23:00');
  const [energyPeak, setEnergyPeak] = useState<TimeOfDay>(initialSetup?.energyPeak || 'morning');
  const [commitmentLevel, setCommitmentLevel] = useState(initialSetup?.commitmentLevel || 4);
  // The list starts with your saved habits, or empty. A habit typed on the landing page is added on top.
  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = initialSetup?.habits || [];
    if (!extraHabit || saved.some((h) => h.title.toLowerCase() === extraHabit.toLowerCase())) return saved;
    return [
      { id: `h-${Date.now()}`, title: extraHabit, type: 'check', target: 1, unit: 'session', preferredTime: 'evening', estimatedMinutes: 20, progress: 0, completed: false, streak: 0 },
      ...saved,
    ];
  });
  const [isPlanning, setIsPlanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const go = (to: number) => {
    setDirection(to > step ? 'forward' : 'back');
    setStep(to);
  };

  const updateHabit = (index: number, patch: Partial<Habit>) => {
    const next = [...habits];
    next[index] = { ...next[index], ...patch };
    setHabits(next);
  };

  const addHabit = () =>
    setHabits([
      ...habits,
      { id: `h-${Date.now()}`, title: '', type: 'check', target: 1, unit: 'session', preferredTime: 'afternoon', estimatedMinutes: 20, progress: 0, completed: false, streak: 0 },
    ]);

  const handlePlan = async () => {
    const named = habits.filter((h) => h.title.trim());
    if (named.length === 0) {
      setErrorMsg('Add at least one habit with a name.');
      go(1);
      return;
    }
    setIsPlanning(true);
    setErrorMsg(null);
    const quiz: QuizAnswers = { wakeTime, sleepTime, energyPeak, commitmentLevel, habits: named };
    try {
      onPlanComplete(await planDay(quiz, fixedBlocks), quiz);
    } catch (err: any) {
      console.error('Plan error:', err);
      setErrorMsg(err.message || 'Connection problem. Try again.');
    } finally {
      setIsPlanning(false);
    }
  };

  const last = step === STEPS.length - 1;
  const planButton = (
    <button type="button" onClick={handlePlan} disabled={isPlanning} className="btn-primary flex-1">
      {isPlanning ? (
        <>
          <LoaderCircle className="w-4 h-4 animate-spin" /> Planning your day…
        </>
      ) : (
        'Plan my day'
      )}
    </button>
  );

  return (
    <Sheet
      title={STEPS[step].title}
      subtitle={STEPS[step].subtitle}
      onBack={() => (step === 0 ? onBack() : go(step - 1))}
      progress={{ current: step + 2, total: 5 }}
      footer={
        <div className="flex gap-2.5">
          {!last && (
            <button type="button" onClick={() => go(step + 1)} className="btn-secondary flex-1 bg-canvas">
              Next question
            </button>
          )}
          {planButton}
        </div>
      }
    >
      <div key={step} className={direction === 'back' ? 'screen-back' : 'screen-in'}>
        {errorMsg && (
          <p role="alert" className="mb-3 text-[14px] text-coral-ink bg-coral-soft rounded-xl px-3 py-2.5">
            {errorMsg}
          </p>
        )}

        {step === 0 && (
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
            <label className="bg-surface rounded-[20px] p-4 block">
              <span className="flex items-center gap-2 text-[15px] font-bold mb-2">
                <Sunrise className="w-4 h-4" /> Wake up
              </span>
              <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="field text-[17px] font-bold" />
            </label>
            <label className="bg-surface rounded-[20px] p-4 block">
              <span className="flex items-center gap-2 text-[15px] font-bold mb-2">
                <Moon className="w-4 h-4" /> Sleep
              </span>
              <input type="time" value={sleepTime} onChange={(e) => setSleepTime(e.target.value)} className="field text-[17px] font-bold" />
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-3">
            {habits.length === 0 && (
              <p className="bg-surface rounded-[20px] px-4 py-5 text-[15px] text-ink-soft">
                No habits yet. Add the first one, like a Duolingo lesson, 3 chess puzzles or 30 minutes of coding.
              </p>
            )}
            {habits.map((h, i) => (
              <div key={h.id} className="bg-surface rounded-[20px] p-4 rise" style={{ ['--i' as string]: i }}>
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Habit name"
                    value={h.title}
                    placeholder="Name this habit"
                    autoFocus={!h.title}
                    onChange={(e) => updateHabit(i, { title: e.target.value })}
                    className="field font-bold bg-transparent px-1 focus:px-3"
                  />
                  <button
                    type="button"
                    onClick={() => setHabits(habits.filter((_, j) => j !== i))}
                    className="icon-btn w-10 h-10 bg-transparent text-coral-ink shrink-0"
                    aria-label={`Remove ${h.title || 'habit'}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 mt-2" role="group" aria-label="How it's tracked">
                  {TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={h.type === t.id}
                      className="choice"
                      onClick={() =>
                        updateHabit(i, {
                          type: t.id,
                          target: t.id === 'timer' ? 25 : t.id === 'count' ? 3 : 1,
                          unit: t.id === 'timer' ? 'mins' : t.id === 'count' ? 'times' : 'session',
                        })
                      }
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {h.type !== 'check' && (
                  <div className="flex items-center gap-2 mt-2.5">
                    <label className="text-[14px] text-ink-soft" htmlFor={`target-${h.id}`}>
                      Target
                    </label>
                    <input
                      id={`target-${h.id}`}
                      type="number"
                      min={1}
                      value={h.target}
                      onChange={(e) => updateHabit(i, { target: parseInt(e.target.value) || 1 })}
                      className="field w-20 min-h-[40px] font-bold tabular-nums"
                    />
                    <span className="text-[14px] text-ink-soft">{h.type === 'timer' ? 'minutes' : h.unit}</span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1.5 mt-2.5" role="group" aria-label="Preferred time of day">
                  {TIMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={h.preferredTime === t.id}
                      className="choice px-1 text-[13px]"
                      onClick={() => updateHabit(i, { preferredTime: t.id })}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" onClick={addHabit} className="btn-secondary w-full">
              <Plus className="w-4 h-4" /> Add a habit
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-2.5" role="group" aria-label="Energy peak">
            {ENERGY.map(({ id, label, detail, Icon }, i) => (
              <button
                key={id}
                type="button"
                aria-pressed={energyPeak === id}
                onClick={() => setEnergyPeak(id)}
                className="choice justify-start gap-3 bg-surface min-h-[64px] px-4 text-left rise"
                style={{ ['--i' as string]: i }}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>
                  <span className="block text-[16px] font-bold text-ink">{label}</span>
                  <span className="block text-[14px] font-medium">{detail}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="bg-surface rounded-[20px] p-4">
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Commitment level">
              {COMMITMENT.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={commitmentLevel === i + 1}
                  aria-label={label}
                  onClick={() => setCommitmentLevel(i + 1)}
                  className="choice min-h-[56px] text-[18px] font-extrabold"
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-[13px] text-ink-soft mt-2 px-0.5">
              <span>Flexible</span>
              <span>Protect all</span>
            </div>
            <p className="text-[16px] font-bold mt-4">
              <span key={commitmentLevel} className="tick">
                {COMMITMENT[commitmentLevel - 1]}
              </span>
            </p>
            <p className="text-[14px] text-ink-soft mt-1">
              {commitmentLevel <= 2
                ? 'Habits give way easily when plans change.'
                : commitmentLevel === 3
                ? 'Habits shrink before they are skipped.'
                : 'Habits are kept wherever a gap can be found.'}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
};
