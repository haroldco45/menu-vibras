// Servidor local de prueba: sirve la app y las funciones con datos en disco (no se sube a Netlify)
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path';
process.env.LOCAL_BLOBS = process.env.LOCAL_BLOBS || path.resolve('.datos-prueba');
const api = (await import(path.resolve('netlify/functions/api.mjs'))).default;
const carta = (await import(path.resolve('netlify/functions/carta.mjs'))).default;
const PORT = process.env.PORT || 8787;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost:' + PORT);
  const fn = u.pathname.startsWith('/api/') ? api : u.pathname.startsWith('/r/') ? carta : null;
  if (fn) {
    const ch = []; for await (const c of req) ch.push(c);
    const r = await fn(new Request(u.href, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(ch) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const f = path.join('.', u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  try { const d = await fs.readFile(f); res.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); res.end(d); }
  catch { res.writeHead(404); res.end('no'); }
}).listen(PORT, () => console.log('http://localhost:' + PORT));
