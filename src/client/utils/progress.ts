import { apiFetch } from './api.js';
import { DayState, FixedBlock, Habit, PlannedBlock, QuizAnswers } from '../../shared/types.js';
import { SavedData } from './storage.js';
import { todayKey, yesterdayKey } from './day.js';

const isSampleDay = (day: DayState | null) => !!day && (day.isSampleData || day.plannedBy === 'sample');
const isDone = (b: PlannedBlock) => b.completed || b.progress >= b.target;

// Streaks change only when a habit crosses from not done to done (or back) today.
function settleStreaks(data: SavedData, before: PlannedBlock[], after: PlannedBlock[]): SavedData {
  const today = todayKey();
  const yesterday = yesterdayKey();
  let next = { ...data, habitDays: { ...data.habitDays }, streak: { ...data.streak } };
  let habits = [...(data.setup?.habits || [])];

  for (const block of after) {
    const was = before.find((b) => b.habitId === block.habitId);
    const wasDone = !!was && isDone(was);
    const nowDone = isDone(block);
    if (wasDone === nowDone) continue;
    const i = habits.findIndex((h) => h.id === block.habitId);
    if (i < 0) continue;
    const info = next.habitDays[block.habitId] || { lastDone: null, undo: null };
    if (nowDone) {
      const streak = info.lastDone === yesterday ? habits[i].streak + 1 : info.lastDone === today ? habits[i].streak : 1;
      next.habitDays[block.habitId] = { lastDone: today, undo: { streak: habits[i].streak, lastDone: info.lastDone } };
      habits[i] = { ...habits[i], streak };
    } else if (info.undo) {
      habits[i] = { ...habits[i], streak: info.undo.streak };
      next.habitDays[block.habitId] = { lastDone: info.undo.lastDone, undo: null };
    }
  }

  // The overall streak counts days on which every planned habit was finished.
  const perfectBefore = before.length > 0 && before.every(isDone);
  const perfectNow = after.length > 0 && after.every(isDone);
  if (!perfectBefore && perfectNow && next.streak.lastPerfectDay !== today) {
    next.streak = {
      overall: next.streak.lastPerfectDay === yesterday ? next.streak.overall + 1 : 1,
      lastPerfectDay: today,
      undo: { overall: next.streak.overall, lastPerfectDay: next.streak.lastPerfectDay },
    };
  } else if (perfectBefore && !perfectNow && next.streak.undo) {
    next.streak = { ...next.streak.undo, undo: null };
  }

  if (next.setup) next = { ...next, setup: { ...next.setup, habits } };
  return next;
}

function updatePlan(data: SavedData, habitId: string, change: (b: PlannedBlock) => PlannedBlock): SavedData {
  if (!data.day) return data;
  const before = data.day.plan;
  const after = before.map((b) => (b.habitId === habitId ? change(b) : b));
  const day = { ...data.day, plan: after };
  // The sample day is a demo: its numbers move, but nothing real is counted.
  if (isSampleDay(data.day)) {
    const habits = day.habits.map((h) => {
      const b = after.find((x) => x.habitId === h.id);
      const was = before.find((x) => x.habitId === h.id);
      if (!b || !was || isDone(b) === isDone(was)) return h;
      return { ...h, streak: Math.max(0, h.streak + (isDone(b) ? 1 : -1)) };
    });
    return { ...data, day: { ...day, habits } };
  }
  return settleStreaks({ ...data, day }, before, after);
}

export function addProgress(data: SavedData, habitId: string, delta: number): SavedData {
  return updatePlan(data, habitId, (b) => {
    const progress = b.progress + delta;
    return { ...b, progress, completed: progress >= b.target };
  });
}

export function toggleDone(data: SavedData, habitId: string): SavedData {
  return updatePlan(data, habitId, (b) => {
    const completed = !isDone(b);
    return { ...b, completed, progress: completed ? b.target : 0 };
  });
}

// What the Today screen shows: today's plan with the person's real streaks.
export function viewOfDay(data: SavedData): DayState | null {
  if (!data.day) return null;
  if (isSampleDay(data.day)) return data.day;
  return { ...data.day, habits: data.setup?.habits || data.day.habits, overallStreak: data.streak.overall };
}

