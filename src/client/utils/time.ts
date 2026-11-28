// 24-hour "HH:MM" strings from the planner, shown as 12-hour times.

export function toMins(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function parts(t: string) {
  const [h, m] = t.split(':').map(Number);
  const hour = h || 0;
  const meridiem = hour >= 12 && hour < 24 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return { text: `${h12}:${String(m || 0).padStart(2, '0')}`, meridiem };
}

export function fmtTime(t: string): string {
  const p = parts(t);
  return `${p.text} ${p.meridiem}`;
}

// "9:30 – 10:45 AM", or "11:30 AM – 1:00 PM" when the range crosses noon.
export function fmtRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (a.meridiem === b.meridiem) return `${a.text} – ${b.text} ${b.meridiem}`;
  return `${a.text} ${a.meridiem} – ${b.text} ${b.meridiem}`;
}

export function todayLabel(): string {
  return new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
