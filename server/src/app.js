import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { ensureSeedOnce } from './services/seed.service.js';
import authRoutes from './routes/auth.routes.js';
import publicRoutes from './routes/public.routes.js';
import adminRoutes from './routes/admin.routes.js';
import devRoutes from './routes/dev.routes.js';
import { recordSystemError } from './services/errorMonitor.service.js';

export function createApp({ ensureDb = false } = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  // Fail closed with structured JSON if critical production secrets are absent
  app.use((_req, res, next) => {
    if (env.missingProdVars.length > 0) {
      return res.status(503).json({
        ok: false,
        error: `Server misconfigured: missing production env vars (${env.missingProdVars.join(', ')})`,
      });
    }
    return next();
  });

  // In serverless runtimes (e.g. Vercel), establish cached Atlas pool + initial seed lazily
  if (ensureDb) {
    app.use(async (req, res, next) => {
      try {
        await connectDatabase();
        await ensureSeedOnce();
        return next();
      } catch (err) {
        if (req.path === '/api/v1/health') {
          return res.status(503).json({
            ok: false,
            service: 'hotel-booking-api',
            db: 'disconnected',
            error: err.message,
            timestamp: new Date().toISOString(),
          });
        }
        return next(err);
      }
    });
  }

  app.get('/api/v1/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    const status = dbConnected && env.missingProdVars.length === 0 ? 200 : 503;
    res.status(status).json({
      ok: status === 200,
      service: 'hotel-booking-api',
      env: env.nodeEnv,
      db: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/dev', devRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  app.use((err, req, res, _next) => {
    let status = err.statusCode || 500;
    if (err.name === 'CastError' || err.name === 'ValidationError') {
      status = 400;
    } else if (err.message?.includes('not allowed by CORS')) {
      status = 403;
    }

    const message = status >= 500 && env.isProd ? 'Internal server error' : err.message || 'Server error';
    if (status >= 500) {
      recordSystemError({
        source: err.source || 'API',
        severity: 'CRITICAL',
        method: req.method,
        path: req.originalUrl,
        statusCode: status,
        message: err.message || 'Unhandled API Error',
        details: err.stack ? String(err.stack).split('\n').slice(0, 4).join(' | ') : '',
      });
    }
    res.status(status).json({ ok: false, error: message });
  });

  return app;
}

const app = createApp({ ensureDb: true });
export default app;
