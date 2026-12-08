// Datos compartidos de Menú Vibras (Vibras Positivas HM)
// Netlify Blobs: rest/{slug}, fotos/{slug}/{id}, pedidos/{slug}/{fecha}/{num}, contador/{slug}, indice
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/* ---------- Almacenamiento (se abre en cada petición) ---------- */
export async function abrirStore() {
  if (process.env.LOCAL_BLOBS) return storeLocal(process.env.LOCAL_BLOBS);
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name: 'menu-vibras', consistency: 'strong' });
}
function storeLocal(dir) {
  const f = (k) => path.join(dir, encodeURIComponent(k));
  return {
    async get(k, o = {}) {
      try {
        const b = await fs.readFile(f(k));
        if (o.type === 'json') return JSON.parse(b.toString('utf8'));
        if (o.type === 'arrayBuffer') return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
        return b.toString('utf8');
      } catch { return null; }
    },
    async set(k, v) { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(f(k), Buffer.from(v)); },
    async setJSON(k, v) { await fs.mkdir(dir, { recursive: true }); await fs.writeFile(f(k), JSON.stringify(v)); },
    async delete(k) { try { await fs.unlink(f(k)); } catch {} },
    async list({ prefix = '' } = {}) {
      await fs.mkdir(dir, { recursive: true });
      const blobs = (await fs.readdir(dir)).map((n) => decodeURIComponent(n)).filter((k) => k.startsWith(prefix)).map((key) => ({ key }));
      return { blobs };
    },
  };
}
export const leer = (s, k) => s.get(k, { type: 'json' });

/* ---------- Utilidades ---------- */
export const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
export const error = (msg, status = 400) => json({ error: msg }, status);
export const nuevoId = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
export const limpiarCel = (c) => String(c || '').replace(/\D/g, '').slice(-10);
export const slugOk = (s) => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s || '');
export const RESERVADOS = new Set(['admin', 'api', 'img', 'demo-admin', 'vibras', 'vibraspositivashm', 'superadmin', 'menu', 'menuvibras', 'menu-vibras', 'r', 'carta', 'www', 'soporte', 'ayuda']);
export const txt = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
export const num = (v, max = 1e9) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

// Hora real de Colombia (UTC-5, sin horario de verano)
export function ahoraCol() {
  const d = new Date(Date.now() - 5 * 3600e3);
  return { fecha: d.toISOString().slice(0, 10), hora: d.toISOString().slice(11, 16), dia: d.getUTCDay(), iso: new Date().toISOString() };
}

/* ---------- Claves (scrypt) ---------- */
export function hashClave(clave, sal) { return crypto.scryptSync(String(clave), sal, 32).toString('hex'); }
export function nuevaClave(clave) { const sal = crypto.randomBytes(12).toString('hex'); return { claveSal: sal, claveHash: hashClave(clave, sal) }; }
const igual = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
// Clave maestra de Vibras Positivas HM: variable de entorno CLAVE_MAESTRA en Netlify
export function esMaestra(clave) {
  const m = (process.env.CLAVE_MAESTRA || '').trim();
  if (!m || m.length < 6 || !clave) return false;
  return igual(hashClave(clave, 'maestra'), hashClave(m, 'maestra'));
}
export function claveValida(r, clave) {
  if (!r || !clave) return false;
  if (esMaestra(clave)) return true;
  return !!r.claveHash && igual(hashClave(clave, r.claveSal), r.claveHash);
}

/* ---------- Restaurante ---------- */
export const BASE_REST = {
  nombre: '', eslogan: '', tipo: 'Restaurante', ciudad: '', direccion: '', whatsapp: '', instagram: '',
  color: '#e8432e', logo: '', portada: '',
  horario: { dias: [0, 1, 2, 3, 4, 5, 6], abre: '11:00', cierra: '21:00' },
  estadoManual: 'auto', // auto | abierto | cerrado
  servicios: { domicilio: true, recoger: true, mesa: false },
  costoDomicilio: 0, pedidoMinimo: 0, tiempoEntrega: '30 a 45 min',
  pagos: ['Efectivo', 'Nequi', 'Transferencia'], datosPago: '',
  aviso: '', directorio: true, guardarPedidos: true,
  categorias: [], productos: [],
};
export function publico(r) {
  const { claveHash, claveSal, intentos, bloqueoHasta, ipRegistro, ...p } = r;
  p.productos = (p.productos || []).filter((x) => !x.oculto);
  return p;
}
export function resumenIndice(r) {
  return { slug: r.slug, nombre: r.nombre, tipo: r.tipo, ciudad: r.ciudad, logo: r.logo, portada: r.portada, color: r.color, n: (r.productos || []).length };
}
export async function actualizarIndice(s, r, quitar = false) {
  const ind = (await leer(s, 'indice')) || [];
  const resto = ind.filter((x) => x.slug !== r.slug);
  if (!quitar && r.directorio && !r.suspendido && (r.productos || []).length) resto.unshift(resumenIndice(r));
  await s.setJSON('indice', resto.slice(0, 5000));
}

