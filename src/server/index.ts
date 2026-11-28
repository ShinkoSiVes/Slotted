import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const port = parseInt(process.env.PORT || '8080', 10);
const host = '0.0.0.0';

// Serve frontend in production
const clientDistPath = path.resolve(__dirname, '../client');
app.use(express.static(clientDistPath));

app.get('/privacy', (_req: Request, res: Response) => {
  res.sendFile(path.join(clientDistPath, 'privacy.html'));
});

// The app lives at /app; everything else gets the landing page.
app.get(['/app', '/app/*'], (_req: Request, res: Response) => {
  res.sendFile(path.join(clientDistPath, 'app.html'));
});

app.get('*', (_req: Request, res: Response) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`Slotted server is running on http://${host}:${port}`);
});
