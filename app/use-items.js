import { useCallback, useEffect, useState } from 'react';
import { itemCursor, START_CURSOR } from './item-cursor';

async function getPage(before, signal) {
  const params = new URLSearchParams({ page: '1' });
  if (before) params.set('before', before);
  const response = await fetch(`/api/items?${params}`, { signal });
  if (!response.ok) throw new Error('Could not load messages');
  return response.json();
}

function newestFirst(a, b) {
  if (a.time !== b.time) return a.time > b.time ? -1 : 1;
  return a.id > b.id ? -1 : 1;
}

export default function useItems(feed, older) {
  const [items, setItems] = useState(null);
  const [before, setBefore] = useState(null);
  const addItems = useCallback((received) => setItems((current) => {
    if (!current) return [...received].sort(newestFirst);
    if (!received.length) return current;
    const merged = new Map(current.map((item) => [item.id, item]));
    for (const item of received) if (!merged.has(item.id)) merged.set(item.id, item);
    return merged.size === current.length ? current : [...merged.values()].sort(newestFirst);
  }), []);

  useEffect(() => {
    const pending = new AbortController();
    let stream;
    let retry;
    let cursor;

    function connect() {
      stream = new EventSource(`/api/items/stream?${new URLSearchParams({ after: cursor })}`);
      stream.addEventListener('items', (event) => {
        cursor = event.lastEventId;
        addItems(JSON.parse(event.data));
      });
      stream.onerror = () => {
        if (stream.readyState === EventSource.CLOSED) retry = setTimeout(connect, 2000);
      };
    }

    async function start() {
      try {
        const page = await getPage(null, pending.signal);
        if (pending.signal.aborted) return;
        addItems(page.items);
        setBefore(page.before);
        cursor = page.items.length ? itemCursor(page.items[0]) : START_CURSOR;
        connect();
      } catch {
        if (!pending.signal.aborted) retry = setTimeout(start, 2000);
      }
    }

    void start();
    return () => {
      pending.abort();
      clearTimeout(retry);
      stream?.close();
    };
  }, [addItems]);

  useEffect(() => {
    if (!before || !feed.current || !older.current) return;
    const pending = new AbortController();
    let retry;

    async function loadOlder() {
      try {
        const page = await getPage(before, pending.signal);
        if (pending.signal.aborted) return;
        addItems(page.items);
        setBefore(page.before);
      } catch {
        if (!pending.signal.aborted) retry = setTimeout(loadOlder, 2000);
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void loadOlder();
    }, { root: feed.current, rootMargin: '300px 0px' });
    observer.observe(older.current);
    return () => {
      observer.disconnect();
      pending.abort();
      clearTimeout(retry);
    };
  }, [addItems, before, feed, older]);

  return { items, addItems };
}
