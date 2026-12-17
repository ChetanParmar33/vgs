import { getStore } from '@netlify/blobs';
import { upsert } from '../../public/rules.mjs';

const KEY = 'all'; // ponytail: whole list in one blob; fine for a 9-day offer (~hundreds of rows)
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export default async (req) => {
  const store = getStore({ name: 'bookings', consistency: 'strong' });
  if (req.method === 'GET') return json((await store.get(KEY, { type: 'json' })) ?? []);
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const { action, id, booking } = await req.json().catch(() => ({}));
  // Read-modify-write with etag, so two phones saving at once can't overwrite each other.
  for (let i = 0; i < 5; i++) {
    const cur = await store.getWithMetadata(KEY, { type: 'json' });
    const list = cur?.data ?? [];
    let next;
    try {
      next = action === 'delete'
        ? list.filter((b) => b.id !== id)
        : upsert(list, booking ?? {}, id, new Date().toISOString());
    } catch (e) {
      return json({ error: e.message, errors: e.errors }, 400);
    }
    const { modified } = await store.setJSON(KEY, next, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (modified) return json(next);
  }
  return json({ error: 'Server busy, try again' }, 409);
};

export const config = { path: '/api/bookings' };
