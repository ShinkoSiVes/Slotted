// Vercel runs the whole API as this one function. vercel.json sends /api/* and /healthz here.
import app from '../src/server/app.js';

export default app;
