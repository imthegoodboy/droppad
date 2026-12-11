import { randomUUID } from 'node:crypto';
import { head } from '@vercel/blob';
import { itemCursor, validCursor } from '../../item-cursor';
import { MAX_TEXT_LENGTH, TEXT_LIMIT_MESSAGE } from '../../text-limit';
import { insertItem, readAllItems, readItemPage } from '../database';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  if (!params.has('page')) return Response.json(await readAllItems(), { headers });

  const before = params.get('before');
  if (before !== null && !validCursor(before)) return Response.json({ error: 'Bad cursor' }, { status: 400 });

  const { items, hasMore } = await readItemPage({ before });
  return Response.json({ items, before: hasMore ? itemCursor(items.at(-1)) : null }, { headers });
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const id = body?.id ?? randomUUID();
  if (typeof id !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) {
    return Response.json({ error: 'Bad message ID' }, { status: 400 });
  }

  let item;
  if (typeof body?.text === 'string') {
    if (body.text.length > MAX_TEXT_LENGTH) {
      return Response.json({ error: TEXT_LIMIT_MESSAGE }, { status: 413 });
    }
    if (!body.text.trim() || body.text.includes('\0')) return Response.json({ error: 'Bad text' }, { status: 400 });
    item = await insertItem({ id, kind: 'text', text: body.text });
  } else if (typeof body?.url === 'string') {
    const blob = await head(body.url).catch(() => null);
    if (!blob || !blob.pathname.startsWith('files/')) return Response.json({ error: 'Bad file' }, { status: 400 });
    item = await insertItem({
      id, kind: 'file', name: blob.pathname.split('/').pop(), url: blob.url, downloadUrl: blob.downloadUrl,
    });
  } else {
    return Response.json({ error: 'Nothing to save' }, { status: 400 });
  }

  if (!item) return Response.json({ error: 'Message ID already used' }, { status: 409 });
  return Response.json({ ok: true, item }, { headers });
}