/* ---------- Caché del CDN de Netlify (ahorro de créditos) ---------- */
export const cacheCDN = (tags, segundos = 60) => ({
  'cache-control': 'public, max-age=0, must-revalidate',
  'netlify-cdn-cache-control': `public, durable, s-maxage=${segundos}, stale-while-revalidate=86400`,
  'netlify-cache-tag': tags.join(','),
});
export async function purgar(tags) {
  if (process.env.LOCAL_BLOBS) return;
  try { const { purgeCache } = await import('@netlify/functions'); await purgeCache({ tags }); } catch (e) { console.log('purga', e.message); }
}

/* ---------- Carta de demostración ---------- */
export function demo() {
  const P = (id, cat, nombre, nombreEn, desc, descEn, precio, foto, extra = {}) => ({ id, cat, nombre, nombreEn, desc, descEn, precio, foto, agotado: false, ...extra });
  return {
    ...BASE_REST, slug: 'demo', nombre: 'Sazón de la Casa', eslogan: 'Comida casera hecha con cariño', tipo: 'Comida típica',
    ciudad: 'Caucasia', direccion: 'Calle principal', whatsapp: '3117700431', color: '#e8432e',
    logo: 'img/banco-arepa.jpg', portada: 'img/hero1.jpg', costoDomicilio: 3000, pedidoMinimo: 15000, directorio: true,
    aviso: 'Esta es una carta de demostración de Menú Vibras. Los pedidos no son reales.',
    horario: { dias: [0, 1, 2, 3, 4, 5, 6], abre: '00:00', cierra: '23:59' }, servicios: { domicilio: true, recoger: true, mesa: true },
    categorias: [
      { id: 'fuertes', nombre: 'Platos fuertes', nombreEn: 'Main dishes' },
      { id: 'rapidas', nombre: 'Comidas rápidas', nombreEn: 'Fast food' },
      { id: 'bebidas', nombre: 'Bebidas', nombreEn: 'Drinks' },
    ],
    productos: [
      P('bandeja', 'fuertes', 'Bandeja paisa', 'Bandeja paisa', 'Fríjoles, arroz, chicharrón, carne molida, huevo, maduro y arepa.', 'Beans, rice, pork crackling, ground beef, egg, plantain and arepa.', 28000, 'img/banco-bandeja-paisa.jpg', { destacado: true, adiciones: [{ nombre: 'Aguacate', precio: 3000 }, { nombre: 'Chicharrón extra', precio: 6000 }] }),
      P('sancocho', 'fuertes', 'Sancocho', 'Sancocho soup', 'Sopa tradicional con yuca, papa, mazorca y presa.', 'Traditional soup with cassava, potato, corn and chicken.', 18000, 'img/banco-sancocho.jpg'),
      P('pescado', 'fuertes', 'Pescado frito', 'Fried fish', 'Con arroz de coco, patacón y ensalada.', 'With coconut rice, fried plantain and salad.', 32000, 'img/banco-pescado-frito.jpg', { destacado: true }),
      P('hamburguesa', 'rapidas', 'Hamburguesa de la casa', 'House burger', 'Carne de res, queso, tocineta y papas.', 'Beef patty, cheese, bacon and fries.', 22000, 'img/banco-hamburguesa.jpg', { adiciones: [{ nombre: 'Queso extra', precio: 2500 }, { nombre: 'Doble carne', precio: 7000 }] }),
      P('empanadas', 'rapidas', 'Empanadas (x4)', 'Empanadas (x4)', 'Crocantes, con ají de la casa.', 'Crispy, with house hot sauce.', 9000, 'img/banco-empanadas.jpg'),
      P('arepa', 'rapidas', 'Arepa rellena', 'Stuffed arepa', 'Queso, carne desmechada y hogao.', 'Cheese, shredded beef and creole sauce.', 12000, 'img/banco-arepa-rellena.jpg'),
      P('jugo', 'bebidas', 'Jugo natural', 'Fresh juice', 'En agua o en leche. Pregunta por las frutas del día.', 'With water or milk. Ask for today\'s fruits.', 6000, 'img/banco-jugo-natural.jpg'),
      P('limonada', 'bebidas', 'Limonada de coco', 'Coconut lemonade', 'Fría y cremosa.', 'Cold and creamy.', 8000, 'img/banco-limonada.jpg'),
    ],
  };
}
