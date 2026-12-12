// Self-check against a running server (npm run dev first): bad votes refused, one vote per browser, results locked.
// Deletes its own test vote. Usage: npm run check [-- http://localhost:5190]
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const BASE = process.argv[2] || 'http://localhost:5190';
const sql = neon(process.env.DATABASE_URL);
const vote = (body) => fetch(`${BASE}/api/vote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const total = async () => +(await (await fetch(`${BASE}/results?key=${process.env.RESULTS_KEY}`)).text()).match(/data-stamp="(\d+)-/)[1];

const voter = crypto.randomUUID();
try {
  assert.equal((await vote({ voter, choice: 3 })).status, 400, 'choice 3 refused');
  assert.equal((await vote({ voter: 'not-a-uuid', choice: 1 })).status, 400, 'bad voter id refused');
  assert.equal((await fetch(`${BASE}/api/vote`, { method: 'POST', body: 'null' })).status, 400, 'empty body refused');
  assert.equal((await fetch(`${BASE}/results`)).status, 401, 'results without key locked');
  assert.equal((await fetch(`${BASE}/results?key=wrong`)).status, 401, 'results with wrong key locked');
  const before = await total();
  assert.deepEqual(await (await vote({ voter, choice: 2, heard1: 20, heard2: 31 })).json(), { ok: true, choice: 2 });
  assert.deepEqual(await (await vote({ voter, choice: 1 })).json(), { ok: true, already: true, choice: 2 }, 'second vote ignored');
  assert.equal(await total(), before + 1, 'results count the vote once');
  console.log('check ok');
} finally {
  await sql`delete from anthem_votes where voter_id = ${voter}`;
}
