import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import publicRoutes from './routes/public.routes.js';
import adminRoutes from './routes/admin.routes.js';
import devRoutes from './routes/dev.routes.js';
import { recordSystemError } from './services/errorMonitor.service.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, service: 'hotel-booking-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/dev', devRoutes);

  app.use((err, req, res, _next) => {
    const status = err.statusCode || 500;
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
