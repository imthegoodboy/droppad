import { itemCursor, START_CURSOR, validCursor } from '../../../item-cursor';
import { readItemPage } from '../../database';
import { subscribe } from './listener';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

export function GET(request) {
  let cursor = request.headers.get('last-event-id') || new URL(request.url).searchParams.get('after');
  if (cursor !== START_CURSOR && !validCursor(cursor)) return new Response('Bad cursor', { status: 400 });

  const encoder = new TextEncoder();
  const pending = new AbortController();
  let cleanup;
  const stream = new ReadableStream({
    start(controller) {
      let subscription;
      let heartbeat;
      let timeout;
      let ready = false;
      let dirty = true;
      let reading = false;

      cleanup = (close = true) => {
        if (pending.signal.aborted) return;
        pending.abort();
        subscription?.release();
        clearInterval(heartbeat);
        clearTimeout(timeout);
        request.signal.removeEventListener('abort', cleanup);
        if (close) controller.close();
      };

      const write = (data) => {
        if (pending.signal.aborted) return;
        // Reconnect from the last event the browser received if it falls behind.
        if (controller.desiredSize <= 0) cleanup();
        else controller.enqueue(encoder.encode(data));
      };

      async function flush() {
        if (!ready || reading || pending.signal.aborted) return;
        reading = true;
        try {
          while (dirty && !pending.signal.aborted) {
            dirty = false;
            const { items, hasMore } = await readItemPage({ after: cursor, fetchOptions: { signal: pending.signal } });
            if (items.length) {
              cursor = itemCursor(items.at(-1));
              write(`id: ${cursor}\nevent: items\ndata: ${JSON.stringify(items)}\n\n`);
            }
            dirty ||= hasMore;
          }
        } catch (error) {
          if (!pending.signal.aborted) console.error('DropPad live feed read failed:', error.message);
          cleanup();
        } finally {
          reading = false;
        }
      }

      write('retry: 1000\n: connecting\n\n');
      request.signal.addEventListener('abort', cleanup, { once: true });
      if (request.signal.aborted) return cleanup();
      heartbeat = setInterval(() => write(': heartbeat\n\n'), 15000);
      timeout = setTimeout(cleanup, 55000);

      try {
        subscription = subscribe(() => {
          dirty = true;
          void flush();
        }, cleanup);
        // LISTEN must be active before reading missed rows. A concurrent insert
        // either appears in that read or triggers another read via notification.
        subscription.ready.then(() => {
          if (pending.signal.aborted) return;
          ready = true;
          void flush();
        }, cleanup);
      } catch (error) {
        console.error('DropPad live feed setup failed:', error.message);
        cleanup();
      }
    },
    cancel() {
      cleanup(false);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
