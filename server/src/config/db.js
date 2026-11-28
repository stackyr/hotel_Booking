import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from './env.js';

let mongodInstance = null;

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

    await mongoose.connect(uri, {
      autoIndex: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });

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
