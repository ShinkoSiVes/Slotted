import { DayState, FixedBlock, QuizAnswers } from '../../shared/types.js';
import { todayKey, yesterdayKey } from './day.js';

// Everything Slotted remembers for one person. Kept in the browser, and in the cloud when signed in.
export interface SavedData {
  version: 2;
  // Bumped when saved data must start fresh for everyone (in this browser and in accounts).
  epoch: number;
  // The answers to the setup questions, including each habit and its streak.
  setup: QuizAnswers | null;
  // The whole week of classes, each with its weekday.
  schedule: FixedBlock[];
  // Today's plan. A plan from an earlier date is cleared when a new day starts.
  day: DayState | null;
  streak: {
    overall: number;
    lastPerfectDay: string | null;
    // Undo information for today, in case a finished habit is unticked.
    undo: { overall: number; lastPerfectDay: string | null } | null;
  };
  habitDays: Record<string, { lastDone: string | null; undo: { streak: number; lastDone: string | null } | null }>;
  // Ids of habits that were removed, so another device's older copy cannot bring them back.
  removed: string[];
  updatedAt: number;
}

// Saved data lives under a new key from this release, so everyone starts fresh: earlier test data,
// demo plans and their streaks are cleared once instead of carried over.
const STORAGE_KEY = 'slotted_data_v2';
const OLD_KEYS = ['slotted_state_v1', 'singit_state_v1'];

// Epoch 1 is the public launch: anything saved during testing, before it, starts fresh.
export const EPOCH = 1;

export function emptyData(): SavedData {
  return {
    version: 2,
    epoch: EPOCH,
    setup: null,
    schedule: [],
    day: null,
    streak: { overall: 0, lastPerfectDay: null, undo: null },
    habitDays: {},
    removed: [],
    updatedAt: 0,
  };
}

// Plans saved by the first version held only the day; keep them as today's plan.
export function normalize(raw: any): SavedData {
  if (!raw || typeof raw !== 'object') return emptyData();
  if (raw.version === 2 && raw.epoch !== EPOCH) return emptyData();
  if (raw.version === 2) {
    const data: SavedData = { ...emptyData(), ...raw, streak: { ...emptyData().streak, ...raw.streak } };
    // The sample day is a demo and is never kept.
    if (data.day && (data.day.isSampleData || data.day.plannedBy === 'sample')) data.day = null;
    return data;
  }
  const day = raw as DayState;
  if (!Array.isArray(day.plan)) return emptyData();
  const data = emptyData();
  data.day = day;
  if (!day.isSampleData && day.plannedBy !== 'sample') {
    data.setup = {
      wakeTime: day.wakeTime,
      sleepTime: day.sleepTime,
      energyPeak: day.energyPeak,
      commitmentLevel: day.commitmentLevel,
      habits: day.habits || [],
    };
    data.schedule = (day.fixedBlocks || []).filter((b) => !b.id.startsWith('surprise'));
  }
  return data;
}

export function loadLocal(): SavedData {
  try {
    OLD_KEYS.forEach((k) => localStorage.removeItem(k));
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyData();
  } catch (err) {
    console.error('Could not read saved data:', err);
    return emptyData();
  }
}

export function saveLocal(data: SavedData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Could not save data:', err);
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error('Could not clear saved data:', err);
  }
}

// A new day: yesterday's plan goes, and streaks that were not kept up yesterday drop to zero.
// Safe to run any time; it changes nothing within the same day.
export function rollOver(data: SavedData, now = new Date()): SavedData {
  const today = todayKey(now);
  const yesterday = yesterdayKey(now);
  const kept = (d: string | null) => d === today || d === yesterday;
  const newDay = !!data.day && data.day.date !== today;

  const habits = (data.setup?.habits || []).map((h) => {
    const info = data.habitDays[h.id];
    const streak = info && kept(info.lastDone) ? h.streak : 0;
    return newDay ? { ...h, progress: 0, completed: false, streak } : { ...h, streak };
  });
  const changed =
    newDay ||
    habits.some((h, i) => h.streak !== data.setup!.habits[i].streak) ||
    (!kept(data.streak.lastPerfectDay) && data.streak.overall !== 0);
  if (!changed) return data;

  return {
    ...data,
    setup: data.setup ? { ...data.setup, habits } : null,
    day: newDay ? null : data.day,
    habitDays: newDay
      ? Object.fromEntries(Object.entries(data.habitDays).map(([id, info]) => [id, { ...info, undo: null }]))
      : data.habitDays,
    streak: {
      overall: kept(data.streak.lastPerfectDay) ? data.streak.overall : 0,
      lastPerfectDay: data.streak.lastPerfectDay,
      undo: newDay ? null : data.streak.undo,
    },
  };
}
