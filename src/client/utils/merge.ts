import { DayState, FixedBlock, Habit, PlannedBlock } from '../../shared/types.js';
import { SavedData } from './storage.js';

// Combines two copies of one person's data, for when two devices changed it at the same time.
// Nothing done on either device is lost: progress keeps the higher count, a tick on either counts,
// habits added on either are kept, and habits removed on either stay removed.

const isDone = (b: PlannedBlock) => b.completed || b.progress >= b.target;

function byId<T>(items: T[], id: (t: T) => string) {
  return new Map(items.map((item) => [id(item), item] as const));
}

function mergeBlocks(newer: PlannedBlock[], older: PlannedBlock[], removed: Set<string>): PlannedBlock[] {
  const olderById = byId(older, (b) => b.habitId);
  const merged = newer
    .filter((b) => !removed.has(b.habitId))
    .map((b) => {
      const o = olderById.get(b.habitId);
      if (!o) return b;
      const progress = Math.max(b.progress, o.progress);
      return { ...b, progress, completed: isDone(b) || isDone(o) || progress >= b.target };
    });
  const seen = new Set(merged.map((b) => b.habitId));
  for (const o of older) if (!seen.has(o.habitId) && !removed.has(o.habitId)) merged.push(o);
  return merged.sort((a, b) => a.start.localeCompare(b.start));
}

function mergeDay(newer: DayState | null, older: DayState | null, removed: Set<string>): DayState | null {
  if (!newer || !older) return newer || older;
  if (newer.date !== older.date) return newer.date > older.date ? newer : older;
  const events = byId(newer.fixedBlocks, (b) => b.id);
  const fixedBlocks: FixedBlock[] = [...newer.fixedBlocks, ...older.fixedBlocks.filter((b) => !events.has(b.id))];
  return { ...newer, fixedBlocks, plan: mergeBlocks(newer.plan, older.plan, removed) };
}

function mergeHabits(newer: Habit[], older: Habit[], removed: Set<string>): Habit[] {
  const olderById = byId(older, (h) => h.id);
  const merged = newer
    .filter((h) => !removed.has(h.id))
    .map((h) => {
      const o = olderById.get(h.id);
      return o ? { ...h, streak: Math.max(h.streak, o.streak) } : h;
    });
  const seen = new Set(merged.map((h) => h.id));
  for (const o of older) if (!seen.has(o.id) && !removed.has(o.id)) merged.push(o);
  return merged;
}

export function mergeData(a: SavedData, b: SavedData): SavedData {
  const [newer, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a];
  const removed = new Set([...(newer.removed || []), ...(older.removed || [])]);

  const setup =
    newer.setup && older.setup
      ? { ...newer.setup, habits: mergeHabits(newer.setup.habits, older.setup.habits, removed) }
      : newer.setup || older.setup;

  const habitDays = { ...older.habitDays };
  for (const [id, info] of Object.entries(newer.habitDays)) {
    const o = habitDays[id];
    habitDays[id] = !o || (info.lastDone || '') >= (o.lastDone || '') ? info : o;
  }
  for (const id of removed) delete habitDays[id];

  const streak =
    (newer.streak.lastPerfectDay || '') >= (older.streak.lastPerfectDay || '')
      ? { ...newer.streak, overall: Math.max(newer.streak.overall, newer.streak.lastPerfectDay === older.streak.lastPerfectDay ? older.streak.overall : 0) }
      : older.streak;

  return {
    ...newer,
    // The weekly schedule is edited all at once in setup, so the newer copy is taken whole.
    schedule: newer.schedule.length || !older.schedule.length ? newer.schedule : older.schedule,
    setup,
    day: mergeDay(newer.day, older.day, removed),
    streak,
    habitDays,
    removed: [...removed].slice(-200),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}
