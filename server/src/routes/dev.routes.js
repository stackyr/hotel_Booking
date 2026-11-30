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
  RefreshSession,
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
import { buildOtpAuthUri, verifyTotpCode } from '../services/totp.service.js';
import { dispatchEmail, dispatchSms } from '../services/adapters.service.js';
import { writeAudit } from '../services/audit.service.js';
import { issueSessionTokens } from './auth.routes.js';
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

router.get('/console', async (req, res, next) => {
  try {
    const [settings, vaults, logs, diagnostics, errorLogs, managedAccounts, currentDev] = await Promise.all([
      HotelSettings.findById('default').lean(),
      DeveloperVault.find().lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(60).lean(),
      runFullDiagnostics(),
      getSystemErrors(),
      User.find({ role: { $in: ['ADMIN', 'STAFF'] } })
        .sort({ role: 1, createdAt: -1 })
        .lean(),
      User.findById(req.user._id).select('+totpSecretEncrypted').lean(),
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

    let totpSecret = '';
    if (currentDev?.totpSecretEncrypted?.ciphertext) {
      try {
        totpSecret = decryptObject(currentDev.totpSecretEncrypted)?.secret || '';
      } catch {
        totpSecret = '';
      }
    }

    return res.json({
      ok: true,
      featureFlags: settings?.featureFlags || {},
      providers,
      diagnostics,
      errorLogs,
      adminUsers: managedAccounts.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
      })),
      devSecurity: {
        email: currentDev?.email || req.user.email,
        is2FAEnabled: Boolean(currentDev?.is2FAEnabled && totpSecret),
        totpSecret,
        otpAuthUri: totpSecret
          ? buildOtpAuthUri({ label: currentDev?.email || req.user.email, secret: totpSecret })
          : '',
      },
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

// Super-Admin Developer password rotation — strictly requires 6-digit TOTP Authenticator code
router.patch(
  '/password',
  validate(
    z.object({
      newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
      totpCode: z.string().regex(/^\d{6}$/, 'Enter 6-digit Authenticator OTP code'),
    })
  ),
  async (req, res, next) => {
    try {
      const { newPassword, totpCode } = req.validated;
      const dev = await User.findById(req.user._id).select('+passwordHash +totpSecretEncrypted');
      if (!dev) {
        return res.status(401).json({ ok: false, error: 'Developer account missing.' });
      }
      if (!dev.totpSecretEncrypted?.ciphertext) {
        return res.status(400).json({
          ok: false,
          error: 'Authenticator 2FA secret is not configured on this Developer account.',
        });
      }

      const { secret } = decryptObject(dev.totpSecretEncrypted);
      if (!verifyTotpCode(secret, totpCode)) {
        return res.status(401).json({
          ok: false,
          error: 'Invalid 6-digit TOTP Authenticator code.',
        });
      }

      dev.passwordHash = await bcrypt.hash(newPassword, 12);
      dev.tokenVersion = (dev.tokenVersion || 0) + 1;
      dev.failedLoginAttempts = 0;
      dev.lockUntil = null;
      await dev.save();

      await RefreshSession.updateMany({ userId: dev._id }, { revokedAt: new Date() });
      await issueSessionTokens({ user: dev, req, res });

      await writeAudit({ req, action: 'DEV_PASSWORD_CHANGED', target: dev.email });
      return res.json({ ok: true, message: 'Developer password updated after TOTP verification.' });
    } catch (err) {
      next(err);
    }
  }
);

// Super-Admin can reset any Admin or Staff password directly without verification
router.patch(
  '/admin-users/:id/password',
  validate(
    z.object({
      newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    })
  ),
  async (req, res, next) => {
    try {
      const target = await User.findById(req.params.id);
      if (!target) {
        return res.status(404).json({ ok: false, error: 'Account not found.' });
      }
      if (target.role === 'DEVELOPER') {
        return res.status(403).json({
          ok: false,
          error: 'Developer password changes require the 6-digit TOTP Authenticator flow.',
        });
      }

      target.passwordHash = await bcrypt.hash(req.validated.newPassword, 12);
      target.tokenVersion = (target.tokenVersion || 0) + 1;
      target.failedLoginAttempts = 0;
      target.lockUntil = null;
      await target.save();

      await RefreshSession.updateMany({ userId: target._id }, { revokedAt: new Date() });
      await writeAudit({
        req,
        action: 'DEV_ADMIN_PASSWORD_CHANGED',
        target: `${target.email} (${target.role})`,
      });
      return res.json({
        ok: true,
        message: `Password updated for ${target.name} (${target.role}).`,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
