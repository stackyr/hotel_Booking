import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const isVercel = Boolean(process.env.VERCEL);

const requiredProdVars = [
  'MONGO_URI',
  'MASTER_ENCRYPTION_KEY',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_STEPUP_SECRET',
];

const missingProdVars = isProd
  ? requiredProdVars.filter((key) => !String(process.env[key] || '').trim())
  : [];

if (missingProdVars.length > 0 && !isVercel) {
  throw new Error(
    `FATAL: Missing required production environment variables: ${missingProdVars.join(', ')}`
  );
}

function buildClientUrl() {
  const explicit = String(process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)[0];
  if (explicit) return explicit;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return 'http://localhost:5173';
}

function buildAllowedOrigins() {
  const origins = new Set();
  for (const part of String(process.env.CLIENT_URL || '').split(',')) {
    const clean = part.trim().replace(/\/+$/, '');
    if (clean) origins.add(clean);
  }
  for (const host of [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]) {
    if (host) origins.add(`https://${String(host).trim().replace(/^https?:\/\//, '')}`);
  }
  if (!isProd) {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }
  return [...origins];
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  isVercel,
  missingProdVars,
  clientUrl: buildClientUrl(),
  allowedOrigins: buildAllowedOrigins(),
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  mongoUri: process.env.MONGO_URI || '',
  masterKeyHex: isProd
    ? String(process.env.MASTER_ENCRYPTION_KEY || '')
    : process.env.MASTER_ENCRYPTION_KEY ||
      '9c4f8a2e71d0b5e63a1948c7d2f0a518b4e6c9027f3a5d8e1b4c6f9a02d3e571',
  jwtAccessSecret: isProd
    ? String(process.env.JWT_ACCESS_SECRET || '')
    : process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: isProd
    ? String(process.env.JWT_REFRESH_SECRET || '')
    : process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtStepUpSecret: isProd
    ? String(process.env.JWT_STEPUP_SECRET || '')
    : process.env.JWT_STEPUP_SECRET || 'dev_stepup_secret_change_me',
};
