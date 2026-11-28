import { NextFunction, Request, Response } from 'express';

// Hard caps on what one request may contain. Real use is far below these; anything larger is
// refused before it reaches Gemini, so nobody can burn the free quota with one giant request.
export const LIMITS = {
  habits: 20,
  habitTitle: 60,
  fixedBlocks: 100,
  blockTitle: 120,
  planBlocks: 40,
  eventText: 300,
  scheduleText: 3000,
  target: 1000,
};

const tooLong = (v: unknown, max: number) => typeof v === 'string' && v.length > max;
const tooMany = (v: unknown, max: number) => Array.isArray(v) && v.length > max;

function problem(body: any): string | null {
  if (!body || typeof body !== 'object') return null;
  if (body.habits !== undefined && !Array.isArray(body.habits)) return 'Habits must be a list.';
  if (tooMany(body.habits, LIMITS.habits)) return `Plan up to ${LIMITS.habits} habits at a time.`;
  for (const h of body.habits || []) {
    if (!h || typeof h !== 'object') return 'A habit is not valid.';
    if (tooLong(h.title, LIMITS.habitTitle)) return `Keep habit names under ${LIMITS.habitTitle} characters.`;
    if (h.target !== undefined && !(Number.isFinite(h.target) && h.target >= 1 && h.target <= LIMITS.target))
      return 'A habit target is not valid.';
  }
  if (tooMany(body.fixedBlocks, LIMITS.fixedBlocks)) return `Add up to ${LIMITS.fixedBlocks} classes.`;
  for (const b of body.fixedBlocks || []) {
    if (!b || typeof b !== 'object' || tooLong(b.title, LIMITS.blockTitle)) return 'A class is not valid.';
  }
  if (tooMany(body.currentPlan, LIMITS.planBlocks)) return 'That plan is too long.';
  if (tooLong(body.eventText, LIMITS.eventText)) return `Describe what came up in under ${LIMITS.eventText} characters.`;
  if (tooLong(body.text, LIMITS.scheduleText)) return `Keep a typed schedule under ${LIMITS.scheduleText} characters.`;
  return null;
}

export function limitInput(req: Request, res: Response, next: NextFunction) {
  const message = problem(req.body);
  if (message) return res.status(400).json({ error: message });
  next();
}

// Checks the first bytes of an upload (PNG, JPEG, WebP or HEIC), so a file renamed to .png is not taken for an image.
export function isImage(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  const png = buffer[0] === 0x89 && buffer.toString('ascii', 1, 4) === 'PNG';
  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const webp = buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  // iPhone photos: an ISO media box naming a HEIC or HEIF brand.
  const heic = buffer.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(buffer.toString('ascii', 8, 12));
  return png || jpeg || webp || heic;
}

// A PDF starts with %PDF- (school portals often export schedules this way).
export function isPdf(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-';
}
