import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

let mongodInstance = null;

export async function connectDatabase({ ephemeral = false } = {}) {
  if (mongoose.connection.readyState === 1) {
    return { uri: env.mongoUri || 'embedded', embedded: Boolean(mongodInstance) };
  }

  let uri = env.mongoUri?.trim();
  let embedded = false;

  if (!uri || ephemeral) {
    embedded = true;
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
    serverSelectionTimeoutMS: 8000,
  });

  return { uri, embedded };
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongodInstance) {
    await mongodInstance.stop();
    mongodInstance = null;
  }
}
