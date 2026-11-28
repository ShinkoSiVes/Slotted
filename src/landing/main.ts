import './landing.css';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Returning visitors go straight back to their plan ----------
try {
  if (localStorage.getItem('slotted_state_v1')) {
    document.querySelectorAll<HTMLAnchorElement>('[data-open-app]').forEach((a) => {
      if (a.textContent?.trim() === 'Plan my day') a.textContent = 'Open my plan';
    });
  }
} catch {
  // Storage can be blocked; the default labels are fine.
}

// ---------- Section entrances, once each ----------
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  },
  { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }
);
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

// ---------- The gap in the headline: habits take turns slotting in ----------
const cards = Array.from(document.querySelectorAll<HTMLElement>('.slot-card'));
let current = 0;
let slotTimer = 0;
function nextHabit() {
  const from = cards[current];
  current = (current + 1) % cards.length;
  const to = cards[current];
  from.classList.remove('is-on');
  from.classList.add('is-off');
  to.classList.remove('is-off');
  // Start from the right edge, then slide into place.
  to.style.transition = 'none';
  to.style.transform = 'translateX(105%)';
  to.style.opacity = '0';
  void to.offsetWidth;
  to.style.transition = '';
  to.style.transform = '';
  to.style.opacity = '';
  to.classList.add('is-on');
  window.setTimeout(() => from.classList.remove('is-off'), 700);
}
function startSlot() {
  if (reduceMotion || slotTimer || cards.length < 2) return;
  slotTimer = window.setInterval(nextHabit, 3400);
}
function stopSlot() {
  window.clearInterval(slotTimer);
  slotTimer = 0;
}
const slot = document.querySelector('.slot');
if (slot) {
  new IntersectionObserver(([e]) => (e.isIntersecting ? startSlot() : stopSlot())).observe(slot);
  document.addEventListener('visibilitychange', () => (document.hidden ? stopSlot() : startSlot()));
}

// ---------- Try a replan ----------
// A small, honest version of the app's backup planner: it only reads the times you type.

type Kind = 'class' | 'habit' | 'event';
interface Item {
  id: string;
  kind: Kind;
  title: string;
  start: number;
  end: number;
  was?: [number, number];
  skipped?: boolean;
}

const NOW = 15 * 60 + 30; // the demo day: it is 3:30 PM
const BEDTIME = 23 * 60;
const m = (h: number, min = 0) => h * 60 + min;

const BASE: Item[] = [
  { id: 'bio', kind: 'class', title: 'BIO 204 · Cell Biology', start: m(9, 30), end: m(10, 45) },
  { id: 'chess', kind: 'habit', title: '3 chess puzzles', start: m(11), end: m(11, 20) },
  { id: 'math', kind: 'class', title: 'MATH 240 · Linear Algebra', start: m(13), end: m(14, 15) },
  { id: 'code', kind: 'habit', title: 'Coding practice', start: m(16), end: m(17) },
  { id: 'read', kind: 'habit', title: 'Read 20 pages', start: m(20), end: m(20, 30) },
  { id: 'duo', kind: 'habit', title: 'Duolingo lesson', start: m(21), end: m(21, 15) },
];

function fmt(mins: number) {
  const h = Math.floor(mins / 60);
  const mm = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: `${h12}:${String(mm).padStart(2, '0')}`, ap: h >= 12 ? 'PM' : 'AM' };
}
function range(a: number, b: number) {
  const x = fmt(a);
  const y = fmt(b);
  return x.ap === y.ap ? `${x.text} – ${y.text} ${y.ap}` : `${x.text} ${x.ap} – ${y.text} ${y.ap}`;
}

// "7–10pm", "6:30 to 9 pm", "4pm-6pm"
function parseEvent(text: string): { title: string; start: number; end: number } | null {
  const re = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const hit = text.match(re);
  if (!hit) return null;
  let [, h1, m1, ap1, h2, m2, ap2] = hit;
  const endAp = (ap2 || ap1 || '').toLowerCase();
  let startAp = (ap1 || '').toLowerCase();
  const toMins = (h: string, mm: string | undefined, ap: string) => {
    let hour = Number(h) % 12;
    if (ap === 'pm') hour += 12;
    if (!ap && Number(h) < 8) hour += 12; // a bare "7" in the evening sense
    return hour * 60 + Number(mm || 0);
  };
  let end = toMins(h2, m2, endAp);
  if (!startAp) startAp = endAp;
  let start = toMins(h1, m1, startAp);
  if (start >= end && startAp === 'pm' && !ap1) start -= 12 * 60;
  if (start >= end || end > 24 * 60) return null;
  const title = text.replace(hit[0], '').replace(/[,\s]+$/, '').trim() || 'Something came up';
  return { title: title.charAt(0).toUpperCase() + title.slice(1), start, end };
}

