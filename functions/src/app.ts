import express from 'express';
import type { Express } from 'express';
import { registerStaffRoutes } from './admin.js';
import { aiDoctorAdvice } from './ai.js';

/**
 * Carepoint's server API (everything under /api).
 * Used in two places:
 * - Cloud Functions (functions/src/index.ts) — the live site, via Firebase Hosting's /api rewrite.
 * - The local dev server (server.ts) — so `npm run dev` behaves like the live site.
 */
export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  registerStaffRoutes(app);
  app.post('/api/ai-doctor-advice', aiDoctorAdvice);

  // Unknown /api paths get a clear JSON 404 instead of the web page.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  return app;
}
