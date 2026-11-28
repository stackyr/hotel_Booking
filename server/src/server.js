import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { ensureInitialDatabaseSeed } from './services/seed.service.js';
import { createApp } from './app.js';

async function bootstrap() {
  const dbInfo = await connectDatabase();
  await ensureInitialDatabaseSeed();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `[Hotel API] Listening on http://localhost:${env.port} | MongoDB: ${
        dbInfo.embedded ? 'Embedded WiredTiger (.mongodb-data)' : 'External URI'
      }`
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Hotel API] Boot failed:', err);
  process.exit(1);
});
