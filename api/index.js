import { createApp } from '../server/src/app.js';

const app = createApp({ ensureDb: true });

export default app;
