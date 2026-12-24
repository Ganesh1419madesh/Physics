
import 'dotenv/config';
import express from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db.ts';
import {
  applyPhysicsChallengeQuestionsMigration,
  applyPhysicsReferenceMigration,
  seedDatabaseIfEmpty,
} from './server/seed.ts';
import { registerRoutes } from './server/routes.ts';
import { startAiJobWorker } from './server/aiService.ts';

dotenv.config({ path: path.resolve(process.cwd(), 'backend', '.env') });

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  const allowedOrigins = new Set([
    'https://physics-arena-alpha.vercel.app',
    'http://localhost:3000',
  ]);

  app.use((req, res, next) => {
    const origin = req.get('Origin');
    if (origin) {
      res.vary('Origin');
      if (allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      }
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Client-Platform');
      res.sendStatus(origin && !allowedOrigins.has(origin) ? 403 : 204);
      return;
    }

    next();
  });

  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Support versioned /api/v1/* routes across Web, PWA, Mobile, and Desktop clients
  app.use((req, _res, next) => {
    if (req.url === '/api/v1' || req.url.startsWith('/api/v1/')) {
      req.url = '/api' + req.url.slice('/api/v1'.length);
    }
    next();
  });

  const db = getDb();
  const seedDisabledMarker = path.join(process.cwd(), 'backend', 'data', '.seed-disabled');

  if (fs.existsSync(seedDisabledMarker)) {
    applyPhysicsChallengeQuestionsMigration(db);
    applyPhysicsReferenceMigration(db);
  } else {
    seedDatabaseIfEmpty(db);
  }

  registerRoutes(app, db);
  startAiJobWorker(db);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Physics Arena API', version: 'v1' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const frontendRoot = path.resolve(process.cwd(), 'frontend');
  const distDir = path.join(frontendRoot, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      root: frontendRoot,
      configFile: path.join(frontendRoot, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Physics Arena server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Physics Arena server:', err);
  process.exit(1);
});