// Asks the server to plan a day, then turns its answer into today's plan.
export async function planDay(quiz: QuizAnswers, classesToday: FixedBlock[]): Promise<DayState> {
  const res = await apiFetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...quiz, fixedBlocks: classesToday }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't plan your day. Try again.");

  const plan: PlannedBlock[] = (data.blocks || []).map((b: any) => {
    const habit = quiz.habits.find((h) => h.id === b.habitId);
    return {
      habitId: b.habitId,
      title: habit?.title || 'Habit',
      type: habit?.type || 'check',
      start: b.start,
      end: b.end,
      reason: b.reason || 'Slotted into a free gap.',
      target: habit?.target || 1,
      unit: habit?.unit,
      progress: 0,
      completed: false,
    };
  });

  return {
    date: todayKey(),
    fixedBlocks: classesToday,
    habits: quiz.habits,
    plan,
    wakeTime: quiz.wakeTime,
    sleepTime: quiz.sleepTime,
    energyPeak: quiz.energyPeak,
    commitmentLevel: quiz.commitmentLevel,
    plannedBy: data.plannedBy || 'gemini',
    overallStreak: 0,
  };
}

// ---------- Adding, editing and removing habits after setup ----------

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const toTime = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

// Fits one new habit into what is left of today: after now, around classes, events and other habits.
// Returns the planned block, or null when no gap is left today.
export async function slotOneHabit(setup: QuizAnswers, day: DayState, habit: Habit): Promise<PlannedBlock | null> {
  const nowText = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  const startFrom = Math.max(toMinutes(setup.wakeTime), Math.ceil((toMinutes(nowText) + 5) / 5) * 5);
  const bedtime = toMinutes(setup.sleepTime) <= toMinutes(setup.wakeTime) ? 23 * 60 + 55 : toMinutes(setup.sleepTime);
  if (startFrom + 5 > bedtime) return null;

  const busy: FixedBlock[] = [
    ...day.fixedBlocks,
    ...day.plan.map((p) => ({ id: `busy-${p.habitId}`, day: 'Today', start: p.start, end: p.end, title: p.title })),
  ];
  const res = await apiFetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wakeTime: toTime(startFrom),
      sleepTime: toTime(bedtime),
      energyPeak: setup.energyPeak,
      commitmentLevel: setup.commitmentLevel,
      habits: [habit],
      fixedBlocks: busy,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't find a time for it. Try again.");
  const b = (data.blocks || []).find((x: any) => x.habitId === habit.id);
  if (!b) return null;
  return {
    habitId: habit.id,
    title: habit.title,
    type: habit.type,
    start: b.start,
    end: b.end,
    reason: b.reason || 'Slotted into a free gap.',
    target: habit.target,
    unit: habit.unit,
    progress: 0,
    completed: false,
  };
}

export function addHabitToData(data: SavedData, habit: Habit, block: PlannedBlock | null): SavedData {
  const setup = data.setup;
  if (!setup) return data;
  const day = data.day && block ? { ...data.day, plan: [...data.day.plan, block] } : data.day;
  return { ...data, setup: { ...setup, habits: [...setup.habits, habit] }, day };
}

// Edits apply to the setup and to today's block; finished progress stays, against the new target.
export function editHabitInData(data: SavedData, habit: Habit): SavedData {
  if (!data.setup) return data;
  const habits = data.setup.habits.map((h) => (h.id === habit.id ? { ...h, ...habit, streak: h.streak } : h));
  const day = data.day
    ? {
        ...data.day,
        plan: data.day.plan.map((p) => {
          if (p.habitId !== habit.id) return p;
          const typeChanged = p.type !== habit.type;
          const progress = typeChanged ? 0 : Math.min(p.progress, habit.target);
          return {
            ...p,
            title: habit.title,
            type: habit.type,
            target: habit.target,
            unit: habit.unit,
            progress,
            completed: typeChanged ? false : p.completed && progress >= habit.target,
          };
        }),
      }
    : data.day;
  return { ...data, setup: { ...data.setup, habits }, day };
}

export function removeHabitFromData(data: SavedData, habitId: string): SavedData {
  if (!data.setup) return data;
  const { [habitId]: _gone, ...habitDays } = data.habitDays;
  return {
    ...data,
    setup: { ...data.setup, habits: data.setup.habits.filter((h) => h.id !== habitId) },
    day: data.day ? { ...data.day, plan: data.day.plan.filter((p) => p.habitId !== habitId) } : data.day,
    habitDays,
    removed: [...(data.removed || []), habitId].slice(-200),
  };
}
