import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  DeveloperVault,
  HotelSettings,
  RefreshSession,
  User,
  VerificationToken,
} from '../models/index.js';
import { authRateLimiter, validate, verifyAuth } from '../middleware/security.js';
import { hashToken } from '../services/vault.service.js';
import { dispatchEmail } from '../services/adapters.service.js';
import { writeAudit } from '../services/audit.service.js';

const router = express.Router();

function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    authMethod: user.authMethod,
    isVerified: Boolean(user.isVerified),
    is2FAEnabled: Boolean(user.is2FAEnabled),
    status: user.status,
  };
}

function cookieOptions(maxAgeMs) {
  const sameSite = env.cookieSameSite === 'none' ? 'none' : 'lax';
  return {
    httpOnly: true,
    sameSite,
    secure: env.isProd || sameSite === 'none',
    maxAge: maxAgeMs,
    path: '/',
  };
}

function clearCookieOptions() {
  const sameSite = env.cookieSameSite === 'none' ? 'none' : 'lax';
  return {
    path: '/',
    sameSite,
    secure: env.isProd || sameSite === 'none',
  };
}

export async function issueSessionTokens({ user, req, res, familyId = crypto.randomUUID() }) {
  const oauthVault = await DeveloperVault.findOne({ category: 'oauth' }).lean();
  const days = Number(oauthVault?.publicConfig?.sessionExpiryDays || 7);

  const accessToken = jwt.sign(
    { sub: String(user._id), role: user.role, tv: user.tokenVersion || 0 },
    env.jwtAccessSecret,
    { expiresIn: '15m' }
  );

  const rawRefresh = crypto.randomBytes(48).toString('hex');
  await RefreshSession.create({
    userId: user._id,
    tokenHash: hashToken(rawRefresh),
    familyId,
    userAgent: req.headers['user-agent'] || '',
    ip: req.ip || '',
    expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
  });

  res.cookie('access_token', accessToken, cookieOptions(15 * 60 * 1000));
  res.cookie('refresh_token', rawRefresh, cookieOptions(days * 24 * 60 * 60 * 1000));
  return { accessToken };
}

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(6).max(20).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

router.post('/register', authRateLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.validated;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const oauthVault = await DeveloperVault.findOne({ category: 'oauth' }).lean();
    const emailVerifReq = Boolean(oauthVault?.publicConfig?.emailVerificationRequired);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      passwordHash,
      role: 'GUEST',
      authMethod: 'EMAIL',
      isVerified: !emailVerifReq,
      status: 'ACTIVE',
    });

    await issueSessionTokens({ user, req, res });
    await writeAudit({ req, user, action: 'USER_REGISTERED', target: user.email });
    return res.status(201).json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', authRateLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validated;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ ok: false, error: 'Account suspended by hotel administration.' });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(429).json({ ok: false, error: 'Account temporarily locked due to failed attempts.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const update = { failedLoginAttempts: nextAttempts };
      if (nextAttempts >= 5) {
        update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await User.updateOne({ _id: user._id }, update);
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await User.updateOne({ _id: user._id }, { failedLoginAttempts: 0, lockUntil: null });
    }

    await issueSessionTokens({ user, req, res });
    await writeAudit({ req, user, action: 'USER_LOGIN', target: user.email });
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

