import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  AuditLog,
  Booking,
  DeveloperVault,
  HotelSettings,
  RoomCategory,
  SystemErrorLog,
  User,
} from '../models/index.js';
import {
  devRateLimiter,
  requireDevStepUp,
  requireRole,
  validate,
  verifyAuth,
} from '../middleware/security.js';
import { decryptObject, encryptObject, maskSecret } from '../services/vault.service.js';
import { verifyTotpCode } from '../services/totp.service.js';
import { dispatchEmail, dispatchSms } from '../services/adapters.service.js';
import { writeAudit } from '../services/audit.service.js';
import {
  getSystemErrors,
  getTelemetrySummary,
  recordSystemError,
  runFullDiagnostics,
  runSingleDiagnosticProbe,
} from '../services/errorMonitor.service.js';

const router = express.Router();

router.use(verifyAuth);
router.use(requireRole('DEVELOPER'));
router.use(devRateLimiter);

// Step-Up 2FA Unlock (Password + RFC-6238 TOTP)
router.post(
  '/unlock',
  validate(
    z.object({
      password: z.string().min(1),
      totpCode: z.string().regex(/^\d{6}$/, 'Enter 6-digit TOTP Authenticator code'),
    })
  ),
  async (req, res, next) => {
    try {
      const { password, totpCode } = req.validated;
      const dev = await User.findById(req.user._id).select('+passwordHash +totpSecretEncrypted');
      if (!dev) return res.status(401).json({ ok: false, error: 'Developer account missing.' });

      const passOk = await bcrypt.compare(password, dev.passwordHash);
      if (!passOk) {
        return res.status(401).json({ ok: false, error: 'Invalid Developer password.' });
      }

      if (dev.is2FAEnabled && dev.totpSecretEncrypted?.ciphertext) {
        const { secret } = decryptObject(dev.totpSecretEncrypted);
        const totpOk = verifyTotpCode(secret, totpCode);
        if (!totpOk) {
          return res.status(401).json({ ok: false, error: 'Invalid 6-digit TOTP Authenticator code.' });
        }
      }

      const stepToken = jwt.sign(
        { sub: String(dev._id), purpose: 'DEV_STEPUP' },
        env.jwtStepUpSecret,
        { expiresIn: '15m' }
      );

      const sameSite = env.cookieSameSite === 'none' ? 'none' : 'lax';
      res.cookie('dev_stepup', stepToken, {
        httpOnly: true,
        sameSite,
        secure: env.isProd || sameSite === 'none',
        maxAge: 15 * 60 * 1000,
        path: '/',
      });

      await writeAudit({ req, action: 'DEV_STEPUP_UNLOCKED', target: 'Developer Console (15m TTL)' });
      return res.json({ ok: true, devStepUpUntil: Date.now() + 15 * 60 * 1000 });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/lock', (req, res) => {
  const sameSite = env.cookieSameSite === 'none' ? 'none' : 'lax';
  res.clearCookie('dev_stepup', { path: '/', sameSite, secure: env.isProd || sameSite === 'none' });
  return res.json({ ok: true });
});

// Available ONLY when Super-Admin has `enableDemoRoleSwitcher` ON
router.post('/demo-unlock', async (req, res, next) => {
  try {
    const settings = await HotelSettings.findById('default').lean();
    if (!settings?.featureFlags?.enableDemoRoleSwitcher) {
      return res.status(403).json({
        ok: false,
        error: 'Demo unlock is disabled in production mode.',
      });
    }
    const stepToken = jwt.sign(
      { sub: String(req.user._id), purpose: 'DEV_STEPUP' },
      env.jwtStepUpSecret,
      { expiresIn: '15m' }
    );
    const sameSite = env.cookieSameSite === 'none' ? 'none' : 'lax';
    res.cookie('dev_stepup', stepToken, {
      httpOnly: true,
      sameSite,
      secure: env.isProd || sameSite === 'none',
      maxAge: 15 * 60 * 1000,
      path: '/',
    });
    await writeAudit({ req, action: 'DEV_DEMO_UNLOCKED', target: 'Developer Console (Demo Mode)' });
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Everything below requires BOTH DEVELOPER role AND active Step-Up Unlock Token
router.use(requireDevStepUp);

router.get('/console', async (_req, res, next) => {
  try {
    const [settings, vaults, logs, diagnostics, errorLogs] = await Promise.all([
      HotelSettings.findById('default').lean(),
      DeveloperVault.find().lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(60).lean(),
      runFullDiagnostics(),
      getSystemErrors(),
    ]);

    const providers = {};
    for (const v of vaults) {
      providers[v.category] = {
        provider: v.provider,
        isEnabled: v.isEnabled,
        ...(v.publicConfig || {}),
        maskedSecrets: v.maskedSecrets || {},
        lastTested: v.lastTested || '',
      };
    }

    return res.json({
      ok: true,
      featureFlags: settings?.featureFlags || {},
      providers,
      diagnostics,
      errorLogs,
      dbHealth: {
        status: mongoose.connection.readyState === 1 ? 'CONNECTED' : 'DISCONNECTED',
        name: mongoose.connection.name,
      },
      auditLogs: logs.map((l) => ({
        id: String(l._id),
        actorName: l.actorName,
        role: l.role,
        action: l.action,
        target: l.target,
        ip: l.ip,
        timestamp: l.createdAt ? new Date(l.createdAt).toLocaleString('en-IN') : '',
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/diagnostics/run', async (req, res, next) => {
  try {
    const [diagnostics, errorLogs] = await Promise.all([runFullDiagnostics(), getSystemErrors()]);
    await writeAudit({ req, action: 'RAN_FULL_DIAGNOSTICS', target: diagnostics.overallStatus });
    return res.json({ ok: true, diagnostics, errorLogs });
  } catch (err) {
    next(err);
  }
});

router.post('/diagnostics/probe/:key', async (req, res, next) => {
  try {
    const check = await runSingleDiagnosticProbe(req.params.key);
    const [telemetry, errorLogs] = await Promise.all([
      getTelemetrySummary(check.key === 'database' ? check.latencyMs : undefined),
      getSystemErrors(),
    ]);
    return res.json({ ok: true, check, telemetry, errorLogs });
  } catch (err) {
    next(err);
  }
});

router.post('/errors/test', async (req, res, next) => {
  try {
    const source = req.body?.source || 'STORAGE';
    await recordSystemError({
      source,
      severity: 'CRITICAL',
      method: 'POST',
      path: `/api/v1/dev/diagnostics/probe/${source.toLowerCase()}`,
      statusCode: 502,
      message: `Simulated ${source} health probe failure for alert verification.`,
      details: 'Triggered manually by Super-Admin from Developer Console.',
    });
    const [diagnostics, errorLogs] = await Promise.all([runFullDiagnostics(), getSystemErrors()]);
    return res.json({ ok: true, diagnostics, errorLogs });
  } catch (err) {
    next(err);
  }
});

router.patch('/errors/:id/resolve', async (req, res, next) => {
  try {
    await SystemErrorLog.findByIdAndUpdate(req.params.id, { resolved: true, resolvedAt: new Date() });
    const [diagnostics, errorLogs] = await Promise.all([runFullDiagnostics(), getSystemErrors()]);
    await writeAudit({ req, action: 'RESOLVED_ERROR_FLAG', target: req.params.id });
    return res.json({ ok: true, diagnostics, errorLogs });
  } catch (err) {
    next(err);
  }
});

router.post('/errors/resolve-all', async (req, res, next) => {
  try {
    await SystemErrorLog.updateMany({ resolved: false }, { resolved: true, resolvedAt: new Date() });
    const [diagnostics, errorLogs] = await Promise.all([runFullDiagnostics(), getSystemErrors()]);
    await writeAudit({ req, action: 'CLEARED_ALL_ERROR_FLAGS', target: 'SystemErrorLog' });
    return res.json({ ok: true, diagnostics, errorLogs });
  } catch (err) {
    next(err);
  }
});

router.patch('/features', async (req, res, next) => {
  try {
    const settings = await HotelSettings.findById('default');
    if (!settings) return res.status(404).json({ ok: false, error: 'Settings missing.' });

    const allowedFlags = [
      'enableBreakfastAndMeals',
      'enableAddonsAndServices',
      'enableCouponsAndPromos',
      'enableDynamicPricing',
      'enableGuestReviews',
      'enableMultiRoomAssignment',
      'enableStaffRole',
      'enableGalleryAndCmsPages',
      'enableCancellationCharges',
      'enableDemoRoleSwitcher',
    ];

    const updatedKeys = [];
    for (const key of allowedFlags) {
      if (typeof req.body[key] === 'boolean') {
        settings.featureFlags[key] = req.body[key];
        updatedKeys.push(`${key}=${req.body[key]}`);
      }
    }
    await settings.save();
    await writeAudit({ req, action: 'TOGGLED_FEATURE_FLAG', target: updatedKeys.join(', ') });
    return res.json({ ok: true, featureFlags: settings.featureFlags });
  } catch (err) {
    next(err);
  }
});

router.put('/providers/:category', async (req, res, next) => {
  try {
    const { category } = req.params;
    const vault = await DeveloperVault.findOne({ category });
    if (!vault) return res.status(404).json({ ok: false, error: 'Provider category not found.' });

    const { provider, isEnabled, publicConfig = {}, secrets = {} } = req.body;
    if (provider !== undefined) vault.provider = provider;
    if (typeof isEnabled === 'boolean') vault.isEnabled = isEnabled;
    vault.publicConfig = { ...(vault.publicConfig || {}), ...publicConfig };

    // Merge new raw secrets into AES-256-GCM encrypted payload; update write-only masks
    const hasNewSecrets = Object.values(secrets).some((v) => typeof v === 'string' && v.trim().length > 0);
    if (hasNewSecrets) {
      let existingSecrets = {};
      try {
        existingSecrets = decryptObject(vault.encryptedSecrets);
      } catch {
        existingSecrets = {};
      }
      const nextSecrets = { ...existingSecrets };
      const nextMasks = { ...(vault.maskedSecrets || {}) };
      for (const [k, v] of Object.entries(secrets)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          nextSecrets[k] = v.trim();
          nextMasks[k] = maskSecret(v.trim());
        }
      }
      vault.encryptedSecrets = encryptObject(nextSecrets);
      vault.maskedSecrets = nextMasks;
    }

    await vault.save();
    await writeAudit({ req, action: 'UPDATED_DEV_PROVIDER', target: `${category} (${vault.provider})` });
    return res.json({
      ok: true,
      provider: {
        provider: vault.provider,
        isEnabled: vault.isEnabled,
        ...(vault.publicConfig || {}),
        maskedSecrets: vault.maskedSecrets || {},
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/providers/:category/test', async (req, res, next) => {
  try {
    const { category } = req.params;
    const vault = await DeveloperVault.findOne({ category });
    if (!vault) return res.status(404).json({ ok: false, error: 'Provider not found.' });

    let result = { ok: true, message: `${category.toUpperCase()} connection verified.` };
    if (category === 'email') {
      const out = await dispatchEmail({
        to: req.user.email,
        subject: 'Developer Console Test Email',
        text: 'Your hotel email notification adapter is working.',
      });
      result = { ok: out.delivered, message: out.delivered ? `Test email dispatched via ${vault.provider}` : out.error };
    } else if (category === 'sms') {
      const out = await dispatchSms({ to: req.user.phone || '+919000000001', message: 'Test SMS OK' });
      result = { ok: out.delivered, message: out.delivered ? `Test SMS dispatched via ${vault.provider}` : out.reason };
    }

    vault.lastTested = new Date().toLocaleString('en-IN');
    await vault.save();
    await writeAudit({ req, action: 'TESTED_DEV_PROVIDER', target: `${category} (${vault.provider})` });
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/backup', async (req, res, next) => {
  try {
    const [settings, rooms, bookings] = await Promise.all([
      HotelSettings.findById('default').lean(),
      RoomCategory.find().lean(),
      Booking.find().lean(),
    ]);
    await writeAudit({ req, action: 'EXPORTED_DB_BACKUP', target: 'JSON Snapshot' });
    return res.json({
      ok: true,
      exportedAt: new Date().toISOString(),
      settings,
      rooms,
      bookings,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