function replan(event: { title: string; start: number; end: number }): Item[] {
  const items: Item[] = BASE.map((i) => ({ ...i }));
  const busy = (except: string): Array<[number, number]> => [
    [event.start, event.end],
    ...items.filter((i) => i.id !== except && !i.skipped).map((i): [number, number] => [i.start, i.end]),
  ];
  for (const it of items) {
    if (it.kind !== 'habit' || it.start < NOW) continue;
    if (!(it.start < event.end && event.start < it.end)) continue;
    const length = it.end - it.start;
    let placed = false;
    for (let s = Math.ceil(NOW / 15) * 15; s + length <= BEDTIME; s += 15) {
      if (!busy(it.id).some(([a, b]) => s < b && a < s + length)) {
        it.was = [it.start, it.end];
        it.start = s;
        it.end = s + length;
        placed = true;
        break;
      }
    }
    if (!placed) it.skipped = true;
  }
  const came: Item = { id: 'event', kind: 'event', title: event.title, start: event.start, end: event.end };
  return [...items, came].sort(
    (a, b) => a.start - b.start
  );
}

const dayEl = document.getElementById('day') as HTMLOListElement | null;
const noteEl = document.getElementById('try-note');
const input = document.getElementById('came-up') as HTMLInputElement | null;

function rowHTML(it: Item) {
  const cls = it.kind === 'class' ? 'row row-class' : it.kind === 'event' ? 'row row-event' : it.skipped ? 'row row-habit row-skipped' : 'row row-habit';
  let tag = '';
  if (it.kind === 'class') tag = '<span class="row-tag">Class</span>';
  else if (it.kind === 'event') tag = '<span class="row-tag">Came up</span>';
  else if (it.skipped) tag = '<span class="row-tag row-tag-quiet">Skipped today</span>';
  else if (it.was) tag = '<span class="row-tag">Moved</span>';
  else if (it.start < NOW) tag = '<span class="row-tag row-tag-quiet">Done</span>';
  const was = it.was ? `<span class="row-was">${range(it.was[0], it.was[1])}</span>` : '';
  const title = it.title.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] as string);
  return `<li class="${cls}" data-id="${it.id}"><div class="row-main"><div class="row-time">${was}${range(it.start, it.end)}</div><div class="row-title">${title}</div></div>${tag}</li>`;
}

function render(text: string) {
  if (!dayEl || !noteEl) return;
  const event = parseEvent(text);
  // Remember where each row was, so moved habits can glide to their new place.
  const before = new Map<string, number>();
  dayEl.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => before.set(el.dataset.id!, el.offsetTop));

  const items = event ? replan(event) : BASE;
  // Show the afternoon and evening: what is still ahead is what a replan can change.
  const shown = items.filter((i) => i.end > m(12, 30));
  dayEl.innerHTML = shown.map(rowHTML).join('');

  const moved = items.filter((i) => i.was).length;
  const skipped = items.filter((i) => i.skipped).length;
  if (!event) noteEl.textContent = 'Add a time to see your day move, like “7–10pm”.';
  else if (!moved && !skipped) noteEl.textContent = 'Nothing needs to move. Your habits already fit around it.';
  else
    noteEl.textContent = [
      moved ? `${moved} ${moved === 1 ? 'habit moved' : 'habits moved'} to a free gap` : '',
      skipped ? `${skipped} skipped for today` : '',
    ]
      .filter(Boolean)
      .join(', ') + '. In the app, Gemini also reads what you write, not just the time.';

  if (reduceMotion) return;
  dayEl.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
    const old = before.get(el.dataset.id!);
    if (old === undefined) {
      if (before.size) el.classList.add('row-enter');
    } else if (Math.abs(old - el.offsetTop) > 1) {
      el.animate([{ transform: `translateY(${old - el.offsetTop}px)` }, { transform: 'none' }], {
        duration: 620,
        easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
      });
    }
  });
}

if (input) {
  let typing = 0;
  input.addEventListener('input', () => {
    window.clearTimeout(typing);
    typing = window.setTimeout(() => render(input.value), 220);
  });
  render('');
  if (noteEl) noteEl.textContent = '';
  const answer = document.querySelector('.try-answer');
  if (answer) {
    const once = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      once.disconnect();
      window.setTimeout(() => render(input.value), reduceMotion ? 0 : 900);
    }, { threshold: 0.4 });
    once.observe(answer);
  }
  document.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((b) => {
    b.addEventListener('click', () => {
      input.value = b.dataset.example || '';
      document.querySelectorAll('[data-example]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      render(input.value);
    });
  });
}
