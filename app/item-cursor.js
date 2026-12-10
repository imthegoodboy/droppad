export const START_CURSOR = 'start';

export const itemCursor = (item) => `${item.time}/${item.id}`;

export function validCursor(cursor) {
  if (typeof cursor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z\/[\w-]{1,80}$/.test(cursor)) return false;
  const time = new Date(cursor.split('/')[0]);
  return Number.isFinite(time.getTime()) && time.toISOString().slice(0, 19) === cursor.slice(0, 19);
}
