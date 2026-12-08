// API de Menú Vibras — cartas digitales gratis para restaurantes
// Netlify Functions + Netlify Blobs · Vibras Positivas HM
import crypto from 'node:crypto';
import {
  abrirStore, leer, json, error, nuevoId, limpiarCel, slugOk, RESERVADOS, txt, num, ahoraCol,
  nuevaClave, claveValida, esMaestra, BASE_REST, publico, actualizarIndice, cacheCDN, purgar, demo,
} from '../lib/datos.mjs';

export const config = { path: '/api/*' };

const ESTADOS = ['nuevo', 'preparando', 'enviado', 'entregado', 'cancelado'];
const PAGOS = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Tarjeta', 'Bre-B'];
const fechaOk = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || '');
const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const aMin = (h) => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };

async function cargarRest(s, slug) {
  let r = await leer(s, `rest/${slug}`);
  if (!r && slug === 'demo') { r = demo(); r.creado = new Date().toISOString(); await s.setJSON('rest/demo', r); await actualizarIndice(s, r); }
  return r;
}

export function abiertoAhora(r) {
  if (r.estadoManual === 'abierto') return true;
  if (r.estadoManual === 'cerrado') return false;
  const h = r.horario || {}; const a = ahoraCol(); const m = aMin(a.hora);
  const abre = aMin(h.abre), cierra = aMin(h.cierra);
  const dias = h.dias || [];
  if (cierra > abre) return dias.includes(a.dia) && m >= abre && m < cierra;
  // horario que pasa la medianoche (ej. 18:00 a 02:00)
  const ayer = (a.dia + 6) % 7;
  return (dias.includes(a.dia) && m >= abre) || (dias.includes(ayer) && m < cierra);
}

