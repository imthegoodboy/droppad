import { Client } from '@neondatabase/serverless';

let listener;

// Share a single direct Postgres connection across streams on this instance.
export function subscribe(wake, disconnect) {
  if (!listener) listener = openListener();
  const current = listener;
  const subscriber = { wake, disconnect };
  clearTimeout(current.idle);
  current.subscribers.add(subscriber);

  return {
    ready: current.ready,
    release() {
      current.subscribers.delete(subscriber);
      if (listener === current && !current.subscribers.size) {
        current.idle = setTimeout(() => closeListener(current), 5000);
      }
    },
  };
}

function openListener() {
  const database = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
  const direct = new URL(database || process.env.DATABASE_URL);
  direct.hostname = direct.hostname.replace(/-pooler\./, '.');
  const client = new Client({ connectionString: direct.href, connectionTimeoutMillis: 8000, query_timeout: 8000 });
  const current = { client, subscribers: new Set() };
  client.on('notification', () => {
    for (const subscriber of current.subscribers) subscriber.wake();
  });
  client.on('error', (error) => closeListener(current, error));
  client.on('end', () => closeListener(current));
  current.ready = client.connect().then(() => client.query('listen droppad_items')).catch((error) => {
    closeListener(current, error);
    throw error;
  });
  return current;
}

function closeListener(current, error) {
  if (listener !== current) return;
  listener = undefined;
  clearTimeout(current.idle);
  if (error) console.error('DropPad live database connection failed:', error.message);
  for (const subscriber of current.subscribers) subscriber.disconnect();
  void current.client.end().catch(() => {});
}
