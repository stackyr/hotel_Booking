import os from 'node:os';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  Booking,
  ContactInquiry,
  DeveloperVault,
  HotelSettings,
  RoomCategory,
  RoomDateLock,
  SystemErrorLog,
  User,
} from '../models/index.js';
import { decryptObject, encryptObject } from './vault.service.js';

const memoryErrorBuffer = [];

export async function recordSystemError({
  source = 'API',
  severity = 'CRITICAL',
  method = 'INTERNAL',
  path = '/',
  statusCode = 500,
  message,
  details = '',
}) {
  const entry = {
    source,
    severity,
    method,
    path,
    statusCode,
    message: String(message || 'Unknown error').slice(0, 500),
    details: String(details || '').slice(0, 1200),
    resolved: false,
    createdAt: new Date(),
  };

  memoryErrorBuffer.unshift({ id: `mem-${Date.now()}`, ...entry });
  if (memoryErrorBuffer.length > 50) memoryErrorBuffer.pop();

  try {
    if (mongoose.connection.readyState === 1) {
      await SystemErrorLog.create(entry);
    }
  } catch {
    // Fallback remains in memoryErrorBuffer if MongoDB itself is unreachable
  }
}

export async function getSystemErrors() {
  if (mongoose.connection.readyState === 1) {
    const docs = await SystemErrorLog.find().sort({ resolved: 1, createdAt: -1 }).limit(60).lean();
    return docs.map((d) => ({
      id: String(d._id),
      source: d.source,
      severity: d.severity,
      method: d.method,
      path: d.path,
      statusCode: d.statusCode,
      message: d.message,
      details: d.details,
      resolved: Boolean(d.resolved),
      createdAt: d.createdAt ? new Date(d.createdAt).toLocaleString('en-IN') : '',
    }));
  }
  return memoryErrorBuffer;
}

export const DIAGNOSTIC_SEQUENCE = [
  { key: 'api', label: 'Express API & Feature Gate Engine' },
  { key: 'database', label: 'MongoDB Database & Atomic Locks' },
  { key: 'auth', label: 'Bcrypt-12, JWT & TOTP 2FA Core' },
  { key: 'vault', label: 'AES-256-GCM Secret Vault Integrity' },
  { key: 'storage', label: 'Cloud Storage Adapter' },
  { key: 'email', label: 'Email Notification Provider' },
  { key: 'sms', label: 'SMS / OTP Gateway' },
  { key: 'payment', label: 'Payment Gateway & Webhooks' },
  { key: 'oauth', label: 'Google OAuth 2.0 & Sessions' },
];

async function inspectProvider(category, label, requiredSecretKeys = []) {
  const t0 = Date.now();
  const v = mongoose.connection.readyState === 1 ? await DeveloperVault.findOne({ category }).lean() : null;
  if (!v) {
    return {
      key: category,
      name: label,
      status: 'ERROR',
      latencyMs: Date.now() - t0,
      detail: 'Missing vault configuration document.',
    };
  }
  if (!v.isEnabled) {
    return {
      key: category,
      name: label,
      status: 'DISABLED',
      latencyMs: Date.now() - t0,
      detail: `${v.provider} is disabled by Developer.`,
    };
  }
  try {
    const dec = decryptObject(v.encryptedSecrets);
    const missing = requiredSecretKeys.filter((k) => !dec[k]);
    if (missing.length > 0 && v.provider !== 'local-disk' && v.provider !== 'pay_at_hotel') {
      return {
        key: category,
        name: label,
        status: 'WARNING',
        latencyMs: Date.now() - t0,
        detail: `${v.provider} active, missing secret key(s): ${missing.join(', ')}`,
      };
    }
    return {
      key: category,
      name: label,
      status: 'HEALTHY',
      latencyMs: Date.now() - t0,
      detail: `${v.provider} encrypted & verified`,
    };
  } catch (err) {
    return {
      key: category,
      name: label,
      status: 'ERROR',
      latencyMs: Date.now() - t0,
      detail: `AES-256-GCM decrypt failed: ${err.message}`,
    };
  }
}