/* ---------- Limpieza de datos que manda el administrador ---------- */
function limpiarRest(b, actual) {
  const r = { ...actual };
  for (const k of ['nombre', 'eslogan', 'tipo', 'ciudad', 'direccion', 'instagram', 'tiempoEntrega', 'datosPago']) if (k in b) r[k] = txt(b[k], k === 'datosPago' ? 300 : 120);
  if ('aviso' in b) r.aviso = txt(b.aviso, 240);
  if ('whatsapp' in b) r.whatsapp = limpiarCel(b.whatsapp);
  if ('color' in b && /^#[0-9a-f]{6}$/i.test(b.color)) r.color = b.color;
  for (const k of ['logo', 'portada']) if (k in b) r[k] = fotoOk(b[k]) ? b[k] : '';
  if (b.horario) {
    const hh = (v, d) => (/^\d{2}:\d{2}$/.test(v || '') ? v : d);
    r.horario = { dias: (b.horario.dias || []).map(Number).filter((d) => d >= 0 && d <= 6), abre: hh(b.horario.abre, '11:00'), cierra: hh(b.horario.cierra, '21:00') };
  }
  if (['auto', 'abierto', 'cerrado'].includes(b.estadoManual)) r.estadoManual = b.estadoManual;
  if (b.servicios) r.servicios = { domicilio: !!b.servicios.domicilio, recoger: !!b.servicios.recoger, mesa: !!b.servicios.mesa };
  if ('costoDomicilio' in b) r.costoDomicilio = num(b.costoDomicilio, 1e6);
  if ('pedidoMinimo' in b) r.pedidoMinimo = num(b.pedidoMinimo, 1e7);
  if (Array.isArray(b.pagos)) r.pagos = b.pagos.filter((p) => PAGOS.includes(p));
  for (const k of ['directorio', 'guardarPedidos']) if (k in b) r[k] = !!b[k];
  if (Array.isArray(b.categorias)) {
    r.categorias = b.categorias.slice(0, 40).map((c) => ({ id: txt(c.id, 30) || nuevoId(), nombre: txt(c.nombre, 60), nombreEn: txt(c.nombreEn, 60) })).filter((c) => c.nombre);
  }
  if (Array.isArray(b.productos)) {
    const cats = new Set(r.categorias.map((c) => c.id));
    r.productos = b.productos.slice(0, 400).map((p) => ({
      id: txt(p.id, 30) || nuevoId(), cat: cats.has(p.cat) ? p.cat : (r.categorias[0] || {}).id || '',
      nombre: txt(p.nombre, 80), nombreEn: txt(p.nombreEn, 80), desc: txt(p.desc, 280), descEn: txt(p.descEn, 280),
      precio: num(p.precio, 1e8), foto: fotoOk(p.foto) ? p.foto : '', agotado: !!p.agotado, destacado: !!p.destacado, oculto: !!p.oculto,
      adiciones: (Array.isArray(p.adiciones) ? p.adiciones : []).slice(0, 15).map((a) => ({ nombre: txt(a.nombre, 50), precio: num(a.precio, 1e7) })).filter((a) => a.nombre),
    })).filter((p) => p.nombre);
  }
  return r;
}
const fotoOk = (f) => typeof f === 'string' && (f === '' || /^img\/[a-z0-9-]+\.jpg$/.test(f) || /^\/api\/foto\/[a-z0-9-]+\/[a-z0-9]+$/.test(f));

/* ---------- Armar y validar un pedido ---------- */
function armarPedido(r, b) {
  const tipo = ['domicilio', 'recoger', 'mesa'].includes(b.tipo) && r.servicios[b.tipo] ? b.tipo : null;
  if (!tipo) return { error: 'tipo_invalido' };
  const nombre = txt(b.nombre, 60); if (nombre.length < 2) return { error: 'nombre_invalido' };
  const celular = limpiarCel(b.celular);
  if (tipo !== 'mesa' && celular.length !== 10) return { error: 'celular_invalido' };
  const direccion = txt(b.direccion, 160); if (tipo === 'domicilio' && direccion.length < 4) return { error: 'direccion_invalida' };
  const mesa = txt(b.mesa, 10); if (tipo === 'mesa' && !mesa) return { error: 'mesa_invalida' };
  const items = [];
  for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 60)) {
    const p = r.productos.find((x) => x.id === it.id && !x.oculto);
    if (!p) return { error: 'producto_no_existe' };
    if (p.agotado) return { error: 'producto_agotado', producto: p.nombre };
    const cant = Math.max(1, Math.min(99, Math.round(Number(it.cant) || 1)));
    const adic = (p.adiciones || []).filter((a) => (it.adic || []).includes(a.nombre));
    const unit = p.precio + adic.reduce((s, a) => s + a.precio, 0);
    items.push({ id: p.id, nombre: p.nombre, cant, precio: p.precio, adic, nota: txt(it.nota, 120), total: unit * cant });
  }
  if (!items.length) return { error: 'pedido_vacio' };
  const subtotal = items.reduce((s, i) => s + i.total, 0);
  if (r.pedidoMinimo && tipo === 'domicilio' && subtotal < r.pedidoMinimo) return { error: 'pedido_minimo' };
  const domicilio = tipo === 'domicilio' ? r.costoDomicilio || 0 : 0;
  const pago = (r.pagos || []).includes(b.pago) ? b.pago : (r.pagos || [])[0] || 'Efectivo';
  return { pedido: { tipo, nombre, celular, direccion, barrio: txt(b.barrio, 60), mesa, items, subtotal, domicilio, total: subtotal + domicilio, pago, nota: txt(b.nota, 240), idioma: b.idioma === 'en' ? 'en' : 'es' } };
}

async function pedidosDe(s, slug, fecha) {
  const { blobs } = await s.list({ prefix: `pedidos/${slug}/${fecha}/` });
  const arr = await Promise.all(blobs.map((x) => leer(s, x.key)));
  return arr.filter(Boolean).sort((a, b) => b.num - a.num);
}
async function pedidosRango(s, slug, desde, hasta) {
  const { blobs } = await s.list({ prefix: `pedidos/${slug}/` });
  const claves = blobs.map((x) => x.key).filter((k) => { const f = k.split('/')[2]; return f >= desde && f <= hasta; });
  const arr = await Promise.all(claves.map((k) => leer(s, k)));
  return arr.filter(Boolean).sort((a, b) => a.num - b.num);
}

