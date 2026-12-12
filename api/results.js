// GET /results?key=… → the live poll board: who is ahead, the split, momentum, and how much of each song people heard.
// RESULTS_KEY is a Vercel env var; the full link is what gets shared. The page refetches itself every 15 s.
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const sameKey = (a, b) => !!b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const ist = (d, opts) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...opts });
// "played to the end" = at least 90% of the song (3:11 and 3:53)
const FULL1 = 172, FULL2 = 210;
// Anthem 1 = Zydus teal, Anthem 2 = deep Zydus plum: the pair passes the colour-blind check (ΔE 17), teal + bright
// magenta does not. Labels on teal are near-black, on plum white, both above 4.5:1.
const C1 = '#009da4', C2 = '#7d3a70';

export async function GET(request) {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!sameKey(key, process.env.RESULTS_KEY)) return new Response('This link is not valid.', { status: 401 });

  const [r] = await sql`select count(*)::int as total,
      count(*) filter (where choice = 1)::int as a1, count(*) filter (where choice = 2)::int as a2,
      coalesce(round(avg(heard1)), 0)::int as h1, coalesce(round(avg(heard2)), 0)::int as h2,
      count(*) filter (where heard1 >= ${FULL1})::int as full1, count(*) filter (where heard2 >= ${FULL2})::int as full2,
      count(*) filter (where created_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'))::int as today,
      count(*) filter (where created_at > now() - interval '1 hour')::int as hour,
      max(created_at) as last
    from anthem_votes`;

  const p1 = r.total ? Math.round((100 * r.a1) / r.total) : 0;
  const p2 = r.total ? 100 - p1 : 0;
  const share = (n) => (r.total ? `${Math.round((100 * n) / r.total)}%` : '–');
  const lead = r.a1 === r.a2 ? 0 : r.a1 > r.a2 ? 1 : 2;
  const [hero, label, sub] = !r.total
    ? ['0', 'No votes yet', 'Share the poll link in the WhatsApp groups. Votes show up here as they come in.']
    : !lead
      ? ['50%', "It's a tie", `${r.a1} ${r.a1 === 1 ? 'vote' : 'votes'} each.`]
      : [`${lead === 1 ? p1 : p2}%`, `Anthem ${lead} is ahead`,
         `${lead === 1 ? r.a1 : r.a2} of ${r.total} votes, ${Math.abs(r.a1 - r.a2)} more than Anthem ${3 - lead}.`];
  const last = r.last ? `${ist(r.last, { timeStyle: 'short' })}` : '–';
  const lastDay = r.last ? ist(r.last, { day: 'numeric', month: 'short' }) : 'nothing yet';
  const block = (n, votes, pct, color, ink) => (votes
    ? `<span class="seg" style="flex:${votes};background:${color};color:${ink}" title="Anthem ${n}: ${votes} ${votes === 1 ? 'vote' : 'votes'} (${pct}%)">${pct >= 12 ? `${pct}%` : ''}</span>`
    : '');
  const row = (n, votes, heard, full, color) => `<tr><th scope="row"><i class="sw" style="background:${color}"></i>Anthem ${n}</th>
    <td>${votes}</td><td>${share(votes)}</td><td>${mmss(heard)}</td><td>${r.total ? Math.round((100 * full) / r.total) : 0}%</td></tr>`;

  const main = `<main data-stamp="${r.total}-${r.last ? +new Date(r.last) : 0}">
  <header class="top"><p class="k">Zydus at 75 anthem poll</p><p class="live"><i></i>Live, updates every 15 seconds</p></header>

  <section class="lead">
    <p class="label">${label}</p>
    <p class="hero">${hero}</p>
    <p class="sub">${sub}</p>
    <div class="split" role="img" aria-label="Anthem 1: ${r.a1} votes (${p1}%). Anthem 2: ${r.a2} votes (${p2}%).">
      ${r.total ? block(1, r.a1, p1, C1, '#0b2a2d') + block(2, r.a2, p2, C2, '#fff') : '<span class="seg empty"></span>'}
    </div>
    <ul class="legend"><li><i class="sw" style="background:${C1}"></i>Anthem 1</li><li><i class="sw" style="background:${C2}"></i>Anthem 2</li></ul>
  </section>

  <section class="tiles" aria-label="Momentum">
    <div class="tile"><p>Total votes</p><b>${r.total}</b></div>
    <div class="tile"><p>Today</p><b>${r.today}</b></div>
    <div class="tile"><p>Last hour</p><b>${r.hour}</b></div>
    <div class="tile"><p>Last vote</p><b>${last}</b><small>${lastDay}</small></div>
  </section>

  <section class="detail">
    <h2>By anthem</h2>
    <table>
      <thead><tr><th scope="col">Anthem</th><th scope="col">Votes</th><th scope="col">Share</th><th scope="col">Avg played</th><th scope="col">Full listens</th></tr></thead>
      <tbody>${row(1, r.a1, r.h1, r.full1, C1)}${row(2, r.a2, r.h2, r.full2, C2)}</tbody>
    </table>
    <p class="note">"Avg played" and "Full listens" count every voter's listening to each song, whichever song they voted for.
      A full listen is at least 90% of the song.</p>
  </section>

  <footer>
    <p>Poll link for the groups: <a href="/" target="_blank" rel="noopener">zydus-75-anthem.vercel.app</a>
      <button type="button" class="copy">Copy link</button></p>
    <p>Keep this results link private: anyone who has it can see the count.</p>
  </footer>
</main>`;

  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#eaf7f7"><link rel="icon" href="data:,">
