// POST { voter, choice, heard1, heard2 } → stores one vote per browser. `voter` is a random id the page keeps in
// localStorage; heard1/heard2 are the seconds of each anthem actually played.
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const secs = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(Math.round(n), 3600)) : 0);
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function POST(request) {
  const b = (await request.json().catch(() => null)) || {};
  const voter = String(b.voter || '').toLowerCase();
  if (!UUID.test(voter) || ![1, 2].includes(b.choice)) return json({ error: 'Not a valid vote.' }, 400);

  // ponytail: one vote per browser, not per person; a login is the upgrade if repeat voting ever matters
  const [row] = await sql`insert into anthem_votes (voter_id, choice, heard1, heard2)
    values (${voter}, ${b.choice}, ${secs(b.heard1)}, ${secs(b.heard2)})
    on conflict (voter_id) do nothing returning choice`;
  if (row) return json({ ok: true, choice: row.choice });
  const [prev] = await sql`select choice from anthem_votes where voter_id = ${voter}`;
  return json({ ok: true, already: true, choice: prev.choice });
}
