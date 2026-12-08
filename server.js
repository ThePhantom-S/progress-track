import http from 'node:http';
import { createStoreFromEnv } from './src/store/index.js';
import { createAppHandler } from './src/app.js';

const PORT = Number(process.env.PORT || 3000);
const HOST =
  process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');

const store = createStoreFromEnv();
const server = http.createServer(createAppHandler(store));
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;

async function pruneSessionsSafely() {
  try {
    await store.pruneExpiredSessions();
  } catch (err) {
    console.warn('Expired session cleanup skipped:', err.message);
  }
}

const cleanupInterval = setInterval(pruneSessionsSafely, 6 * 60 * 60 * 1000);
cleanupInterval.unref();

server.listen(PORT, HOST, () => {
  console.log(`Team Progress Tracker running at http://${HOST}:${PORT}`);
  console.log(`Database backend: ${store.kind}`);
  pruneSessionsSafely();
});

function shutdown() {
  clearInterval(cleanupInterval);
  server.close(async () => {
    await store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
