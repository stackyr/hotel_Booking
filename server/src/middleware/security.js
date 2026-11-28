import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { DeveloperVault, HotelSettings, User } from '../models/index.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many authentication attempts. Please try again shortly.' },
});

export const devRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Developer console rate limit reached.' },
});

export const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests. Please slow down.' },
});

export async function attachUserIfPresent(req, _res, next) {
  try {
    const token =
      req.cookies?.access_token ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null);
    if (!token) {
      req.user = null;
      return next();
    }
    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub).lean();
    if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== decoded.tv) {
      req.user = null;
      return next();
    }
    req.user = user;
    next();
  } catch {
    req.user = null;
    next();
  }
}

export async function verifyAuth(req, res, next) {
  await attachUserIfPresent(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    return next();
  });
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ ok: false, error: '403 Forbidden: Insufficient role privileges.' });
    }
    return next();
  };
}

export function requireDevStepUp(req, res, next) {
  if (!req.user || req.user.role !== 'DEVELOPER') {
    return res.status(403).json({ ok: false, error: '403 Forbidden: Developer role strictly required.' });
  }
  const stepToken = req.cookies?.dev_stepup || req.headers['x-dev-stepup'];
  if (!stepToken) {
    return res.status(403).json({ ok: false, error: 'Developer Step-Up 2FA unlock required.' });
  }
  try {
    const decoded = jwt.verify(stepToken, env.jwtStepUpSecret);
    if (decoded.sub !== String(req.user._id) || decoded.purpose !== 'DEV_STEPUP') {
      return res.status(403).json({ ok: false, error: 'Invalid Developer Step-Up token.' });
    }
    return next();
  } catch {
    return res.status(403).json({ ok: false, error: 'Developer Step-Up session expired. Unlock again.' });
  }
}

export function requireFeature(flagKey) {
  return async (_req, res, next) => {
    const settings = await HotelSettings.findById('default').lean();
    if (!settings?.featureFlags?.[flagKey]) {
      return res.status(403).json({
        ok: false,
        error: `Module "${flagKey}" is disabled by Super-Admin.`,
      });
    }
    return next();
  };
}

export async function rejectIfMaintenanceMode(req, res, next) {
  if (req.user && ['ADMIN', 'DEVELOPER'].includes(req.user.role)) {
    return next();
  }
  const sysVault = await DeveloperVault.findOne({ category: 'system' }).lean();
  if (sysVault?.publicConfig?.maintenanceMode) {
    return res.status(503).json({
      ok: false,
      error: 'System is currently in scheduled maintenance mode. Please try again shortly.',
    });
  }
  return next();
}

export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || 'Invalid request payload.',
      });
    }
    req.validated = parsed.data;
    return next();
  };
}