<title>Anthem poll results: Zydus at 75</title>
<style>
  @font-face { font-family: Exo; src: url(/fonts/exo-var.woff2) format('woff2'); font-weight: 100 900; font-display: swap; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #4a4a4a; font: 400 16px/1.5 Exo, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f7fcfc; }
  /* the sky sits on a fixed layer: background-attachment: fixed is ignored on phones */
  body::before { content: ''; position: fixed; inset: 0; z-index: -1;
         background: radial-gradient(60rem 36rem at 100% 0%, #d3eff0 0%, transparent 62%),
                     radial-gradient(46rem 34rem at 0% 100%, #f6e1f0 0%, transparent 62%),
                     linear-gradient(180deg, #f1fafa 0%, #fbfefe 50%, #fdf7fb 100%); }
  main { max-width: 52rem; margin: 0 auto; padding: 1.75rem 1.25rem 3rem; }
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1rem; align-items: baseline; }
  .k { margin: 0; color: #007f85; font-weight: 650; }
  .live { margin: 0; color: #5f6566; font-size: .875rem; display: flex; align-items: center; gap: .5rem; }
  .live i { width: .5rem; height: .5rem; border-radius: 50%; background: #009da4; animation: blink 2s ease-in-out infinite; }
  @keyframes blink { 50% { opacity: .25; } }

  .lead, .tiles .tile, .detail { background: rgba(255, 255, 255, .78); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
                                 border: 1px solid rgba(0, 157, 164, .16); border-radius: 1.5rem; box-shadow: 0 14px 34px -24px rgba(23, 54, 58, .35); }
  .lead { margin-top: 1.25rem; padding: 1.5rem 1.25rem 1.25rem; }
  .label { margin: 0; color: #17363a; font-weight: 700; font-size: clamp(1.25rem, 4.5vw, 1.625rem); }
  .hero { margin: .25rem 0 0; color: #17363a; font-weight: 800; font-size: clamp(4rem, 18vw, 6.5rem); line-height: 1; letter-spacing: -.03em; }
  .sub { margin: .5rem 0 1.25rem; }

  /* one whole, two parts: a tall segmented bar, 2px gap between the blocks */
  .split { display: flex; gap: 2px; height: 28px; }
  .seg { display: flex; align-items: center; padding: 0 .625rem; border-radius: 4px; min-width: 0; overflow: hidden;
         font-weight: 700; font-size: .9375rem; transition: flex-grow .6s cubic-bezier(.2, .7, .2, 1); }
  .seg.empty { flex: 1; background: #e3f3f4; }
  .legend { list-style: none; display: flex; gap: 1.25rem; margin: .75rem 0 0; padding: 0; font-size: .9375rem; color: #17363a; }
  .sw { display: inline-block; width: .75rem; height: .75rem; border-radius: 3px; margin-right: .5rem; vertical-align: -1px; }

  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; margin-top: .75rem; }
  .tile { padding: 1rem 1.125rem; }
  .tile p { margin: 0; font-size: .875rem; color: #5f6566; }
  .tile b { display: block; margin-top: .125rem; color: #17363a; font-size: 1.75rem; font-weight: 700; line-height: 1.2; }
  .tile small { color: #5f6566; font-size: .8125rem; }
  @media (min-width: 40rem) { .tiles { grid-template-columns: repeat(4, 1fr); } }

  .detail { margin-top: .75rem; padding: 1.25rem; overflow-x: auto; }
  h2 { margin: 0 0 .75rem; color: #17363a; font-size: 1.125rem; font-weight: 650; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: .9375rem; }
  th, td { padding: .625rem .5rem; text-align: right; border-top: 1px solid #e3f0f0; white-space: nowrap; }
  thead th { border-top: 0; color: #5f6566; font-weight: 500; font-size: .8125rem; white-space: normal; vertical-align: bottom; }
  th:first-child { text-align: left; padding-left: 0; color: #17363a; font-weight: 650; }
  td:last-child, th:last-child { padding-right: 0; }
  .note { margin: .75rem 0 0; color: #5f6566; font-size: .8125rem; }

  footer { margin-top: 1.5rem; color: #5f6566; font-size: .875rem; }
  footer p { margin: 0 0 .5rem; }
  footer a { color: #007f85; font-weight: 650; }
  .copy { margin-left: .5rem; padding: .375rem .875rem; border-radius: 999px; border: 1.5px solid #007f85; background: #fff;
          color: #007f85; font: 650 .8125rem/1.2 Exo, system-ui, sans-serif; cursor: pointer; }
  button:focus-visible, a:focus-visible { outline: 2px solid #007f85; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) { .live i, .seg { animation: none; transition: none; } }
</style></head><body>
${main}
<script>
  // live: refetch this page every 15 s and swap the board in only when a vote has come in
  setInterval(async () => {
    try {
      const html = await (await fetch(location.href, { cache: 'no-store' })).text();
      const next = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
      const now = document.querySelector('main');
      if (next && next.dataset.stamp !== now.dataset.stamp) now.replaceWith(next);
    } catch {}
  }, 15000);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.copy');
    if (!b) return;
    try { await navigator.clipboard.writeText(location.origin + '/'); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; }
    setTimeout(() => (b.textContent = 'Copy link'), 2000);
  });
</script>
</body></html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
  });
}
