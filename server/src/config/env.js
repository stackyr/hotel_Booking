import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.MASTER_ENCRYPTION_KEY || !process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET)) {
  throw new Error('FATAL: MASTER_ENCRYPTION_KEY, JWT_ACCESS_SECRET, and JWT_REFRESH_SECRET must be set in production.');
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || '',
  masterKeyHex:
    process.env.MASTER_ENCRYPTION_KEY ||
    '9c4f8a2e71d0b5e63a1948c7d2f0a518b4e6c9027f3a5d8e1b4c6f9a02d3e571',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtStepUpSecret: process.env.JWT_STEPUP_SECRET || 'dev_stepup_secret_change_me',
};
