// GET /results?key=… → the tally as a small page. RESULTS_KEY is a Vercel env var; the full link is what gets shared.
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const sameKey = (a, b) => !!b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export async function GET(request) {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!sameKey(key, process.env.RESULTS_KEY)) return new Response('This link is not valid.', { status: 401 });

  const [r] = await sql`select count(*)::int as total,
      count(*) filter (where choice = 1)::int as a1, count(*) filter (where choice = 2)::int as a2,
      coalesce(round(avg(heard1)), 0)::int as h1, coalesce(round(avg(heard2)), 0)::int as h2, max(created_at) as last
    from anthem_votes`;
  const pct = (n) => (r.total ? Math.round((100 * n) / r.total) : 0);
  const last = r.last
    ? new Date(r.last).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST'
    : 'No votes yet';
  const row = (n, votes, heard) => `
    <div class="row"><h2>Anthem ${n}</h2><p class="n">${votes} <span>${votes === 1 ? 'vote' : 'votes'} · ${pct(votes)}%</span></p>
      <div class="bar"><i style="width:${pct(votes)}%"></i></div><p class="h">Played for ${mmss(heard)} on average</p></div>`;

  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Anthem poll results · Zydus at 75</title>
<style>
  @font-face { font-family: Exo; src: url(/fonts/exo-var.woff2) format('woff2'); font-weight: 100 900; font-display: swap; }
  body { margin: 0; background: #fff; color: #4a4a4a; font: 400 16px/1.5 Exo, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  main { max-width: 36rem; margin: 0 auto; padding: 2.5rem 1.25rem; }
  h1 { color: #17363a; font: 700 clamp(1.75rem, 6vw, 2.25rem)/1.15 Exo, system-ui, sans-serif; margin: .25rem 0 1.5rem; }
  .k { color: #646464; margin: 0; }
  .k:first-child { color: #007f85; font-weight: 650; }
  .row { padding: 1.25rem 0; border-top: 1px solid #dcefef; }
  h2 { color: #17363a; font: 650 1.25rem/1.2 Exo, system-ui, sans-serif; margin: 0; }
  .n { color: #17363a; font-size: 2.5rem; font-weight: 700; margin: .25rem 0 .5rem; font-variant-numeric: tabular-nums; }
  .n span { font-size: 1rem; font-weight: 400; color: #646464; }
  .bar { height: .625rem; background: #e3f3f4; border-radius: 1rem; overflow: hidden; }
  .bar i { display: block; height: 100%; background: #009da4; }
  .h { color: #646464; font-size: .875rem; margin: .5rem 0 0; }
  a { color: #007f85; font-weight: 600; }
</style></head><body><main data-total="${r.total}">
<p class="k">Zydus at 75 · anthem poll</p>
<h1>${r.total} ${r.total === 1 ? 'person has' : 'people have'} voted</h1>
${row(1, r.a1, r.h1)}${row(2, r.a2, r.h2)}
<p class="k" style="border-top:1px solid #dcefef;padding-top:1.25rem">Last vote: ${last}. <a href="">Refresh</a></p>
</main></body></html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
  });
}
