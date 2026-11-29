import rateLimit from 'express-rate-limit';
import { Request } from 'express';

const WINDOW = 15 * 60 * 1000; // 15 minutes
const message = { error: 'Too many requests. Please wait a few minutes and try again.' };

// Each browser sends a random id it keeps (X-Client-Id). A whole campus can share one internet address,
// so people are limited one by one; a looser per-address limit still stops anyone who invents new ids.
const clientId = (req: Request) => {
  const id = String(req.headers['x-client-id'] || '');
  return /^[a-z0-9-]{16,64}$/i.test(id) ? `client:${id}` : `ip:${req.ip}`;
};

export const perPersonLimiter = rateLimit({
  windowMs: WINDOW,
  max: 40,
  keyGenerator: clientId,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});

export const perAddressLimiter = rateLimit({
  windowMs: WINDOW,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});

export const apiRateLimiter = [perAddressLimiter, perPersonLimiter];