/* ---------- Rutas ---------- */
export default async (req) => {
  try {
    const url = new URL(req.url);
    const partes = url.pathname.replace(/^\/(\.netlify\/functions\/)?api\/?/, '').replace(/\/$/, '').split('/');
    const ruta = partes[0];
    const q = url.searchParams;
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const s = await abrirStore();

    /* ===== Público ===== */
    if (ruta === 'directorio') {
      const ind = (await leer(s, 'indice')) || [];
      if (!ind.some((x) => x.slug === 'demo')) await cargarRest(s, 'demo');
      return json({ restaurantes: (await leer(s, 'indice')) || [] }, 200, cacheCDN(['directorio'], 300));
    }

    if (ruta === 'menu') {
      const slug = partes[1];
      if (!slugOk(slug)) return error('no_existe', 404);
      const r = await cargarRest(s, slug);
      if (!r) return error('no_existe', 404);
      if (r.suspendido) return error('suspendido', 410);
      return json({ rest: publico(r), abierto: abiertoAhora(r), ahora: ahoraCol() }, 200, cacheCDN(['r-' + slug], 60));
    }

    if (ruta === 'foto') {
      const [, slug, id] = partes;
      if (!slugOk(slug) || !/^[a-z0-9]+$/.test(id || '')) return error('no_existe', 404);
      const b = await s.get(`fotos/${slug}/${id}`, { type: 'arrayBuffer' });
      if (!b) return error('no_existe', 404);
      return new Response(b, { headers: {
        'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable',
        'netlify-cdn-cache-control': 'public, durable, s-maxage=31536000, immutable', 'netlify-cache-tag': 'f-' + slug,
      } });
    }

    if (ruta === 'disponible') {
      const slug = String(q.get('slug') || '').toLowerCase();
      if (!slugOk(slug) || RESERVADOS.has(slug) || slug === 'demo') return json({ disponible: false });
      return json({ disponible: !(await leer(s, `rest/${slug}`)) });
    }

    if (ruta === 'pedido' && req.method === 'POST') {
      const slug = partes[1];
      if (!slugOk(slug)) return error('no_existe', 404);
      const r = await cargarRest(s, slug);
      if (!r || r.suspendido) return error('no_existe', 404);
      if (!abiertoAhora(r)) return error('cerrado', 409);
      const { pedido, error: e, producto } = armarPedido(r, body);
      if (e) return json({ error: e, producto }, 400);
      const ah = ahoraCol();
      const n = ((await leer(s, `contador/${slug}`)) || 0) + 1;
      await s.setJSON(`contador/${slug}`, n);
      Object.assign(pedido, { num: n, fecha: ah.fecha, hora: ah.hora, creado: ah.iso, estado: 'nuevo' });
      if (r.guardarPedidos !== false && slug !== 'demo') await s.setJSON(`pedidos/${slug}/${ah.fecha}/${String(n).padStart(7, '0')}`, pedido);
      return json({ pedido });
    }

    if (ruta === 'registro' && req.method === 'POST') {
      if (body.web) return error('no', 400); // trampa para robots
      const slug = String(body.slug || '').toLowerCase();
      if (!slugOk(slug) || RESERVADOS.has(slug) || slug === 'demo') return error('slug_invalido');
      const nombre = txt(body.nombre, 80); if (nombre.length < 2) return error('nombre_invalido');
      const whatsapp = limpiarCel(body.whatsapp); if (whatsapp.length !== 10) return error('celular_invalido');
      const clave = String(body.clave || ''); if (clave.length < 6) return error('clave_corta');
      if (await leer(s, `rest/${slug}`)) return error('slug_ocupado', 409);
      // Máximo 5 registros por día desde la misma conexión
      const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'x';
      const ipK = `registros/${ahoraCol().fecha}/${crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16)}`;
      const veces = (await leer(s, ipK)) || 0;
      if (veces >= 5) return error('muchos_registros', 429);
      await s.setJSON(ipK, veces + 1);
      const r = {
        ...BASE_REST, slug, nombre, whatsapp, ciudad: txt(body.ciudad, 60), tipo: txt(body.tipo, 40) || 'Restaurante',
        categorias: [{ id: 'platos', nombre: 'Platos', nombreEn: 'Dishes' }, { id: 'bebidas', nombre: 'Bebidas', nombreEn: 'Drinks' }],
        ...nuevaClave(clave), creado: new Date().toISOString(), actualizado: new Date().toISOString(),
      };
      await s.setJSON(`rest/${slug}`, r);
      return json({ ok: true, slug });
    }

    if (ruta === 'entrar' && req.method === 'POST') {
      const slug = String(body.slug || '').toLowerCase().trim();
      const clave = String(body.clave || '');
      if (slug === 'superadmin') return esMaestra(clave) ? json({ ok: true, super: true }) : error('clave_incorrecta', 401);
      const r = slugOk(slug) ? await leer(s, `rest/${slug}`) : null;
      if (!r) return error('no_existe', 404);
      if (r.bloqueoHasta && Date.now() < r.bloqueoHasta) return error('bloqueado', 429);
      if (!claveValida(r, clave)) {
        r.intentos = (r.intentos || 0) + 1;
        if (r.intentos >= 8) { r.bloqueoHasta = Date.now() + 15 * 60e3; r.intentos = 0; }
        await s.setJSON(`rest/${slug}`, r);
        return error('clave_incorrecta', 401);
      }
      if (r.intentos || r.bloqueoHasta) { r.intentos = 0; r.bloqueoHasta = 0; await s.setJSON(`rest/${slug}`, r); }
      return json({ ok: true, slug });
    }

    /* ===== Súper administrador (Vibras Positivas HM) ===== */
    if (ruta === 'super') {
      if (!esMaestra(req.headers.get('x-clave') || '')) return error('no_autorizado', 401);
      if (partes[1] === 'lista') {
        const { blobs } = await s.list({ prefix: 'rest/' });
        const arr = (await Promise.all(blobs.map((x) => leer(s, x.key)))).filter(Boolean);
        return json({ restaurantes: arr.map((r) => ({ slug: r.slug, nombre: r.nombre, ciudad: r.ciudad, whatsapp: r.whatsapp, productos: (r.productos || []).length, creado: r.creado, actualizado: r.actualizado, suspendido: !!r.suspendido })) });
      }
      if (partes[1] === 'suspender' && req.method === 'POST') {
        const r = await leer(s, `rest/${body.slug}`); if (!r) return error('no_existe', 404);
        r.suspendido = !!body.suspendido; await s.setJSON(`rest/${r.slug}`, r);
        await actualizarIndice(s, r); await purgar(['r-' + r.slug, 'directorio']);
        return json({ ok: true });
      }
      return error('ruta_no_existe', 404);
    }

    /* ===== Administrador del restaurante ===== */
    if (ruta === 'admin') {
      const slug = String(req.headers.get('x-slug') || '').toLowerCase();
      const r = slugOk(slug) ? await leer(s, `rest/${slug}`) : null;
      if (!r) return error('no_existe', 404);
      if (r.bloqueoHasta && Date.now() < r.bloqueoHasta) return error('bloqueado', 429);
      if (!claveValida(r, req.headers.get('x-clave') || '')) return error('no_autorizado', 401);
      const sub = partes[1];
      const { claveHash, claveSal, ...sinClave } = r;

      if (sub === 'rest' && req.method === 'GET') return json({ rest: sinClave, abierto: abiertoAhora(r), ahora: ahoraCol() });

      if (sub === 'rest' && req.method === 'POST') {
        const nuevo = limpiarRest(body, r);
        nuevo.actualizado = new Date().toISOString();
        await s.setJSON(`rest/${slug}`, nuevo);
        await actualizarIndice(s, nuevo);
        // Borra fotos que ya no se usan (las de la última hora se respetan)
        try {
          const usadas = new Set([nuevo.logo, nuevo.portada, ...nuevo.productos.map((p) => p.foto)].filter(Boolean).map((f) => f.split('/').pop()));
          const { blobs } = await s.list({ prefix: `fotos/${slug}/` });
          for (const x of blobs) {
            const id = x.key.split('/').pop();
            const edad = Date.now() - parseInt(id.slice(0, 8), 36);
            if (!usadas.has(id) && edad > 3600e3) await s.delete(x.key);
          }
        } catch {}
        await purgar(['r-' + slug, 'directorio']);
        const { claveHash: a, claveSal: b2, ...out } = nuevo;
        return json({ ok: true, rest: out, abierto: abiertoAhora(nuevo) });
      }

      if (sub === 'foto' && req.method === 'POST') {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(body.data || '');
        if (!m) return error('foto_invalida');
        const buf = Buffer.from(m[1], 'base64');
        if (buf.length > 900e3) return error('foto_muy_grande');
        if (buf[0] !== 0xff || buf[1] !== 0xd8) return error('foto_invalida');
        const { blobs } = await s.list({ prefix: `fotos/${slug}/` });
        if (blobs.length > 500) return error('muchas_fotos');
        const id = nuevoId();
        await s.set(`fotos/${slug}/${id}`, buf);
        return json({ ok: true, foto: `/api/foto/${slug}/${id}` });
      }

      if (sub === 'pedidos' && req.method === 'GET') {
        const fecha = fechaOk(q.get('fecha')) ? q.get('fecha') : ahoraCol().fecha;
        return json({ pedidos: await pedidosDe(s, slug, fecha), fecha, ahora: ahoraCol() });
      }

      if (sub === 'informe' && req.method === 'GET') {
        let desde = q.get('desde'), hasta = q.get('hasta');
        const hoy = ahoraCol().fecha;
        if (!fechaOk(hasta)) hasta = hoy;
        if (!fechaOk(desde) || desde > hasta) desde = sumarDias(hasta, -6);
        if (desde < sumarDias(hasta, -92)) desde = sumarDias(hasta, -92);
        return json({ desde, hasta, pedidos: await pedidosRango(s, slug, desde, hasta) });
      }

      if (sub === 'estado' && req.method === 'POST') {
        if (!fechaOk(body.fecha) || !ESTADOS.includes(body.estado)) return error('datos_invalidos');
        const k = `pedidos/${slug}/${body.fecha}/${String(num(body.num)).padStart(7, '0')}`;
        const p = await leer(s, k); if (!p) return error('no_existe', 404);
        p.estado = body.estado; p.cambio = new Date().toISOString();
        await s.setJSON(k, p);
        return json({ ok: true, pedido: p });
      }

      if (sub === 'clave' && req.method === 'POST') {
        const nueva = String(body.nueva || ''); if (nueva.length < 6) return error('clave_corta');
        await s.setJSON(`rest/${slug}`, { ...r, ...nuevaClave(nueva) });
        return json({ ok: true });
      }

      if (sub === 'respaldo' && req.method === 'GET') {
        const hoy = ahoraCol().fecha;
        return json({ app: 'Menú Vibras', version: 1, generado: new Date().toISOString(), rest: sinClave, pedidos: await pedidosRango(s, slug, sumarDias(hoy, -365), hoy) });
      }

      if (sub === 'restaurar' && req.method === 'POST') {
        const src = body.rest || {};
        const nuevo = limpiarRest({ ...src, categorias: src.categorias || [], productos: src.productos || [] }, r);
        nuevo.actualizado = new Date().toISOString();
        await s.setJSON(`rest/${slug}`, nuevo);
        await actualizarIndice(s, nuevo); await purgar(['r-' + slug, 'directorio']);
        return json({ ok: true });
      }

      if (sub === 'eliminar' && req.method === 'POST') {
        if (body.confirmar !== slug) return error('confirmacion_invalida');
        for (const pre of [`fotos/${slug}/`, `pedidos/${slug}/`]) {
          const { blobs } = await s.list({ prefix: pre });
          for (const x of blobs) await s.delete(x.key);
        }
        await s.delete(`contador/${slug}`); await s.delete(`rest/${slug}`);
        await actualizarIndice(s, r, true); await purgar(['r-' + slug, 'directorio', 'f-' + slug]);
        return json({ ok: true });
      }
      return error('ruta_admin_no_existe', 404);
    }

    return error('ruta_no_existe', 404);
  } catch (e) {
    console.error(e);
    return error('error_servidor', 500);
  }
};
