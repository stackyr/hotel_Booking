import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let mongodInstance = null;

function ensureNonLoopbackDns() {
  try {
    const servers = dns.getServers();
    const onlyLoopback =
      servers.length === 0 || servers.every((s) => s === '127.0.0.1' || s === '::1');
    if (onlyLoopback) {
      dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
    }
  } catch {
    // Ignore if environment disallows overriding DNS servers
  }
}

async function resolveSrvMongoUri(srvUri) {
  const parsed = new URL(srvUri);
  if (parsed.protocol !== 'mongodb+srv:') return srvUri;

  const resolver = new dns.promises.Resolver();
  resolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);

  const [srvRecords, txtRecords] = await Promise.all([
    resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`),
    resolver.resolveTxt(parsed.hostname).catch(() => []),
  ]);

  if (!srvRecords.length) {
    throw new Error(`No SRV records returned for ${parsed.hostname}`);
  }

  const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(',');
  const txtQuery = txtRecords.map((chunks) => chunks.join('')).join('&');
  const merged = new URLSearchParams(txtQuery);
  if (!merged.has('tls') && !merged.has('ssl')) {
    merged.set('tls', 'true');
  }
  for (const [k, v] of parsed.searchParams.entries()) {
    merged.set(k, v);
  }

  const auth = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ''}@`
    : '';
  const dbPath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/';
  const queryStr = merged.toString();
  return `mongodb://${auth}${hosts}${dbPath}${queryStr ? `?${queryStr}` : ''}`;
}

export async function connectDatabase({ ephemeral = false } = {}) {
  if (mongoose.connection.readyState === 1) {
    return { uri: env.mongoUri || 'embedded', embedded: Boolean(mongodInstance) };
  }

  if (globalThis.__hotelMongoConnectPromise) {
    return globalThis.__hotelMongoConnectPromise;
  }

  const doConnect = async () => {
    let uri = env.mongoUri?.trim();
    let embedded = false;

    if (!uri || ephemeral) {
      if ((env.isProd || env.isVercel) && !ephemeral) {
        const err = new Error('MONGO_URI environment variable is required in production/Vercel deployment.');
        err.statusCode = 503;
        throw err;
      }

      embedded = true;
      let MongoMemoryServer;
      try {
        ({ MongoMemoryServer } = await import('mongodb-memory-server'));
      } catch {
        throw new Error('mongodb-memory-server is not installed. Provide MONGO_URI in .env or install devDependencies.');
      }

      if (ephemeral) {
        mongodInstance = await MongoMemoryServer.create();
      } else {
        const dbDir = path.resolve(process.cwd(), '.mongodb-data');
        fs.mkdirSync(dbDir, { recursive: true });
        mongodInstance = await MongoMemoryServer.create({
          instance: {
            dbPath: dbDir,
            storageEngine: 'wiredTiger',
          },
        });
      }
      uri = mongodInstance.getUri('hotel_booking');
    }

    const connectOpts = {
      autoIndex: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    };

    if (!embedded && uri.startsWith('mongodb+srv://')) {
      ensureNonLoopbackDns();
    }

    try {
      await mongoose.connect(uri, connectOpts);
    } catch (err) {
      const isSrvLookupErr =
        !embedded &&
        uri.startsWith('mongodb+srv://') &&
        (err?.syscall === 'querySrv' || /querySrv/i.test(err?.message || ''));
      if (!isSrvLookupErr) throw err;

      // Windows / Node c-ares sometimes defaults DNS to 127.0.0.1 and refuses SRV queries;
      // resolve SRV/TXT records explicitly via public resolvers and connect via standard seedlist URI.
      uri = await resolveSrvMongoUri(uri);
      await mongoose.connect(uri, connectOpts);
    }

    return { uri, embedded };
  };

  globalThis.__hotelMongoConnectPromise = doConnect().catch((err) => {
    globalThis.__hotelMongoConnectPromise = null;
    throw err;
  });

  return globalThis.__hotelMongoConnectPromise;
}

export async function disconnectDatabase() {
  globalThis.__hotelMongoConnectPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongodInstance) {
    await mongodInstance.stop();
    mongodInstance = null;
  }
}
