import { FixedBlock } from '../../shared/types.js';

// Days follow Philippine time, so "today" flips at midnight in Manila wherever the phone is.
const TZ = 'Asia/Manila';

function partsOf(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function todayKey(now = new Date()): string {
  return partsOf(now);
}

export function yesterdayKey(now = new Date()): string {
  return partsOf(new Date(now.getTime() - 24 * 60 * 60 * 1000));
}

export function todayWeekday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long' }).format(now);
}

// A weekly schedule holds every class with its weekday. A day's plan only uses today's.
// Blocks without a weekday ("Today", "Every day", or none) count every day.
export function classesForToday(schedule: FixedBlock[], now = new Date()): FixedBlock[] {
  const weekday = todayWeekday(now).toLowerCase();
  return schedule.filter((b) => {
    const day = (b.day || '').trim().toLowerCase();
    return !day || day.startsWith('today') || day.startsWith('every day') || day === weekday;
  });
}