// Controlled STRICTLY by Super-Admin feature flag `enableDemoRoleSwitcher` (default OFF)
router.post('/demo-login', authRateLimiter, async (req, res, next) => {
  try {
    const settings = await HotelSettings.findById('default').lean();
    if (!settings?.featureFlags?.enableDemoRoleSwitcher) {
      return res.status(403).json({
        ok: false,
        error: 'Demo role login is disabled by Super-Admin in production.',
      });
    }
    const role = String(req.body?.role || 'GUEST').toUpperCase();
    if (!['GUEST', 'STAFF', 'ADMIN', 'DEVELOPER'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'Invalid role.' });
    }
    const user = await User.findOne({ role, status: 'ACTIVE' });
    if (!user) {
      return res.status(404).json({ ok: false, error: `No active ${role} user found.` });
    }
    await issueSessionTokens({ user, req, res });
    await writeAudit({ req, user, action: 'DEMO_ROLE_LOGIN', target: `${user.email} (${role})` });
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/google', authRateLimiter, async (req, res, next) => {
  try {
    const [oauthVault, settings] = await Promise.all([
      DeveloperVault.findOne({ category: 'oauth' }).lean(),
      HotelSettings.findById('default').lean(),
    ]);
    if (!oauthVault?.publicConfig?.googleEnabled) {
      return res.status(403).json({ ok: false, error: 'Google OAuth is disabled in Developer Mode.' });
    }

    let verifiedEmail = '';
    let verifiedName = '';
    let googleSub = '';

    const credential = String(req.body?.credential || '').trim();
    if (credential) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        return res.status(401).json({ ok: false, error: 'Invalid Google OAuth credential.' });
      }
      const payload = await verifyRes.json();
      const expectedAud = oauthVault?.publicConfig?.googleClientId;
      if (expectedAud && payload.aud !== expectedAud) {
        return res.status(401).json({ ok: false, error: 'Google token audience mismatch.' });
      }
      if (payload.email_verified !== 'true' || !payload.email) {
        return res.status(401).json({ ok: false, error: 'Google email is not verified.' });
      }
      verifiedEmail = String(payload.email).trim().toLowerCase();
      verifiedName = String(payload.name || verifiedEmail.split('@')[0]).trim();
      googleSub = String(payload.sub || '');
    } else if (settings?.featureFlags?.enableDemoRoleSwitcher) {
      // Demo email-only shortcut allowed strictly when Super-Admin enables Demo Switcher & never for privileged roles
      verifiedEmail = String(req.body?.email || '').trim().toLowerCase();
      verifiedName = String(req.body?.name || '').trim();
    } else {
      return res.status(400).json({
        ok: false,
        error: 'Verified Google ID token credential required in production.',
      });
    }

    if (!verifiedEmail) {
      return res.status(400).json({ ok: false, error: 'Verified Google email required.' });
    }

    let user = await User.findOne({ email: verifiedEmail });
    if (user && !credential && user.role !== 'GUEST') {
      return res.status(403).json({
        ok: false,
        error: 'Privileged accounts cannot sign in via unverified email fallback.',
      });
    }
    if (!user) {
      user = await User.create({
        name: verifiedName || verifiedEmail.split('@')[0],
        email: verifiedEmail,
        googleId: googleSub,
        role: 'GUEST',
        authMethod: 'GOOGLE',
        isVerified: true,
        status: 'ACTIVE',
      });
    }
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({ ok: false, error: 'Account suspended.' });
    }
    await issueSessionTokens({ user, req, res });
    await writeAudit({ req, user, action: 'GOOGLE_OAUTH_LOGIN', target: user.email });
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.refresh_token;
    if (!rawRefresh) {
      return res.status(401).json({ ok: false, error: 'No refresh session.' });
    }
    const tokenHash = hashToken(rawRefresh);
    const session = await RefreshSession.findOne({ tokenHash });
    if (!session) {
      return res.status(401).json({ ok: false, error: 'Invalid refresh session.' });
    }

    // Reuse detection: if token already revoked, kill the entire session family!
    if (session.revokedAt || session.expiresAt < new Date()) {
      await RefreshSession.updateMany({ familyId: session.familyId }, { revokedAt: new Date() });
      res.clearCookie('access_token', clearCookieOptions());
      res.clearCookie('refresh_token', clearCookieOptions());
      return res.status(401).json({ ok: false, error: 'Session expired or revoked.' });
    }

    const user = await User.findById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      return res.status(401).json({ ok: false, error: 'User unavailable.' });
    }

    session.revokedAt = new Date();
    await session.save();
    await issueSessionTokens({ user, req, res, familyId: session.familyId });
    return res.json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res) => {
  const rawRefresh = req.cookies?.refresh_token;
  if (rawRefresh) {
    await RefreshSession.updateOne({ tokenHash: hashToken(rawRefresh) }, { revokedAt: new Date() });
  }
  res.clearCookie('access_token', clearCookieOptions());
  res.clearCookie('refresh_token', clearCookieOptions());
  res.clearCookie('dev_stepup', clearCookieOptions());
  return res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  try {
    let token = req.cookies?.access_token;
    if (!token && req.cookies?.refresh_token) {
      // Transparently attempt refresh if access cookie expired
      const session = await RefreshSession.findOne({
        tokenHash: hashToken(req.cookies.refresh_token),
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (session) {
        const user = await User.findById(session.userId);
        if (user && user.status === 'ACTIVE') {
          session.revokedAt = new Date();
          await session.save();
          const issued = await issueSessionTokens({ user, req, res, familyId: session.familyId });
          token = issued.accessToken;
        }
      }
    }

    if (!token) {
      return res.json({ ok: true, user: null, devUnlocked: false });
    }
    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub);
    if (!user || user.status !== 'ACTIVE' || user.tokenVersion !== decoded.tv) {
      return res.json({ ok: true, user: null, devUnlocked: false });
    }

    let devUnlocked = false;
    if (user.role === 'DEVELOPER' && req.cookies?.dev_stepup) {
      try {
        const step = jwt.verify(req.cookies.dev_stepup, env.jwtStepUpSecret);
        devUnlocked = step.sub === String(user._id) && step.purpose === 'DEV_STEPUP';
      } catch {
        devUnlocked = false;
      }
    }
    return res.json({ ok: true, user: sanitizeUser(user), devUnlocked });
  } catch {
    return res.json({ ok: true, user: null, devUnlocked: false });
  }
});

