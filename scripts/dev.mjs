// Local stand-in for Vercel (vercel dev fails on this machine): serves public/, sends /api/* and /poll-result to the
// handlers. Votes go to the real database, so `npm run check` cleans up after itself. Usage: npm run dev [-- port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const api = { '/api/vote': await import('../api/vote.js'), '/api/results': await import('../api/results.js') };
const rewrites = { '/': '/index.html', '/poll-result': '/api/results', '/poll-results': '/api/results', '/results': '/api/results' };
const types = { '.html': 'text/html; charset=utf-8', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const root = path.resolve('public');
const port = +process.argv[2] || 5190;

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = rewrites[url.pathname] || url.pathname;
    const handler = api[p]?.[req.method];
    if (handler) {
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await new Promise((ok) => {
        const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c)));
      });
      const r = await handler(new Request(url, { method: req.method, headers: req.headers, body }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const file = path.join(root, path.normalize(p));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end('Not found');
    const size = fs.statSync(file).size;
    const head = { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'accept-ranges': 'bytes' };
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); // audio seeking needs range requests
    if (m) {
      const start = +m[1], end = m[2] ? Math.min(+m[2], size - 1) : size - 1;
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...head, 'content-length': size });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    res.writeHead(500).end(String(e));
  }
}).listen(port, () => console.log(`anthem poll on http://localhost:${port}  results: http://localhost:${port}/poll-result`));
