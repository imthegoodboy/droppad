import { neon } from '@neondatabase/serverless';
import { START_CURSOR } from '../item-cursor';

const PAGE_SIZE = 30;
let client;
const sql = () => (client ??= neon(process.env.DATABASE_URL));

// Keep the full timestamp precision for cursors and use the same shape across routes.
const columns = `id, kind, text, name, url, download_url as "downloadUrl",
  to_char(time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as time`;

export function readAllItems() {
  return sql().query(`select ${columns} from items order by items.time desc, id desc`);
}

export async function readItemPage({ before, after, fetchOptions } = {}) {
  const cursor = before || after;
  const ascending = Boolean(after);
  const bounds = cursor && cursor !== START_CURSOR;
  const filter = bounds ? `where (time, id) ${ascending ? '>' : '<'} ($1::timestamptz, $2)` : '';
  const order = ascending ? 'time, id' : 'time desc, id desc';
  const values = bounds ? cursor.split('/') : [];

  // Bound the transfer per page even when individual messages are large. The
  // first row always fits on its own page, and the next cursor resumes after it.
  const rows = await sql().query(`
    with candidates as (
      select id, time, coalesce(octet_length(text), 0) + 1024 as bytes
      from items ${filter} order by ${order} limit ${PAGE_SIZE + 1}
    ), ranked as (
      select id, row_number() over (order by ${order}) as position, count(*) over () as total,
        sum(bytes) over (order by ${order}) as total_bytes
      from candidates
    )
    select ${columns}, position < total as "hasMore" from ranked join items using (id)
    where position = 1 or (position <= ${PAGE_SIZE} and total_bytes <= 524288)
    order by position`, values, { fetchOptions });
  return { items: rows.map(({ hasMore, ...item }) => item), hasMore: rows.at(-1)?.hasMore ?? false };
}

export async function insertItem({ id, kind, text = null, name = null, url = null, downloadUrl = null }) {
  const [, rows] = await sql().transaction((tx) => [
    // Allocate timestamps in commit order so a reconnect can safely resume after its cursor.
    tx`select pg_advisory_xact_lock(hashtext('droppad_items_write'))`,
    tx.query(`
      with saved as (
        insert into items (id, kind, text, name, url, download_url, time)
        values ($1, $2, $3, $4, $5, $6,
          greatest(clock_timestamp(), (select max(time) from items) + interval '1 microsecond'))
        on conflict (id) do nothing
        returning *
      )
      select ${columns}, pg_notify('droppad_items', id) from saved`,
    [id, kind, text, name, url, downloadUrl]),
  ]);

  const [row] = rows.length ? rows : await sql().query(`select ${columns} from items where id = $1`, [id]);
  if (!row || row.kind !== kind || row.text !== text || row.url !== url) return null;
  const { pg_notify: notification, ...item } = row;
  return item;
}