// Secure Forgot Password (SHA-256 hashed 32-byte token + 15m TTL + Bcrypt-12 reset + session invalidation)
router.post(
  '/forgot-password',
  authRateLimiter,
  validate(z.object({ email: z.string().email() })),
  async (req, res, next) => {
    try {
      const email = req.validated.email.toLowerCase();
      const user = await User.findOne({ email });
      let testPreviewToken;

      if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        await VerificationToken.create({
          userId: user._id,
          email,
          type: 'PASSWORD_RESET',
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        });
        const publicOrigin =
          process.env.CLIENT_URL?.trim() ||
          (req.get('host') ? `${req.protocol}://${req.get('host')}` : env.clientUrl);
        const resetUrl = `${publicOrigin.replace(/\/+$/, '')}/reset-password?token=${rawToken}`;
        await dispatchEmail({
          to: email,
          subject: 'Reset Your Hotel Account Password',
          text: `Use this link within 15 minutes to reset your password: ${resetUrl}`,
        });
        await writeAudit({ req, user, action: 'PASSWORD_RESET_REQUESTED', target: email });
        if (process.env.NODE_ENV === 'test') {
          testPreviewToken = rawToken;
        }
      }

      return res.json({
        ok: true,
        message: 'If an account exists for that email, a secure reset link has been dispatched.',
        ...(testPreviewToken ? { testPreviewToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  authRateLimiter,
  validate(
    z.object({
      token: z.string().min(16),
      newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    })
  ),
  async (req, res, next) => {
    try {
      const { token, newPassword } = req.validated;
      const record = await VerificationToken.findOne({
        tokenHash: hashToken(token),
        type: 'PASSWORD_RESET',
        usedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (!record) {
        return res.status(400).json({ ok: false, error: 'Reset token is invalid or expired.' });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      const user = await User.findByIdAndUpdate(
        record.userId,
        { passwordHash, $inc: { tokenVersion: 1 }, failedLoginAttempts: 0, lockUntil: null },
        { new: true }
      );
      record.usedAt = new Date();
      await record.save();
      // Revoke all refresh sessions on password change!
      await RefreshSession.updateMany({ userId: record.userId }, { revokedAt: new Date() });

      await writeAudit({ req, user, action: 'PASSWORD_RESET_COMPLETED', target: record.email });
      return res.json({ ok: true, message: 'Password updated cleanly. Please sign in.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/verify-auth-check', verifyAuth, (req, res) => {
  res.json({ ok: true, user: sanitizeUser(req.user) });
});

export default router;
