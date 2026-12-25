
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db.ts';
import {
  applyStudyContentMigrations,
  seedDatabaseIfEmpty,
} from './server/seed.ts';
import { registerRoutes } from './server/routes.ts';
import { startAiJobWorker } from './server/aiService.ts';

dotenv.config({ path: path.resolve(process.cwd(), 'backend', '.env') });

function getAllowedCorsOrigins(): Set<string> {
  const allowedOrigins = new Set([
    'capacitor://localhost',
    'ionic://localhost',
  ]);
  const configuredOrigins = [
    ...(process.env.CORS_ORIGINS ?? '').split(','),
    process.env.APP_URL ?? '',
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  ];

  for (const value of configuredOrigins) {
    const trimmed = value.trim();
    if (!trimmed) continue;

    let parsed: URL;
    try {
      parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    } catch {
      throw new Error(`Invalid CORS origin configured: ${trimmed}`);
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`CORS origins must use HTTP or HTTPS: ${trimmed}`);
    }
    allowedOrigins.add(parsed.origin);
  }

  return allowedOrigins;
}

function isLocalDevelopmentOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  const allowedOrigins = getAllowedCorsOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(
          null,
          !origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)
        );
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
      optionsSuccessStatus: 204,
    })
  );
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
    applyStudyContentMigrations(db);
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
