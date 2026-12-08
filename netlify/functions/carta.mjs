// Página de la carta de cada restaurante: /r/{slug}
// Arma la vista previa del enlace (nombre y foto del restaurante) y mete la carta dentro de la página.
// La respuesta queda en el CDN de Netlify y se borra cuando el restaurante guarda cambios (ahorra créditos).
import { abrirStore, leer, slugOk, publico, cacheCDN, demo } from '../lib/datos.mjs';

export const config = { path: ['/r/*'] };

let plantilla = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async (req) => {
  const url = new URL(req.url);
  const slug = (url.pathname.split('/')[2] || '').toLowerCase();
  const origen = url.origin;
  if (!plantilla || process.env.LOCAL_BLOBS) {
    const r = await fetch(origen + '/carta.html');
    plantilla = await r.text();
  }
  let rest = null;
  if (slugOk(slug)) {
    const s = await abrirStore();
    rest = await leer(s, `rest/${slug}`);
    if (!rest && slug === 'demo') { rest = demo(); await s.setJSON('rest/demo', rest); }
  }
  if (!rest || rest.suspendido) {
    return new Response(plantilla.replace('<!--OG-->', '<title>Carta no encontrada · Menú Vibras</title>').replace('<!--DATOS-->', '<script>window.__CARTA__=null</script>'), {
      status: 404, headers: { 'content-type': 'text/html; charset=utf-8', ...cacheCDN(['r-' + slug], 60) },
    });
  }
  const abs = (f) => (!f ? `${origen}/img/og.jpg` : f.startsWith('http') ? f : `${origen}/${f.replace(/^\//, '')}`);
  const titulo = `${rest.nombre} · Carta digital`;
  const desc = rest.eslogan || `Mira la carta de ${rest.nombre}${rest.ciudad ? ' en ' + rest.ciudad : ''} y haz tu pedido por WhatsApp.`;
  const img = abs(rest.portada || rest.logo);
  const og = `<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Menú Vibras">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${esc(origen + '/r/' + slug)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(img)}">
<meta name="theme-color" content="${esc(rest.color || '#e8432e')}">`;
  const datos = `<script>window.__CARTA__=${JSON.stringify(publico(rest)).replace(/</g, '\\u003c')}</script>`;
  return new Response(plantilla.replace('<!--OG-->', og).replace('<!--DATOS-->', datos), {
    headers: { 'content-type': 'text/html; charset=utf-8', ...cacheCDN(['r-' + slug], 120) },
  });
};