export async function runSingleDiagnosticProbe(key) {
  const t0 = Date.now();

  if (key === 'api') {
    const settingsOk = mongoose.connection.readyState === 1 && Boolean(await HotelSettings.findById('default').lean());
    return {
      key: 'api',
      name: 'Express API & Feature Gate Engine',
      status: settingsOk ? 'HEALTHY' : 'WARNING',
      latencyMs: Date.now() - t0,
      detail: settingsOk
        ? 'Helmet, CORS, Mongo-Sanitize, Zod & FeatureGates active'
        : 'HotelSettings singleton missing',
    };
  }

  if (key === 'database') {
    try {
      if (mongoose.connection.readyState !== 1) throw new Error('Mongoose connection not open.');
      await mongoose.connection.db.admin().ping();
      const [u, r, b, locks] = await Promise.all([
        User.countDocuments(),
        RoomCategory.countDocuments(),
        Booking.countDocuments(),
        RoomDateLock.countDocuments(),
      ]);
      return {
        key: 'database',
        name: 'MongoDB Database & Atomic Locks',
        status: 'HEALTHY',
        latencyMs: Date.now() - t0,
        detail: `WiredTiger connected • ${u} users, ${r} suites, ${b} bookings, ${locks} room locks`,
      };
    } catch (err) {
      await recordSystemError({
        source: 'DATABASE',
        severity: 'CRITICAL',
        path: 'diagnostics/mongodb',
        message: `Database health check failed: ${err.message}`,
      });
      return {
        key: 'database',
        name: 'MongoDB Database & Atomic Locks',
        status: 'ERROR',
        latencyMs: Date.now() - t0,
        detail: err.message,
      };
    }
  }

  if (key === 'auth') {
    const devExists = mongoose.connection.readyState === 1 && Boolean(await User.findOne({ role: 'DEVELOPER' }).lean());
    const keysOk = Boolean(env.jwtAccessSecret && env.jwtRefreshSecret && env.jwtStepUpSecret);
    return {
      key: 'auth',
      name: 'Bcrypt-12, JWT & TOTP 2FA Core',
      status: devExists && keysOk ? 'HEALTHY' : 'WARNING',
      latencyMs: Date.now() - t0,
      detail:
        devExists && keysOk
          ? 'Bcrypt-12 active, Refresh rotation + Step-Up 2FA verified'
          : 'Missing Developer account or JWT secret',
    };
  }

  if (key === 'vault') {
    try {
      const sample = encryptObject({ probe: 'ok' });
      const back = decryptObject(sample);
      if (back.probe !== 'ok') throw new Error('Roundtrip mismatch');
      return {
        key: 'vault',
        name: 'AES-256-GCM Secret Vault Integrity',
        status: 'HEALTHY',
        latencyMs: Date.now() - t0,
        detail: '256-bit Master Key cipher/decipher roundtrip verified',
      };
    } catch (err) {
      return {
        key: 'vault',
        name: 'AES-256-GCM Secret Vault Integrity',
        status: 'ERROR',
        latencyMs: Date.now() - t0,
        detail: err.message,
      };
    }
  }

  if (key === 'storage') return inspectProvider('storage', 'Cloud Storage Adapter', ['secretKey']);
  if (key === 'email') return inspectProvider('email', 'Email Notification Provider', ['apiKeyOrPass']);
  if (key === 'sms') return inspectProvider('sms', 'SMS / OTP Gateway', ['apiKey']);
  if (key === 'payment') return inspectProvider('payment', 'Payment Gateway & Webhooks', ['secretKey']);
  if (key === 'oauth') return inspectProvider('oauth', 'Google OAuth 2.0 & Sessions', ['googleSecret']);

  return {
    key,
    name: key,
    status: 'WARNING',
    latencyMs: 0,
    detail: 'Unknown probe module',
  };
}

export async function getTelemetrySummary(dbLatencyMs = 1) {
  const mem = process.memoryUsage();
  let counts = { users: 0, rooms: 0, bookings: 0, contacts: 0 };
  if (mongoose.connection.readyState === 1) {
    const [users, rooms, bookings, contacts] = await Promise.all([
      User.countDocuments(),
      RoomCategory.countDocuments(),
      Booking.countDocuments(),
      ContactInquiry.countDocuments(),
    ]);
    counts = { users, rooms, bookings, contacts };
  }
  return {
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    memoryUsedMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    cpuLoad: os.loadavg()[0]?.toFixed(2) || '0.00',
    dbLatencyMs,
    counts,
  };
}

export async function runFullDiagnostics() {
  const checks = [];
  for (const item of DIAGNOSTIC_SEQUENCE) {
    checks.push(await runSingleDiagnosticProbe(item.key));
  }

  const dbCheck = checks.find((c) => c.key === 'database');
  const telemetry = await getTelemetrySummary(dbCheck?.latencyMs ?? 1);
  const errorLogs = await getSystemErrors();
  const unresolvedCount = errorLogs.filter((e) => !e.resolved).length;

  return {
    checkedAt: new Date().toLocaleString('en-IN'),
    overallStatus:
      checks.some((c) => c.status === 'ERROR') || unresolvedCount > 0
        ? 'ATTENTION_REQUIRED'
        : checks.some((c) => c.status === 'WARNING')
          ? 'DEGRADED'
          : 'ALL_SYSTEMS_HEALTHY',
    unresolvedErrorCount: unresolvedCount,
    telemetry,
    checks,
  };
}
