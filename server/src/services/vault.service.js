import crypto from 'node:crypto';
import { env } from '../config/env.js';

function getMasterKey() {
  if (!env.masterKeyHex || env.masterKeyHex.length < 32) {
    throw new Error('MASTER_ENCRYPTION_KEY is missing or too short.');
  }
  const buf = Buffer.from(env.masterKeyHex, 'hex');
  if (buf.length !== 32) {
    return crypto.createHash('sha256').update(env.masterKeyHex).digest();
  }
  return buf;
}

export function encryptObject(payload) {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const json = JSON.stringify(payload ?? {});
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptObject({ ciphertext, iv, authTag }) {
  if (!ciphertext || !iv || !authTag) return {};
  const key = getMasterKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8'));
}

export function maskSecret(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return `•••••${trimmed.slice(-2)}`;
  return `${trimmed.slice(0, 6)}•••••${trimmed.slice(-4)}`;
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}
