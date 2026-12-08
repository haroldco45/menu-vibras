// Carta del restaurante — Menú Vibras (Vibras Positivas HM)
const slug = (location.pathname.split('/')[2] || new URLSearchParams(location.search).get('r') || '').toLowerCase();
let R = window.__CARTA__;
let busq = '';
let actual = null; // producto abierto
let tipo = null;
const $ = (id) => document.getElementById(id);
const nom = (p) => M.t(p.nombre, p.nombreEn);
const des = (p) => M.t(p.desc, p.descEn);
const catNom = (c) => M.t(c.nombre, c.nombreEn);
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fondo = (f) => (f ? `background-image:url('${M.esc(f.startsWith('img/') ? '/' + f : f)}')` : '');

/* ---------- Carrito (se guarda en el celular) ---------- */
const CK = 'mv_carrito_' + slug;
let carrito = []; try { carrito = JSON.parse(localStorage.getItem(CK) || '[]'); } catch {}
const guardarCarrito = () => { try { localStorage.setItem(CK, JSON.stringify(carrito)); } catch {} };
const prodDe = (id) => (R.productos || []).find((p) => p.id === id);
function lineaTotal(l) { const p = prodDe(l.id); if (!p) return 0; const ad = (p.adiciones || []).filter((a) => l.adic.includes(a.nombre)); return (p.precio + ad.reduce((s, a) => s + a.precio, 0)) * l.cant; }
const subtotal = () => carrito.reduce((s, l) => s + lineaTotal(l), 0);
const cantTotal = () => carrito.reduce((s, l) => s + l.cant, 0);
function limpiarCarrito() { carrito = carrito.filter((l) => { const p = prodDe(l.id); return p && !p.agotado; }); guardarCarrito(); }

/* ---------- Cargar ---------- */
async function iniciar() {
  if (R === undefined) {
    try { R = (await M.api('menu/' + slug)).rest; } catch { R = null; }
  }
  if (!R) { $('noExiste').classList.remove('oculto'); M.aplicar(); return; }
  $('app').classList.remove('oculto');
  document.documentElement.style.setProperty('--acento', R.color || '#e8432e');
  limpiarCarrito();
  M.aplicar();
}
const aplicarBase = M.aplicar;
M.aplicar = (r) => { aplicarBase(r); if (R) { pintarCabecera(); pintarCarta(); pintarCarrito(); } };

function pintarCabecera() {
  document.title = R.nombre + ' · ' + M.t('Carta', 'Menu');
  $('fotoPortada').setAttribute('style', fondo(R.portada || 'img/hero2.jpg'));
  $('logoC').setAttribute('style', fondo(R.logo)); $('logoC').classList.toggle('oculto', !R.logo);
  $('nombreC').textContent = R.nombre;
  $('esloganC').textContent = R.eslogan || [R.tipo, R.ciudad].filter(Boolean).join(' · ');
  const ab = M.abierto(R);
  const p = [`<span class="pildora"><span class="punto ${ab ? '' : 'cerrado'}"></span>${ab ? M.t('Abierto', 'Open') : M.t('Cerrado', 'Closed')}</span>`];
  if (R.servicios.domicilio) p.push(`<span class="pildora">${M.t('Domicilio', 'Delivery')} ${R.costoDomicilio ? M.plata(R.costoDomicilio) : M.t('gratis', 'free')}</span>`);
  if (R.tiempoEntrega && R.servicios.domicilio) p.push(`<span class="pildora">${M.esc(R.tiempoEntrega)}</span>`);
  $('pildoras').innerHTML = p.join('');
  $('avisoC').textContent = R.aviso || ''; $('avisoC').classList.toggle('oculto', !R.aviso);
  $('cerradoC').innerHTML = `${M.t('Estamos cerrados en este momento', 'We are closed right now')} · ${M.esc(horarioTexto())}`;
  $('cerradoC').classList.toggle('oculto', ab);
  const info = [R.direccion, R.ciudad].filter(Boolean).map(M.esc).join(', ');
  $('infoNegocio').innerHTML = `<b>${M.esc(R.nombre)}</b>${info ? '<br>' + info : ''}<br>${M.esc(horarioTexto())}` +
    (R.instagram ? `<br><a href="https://instagram.com/${M.esc(R.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">Instagram @${M.esc(R.instagram.replace(/^@/, ''))}</a>` : '') +
    (R.whatsapp && R.slug !== 'demo' ? ` · <a href="https://wa.me/57${R.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>` : '');
}
function horarioTexto() {
  const h = R.horario || {}; const d = (h.dias || []).slice().sort();
  if (R.estadoManual === 'cerrado') return M.t('Cerrado temporalmente', 'Temporarily closed');
  const dias = d.length === 7 ? M.t('Todos los días', 'Every day') : d.map((x) => M.t(...M.DIAS[x])).join(', ');
  return `${dias} ${M.hora12(h.abre)} – ${M.hora12(h.cierra)}`;
}

/* ---------- Carta ---------- */
function visibles() {
  const q = sinTildes(busq);
  return (R.productos || []).filter((p) => !q || sinTildes([p.nombre, p.nombreEn, p.desc, p.descEn].join(' ')).includes(q));
}
function enCarrito(id) { return carrito.filter((l) => l.id === id).reduce((s, l) => s + l.cant, 0); }
function tarjeta(p, i) {
  const n = enCarrito(p.id);
  return `<button class="prod ${p.agotado ? 'agotado' : ''}" data-p="${M.esc(p.id)}" style="animation-delay:${Math.min(i, 10) * 40}ms">
    <div class="ft" style="${fondo(p.foto)}"></div>
    <div class="tx"><h3>${M.esc(nom(p))}${p.agotado ? `<span class="etq-agotado">${M.t('Agotado', 'Sold out')}</span>` : ''}${n ? `<span class="en-carrito">${n}</span>` : ''}</h3>
    <p>${M.esc(des(p))}</p><span class="pr">${M.plata(p.precio)}</span></div>
    <span class="mas">+</span></button>`;
}
function pintarCarta() {
  const vis = visibles();
  const cats = (R.categorias || []).filter((c) => vis.some((p) => p.cat === c.id));
  const dest = busq ? [] : vis.filter((p) => p.destacado && !p.agotado);
  let h = '';
  if (dest.length) {
    h += `<section class="sec-c" id="s-destacados"><h2>${M.t('Los más pedidos', 'Most popular')}</h2><div class="destacados">` +
      dest.map((p, i) => `<button class="dest" data-p="${M.esc(p.id)}" style="animation-delay:${i * 60}ms"><span class="marca-dest">${M.t('Recomendado', 'Featured')}</span><div class="ft" style="${fondo(p.foto)}"></div><div class="tx"><b>${M.esc(nom(p))}</b><span class="pr">${M.plata(p.precio)}</span></div></button>`).join('') + '</div></section>';
  }
  h += cats.map((c) => `<section class="sec-c" id="s-${M.esc(c.id)}"><h2>${M.esc(catNom(c))}</h2>${vis.filter((p) => p.cat === c.id).map(tarjeta).join('')}</section>`).join('');
  const sinCat = vis.filter((p) => !cats.some((c) => c.id === p.cat));
  if (sinCat.length) h += `<section class="sec-c" id="s-otros"><h2>${M.t('Otros', 'Others')}</h2>${sinCat.map(tarjeta).join('')}</section>`;
  if (!vis.length) h = `<div class="vacio-c">${busq ? M.t('No encontramos eso en la carta.', 'Nothing found on the menu.') : M.t('Esta carta todavía no tiene productos.', 'This menu has no items yet.')}</div>`;
  $('listaC').innerHTML = h;
  const tabs = (dest.length ? [{ id: 'destacados', nombre: 'Los más pedidos', nombreEn: 'Most popular' }] : []).concat(cats);
  $('tabsC').innerHTML = tabs.map((c, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-ir="${M.esc(c.id)}">${M.esc(catNom(c))}</button>`).join('');
  espiar();
}
let obs;
function espiar() {
  if (obs) obs.disconnect();
  if (!('IntersectionObserver' in window)) return;
  obs = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const id = e.target.id.slice(2);
    document.querySelectorAll('#tabsC .chip').forEach((b) => { const on = b.dataset.ir === id; b.classList.toggle('on', on); if (on) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  }), { rootMargin: '-140px 0px -60% 0px' });
  document.querySelectorAll('.sec-c').forEach((s) => obs.observe(s));
}
$('tabsC').addEventListener('click', (e) => { const b = e.target.closest('[data-ir]'); if (b) $('s-' + b.dataset.ir)?.scrollIntoView({ behavior: 'smooth' }); });
$('buscarC').addEventListener('input', (e) => { busq = e.target.value; pintarCarta(); });
$('listaC').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) abrirProducto(b.dataset.p); });

/* ---------- Producto ---------- */
let cant = 1;
function abrirProducto(id) {
  const p = prodDe(id); if (!p) return;
  actual = p; cant = 1;
  $('pFoto').style.backgroundImage = p.foto ? `url('${p.foto.startsWith('img/') ? '/' + p.foto : p.foto}')` : '';
  $('pFoto').style.height = p.foto ? '' : '70px';
  $('pNombre').textContent = nom(p); $('pDesc').textContent = des(p); $('pPrecio').textContent = M.plata(p.precio);
  $('pAdic').innerHTML = (p.adiciones || []).length ? `<label>${M.t('Adiciones', 'Add-ons')}</label>` + p.adiciones.map((a, i) => `<label class="adic"><span><input type="checkbox" data-a="${i}"> ${M.esc(a.nombre)}</span><b>+${M.plata(a.precio)}</b></label>`).join('') : '';
  $('pNota').value = '';
  actualizarBotonProd();
  M.hoja('hProd', true);
}
function precioActual() { const ad = [...document.querySelectorAll('#pAdic input:checked')].map((x) => actual.adiciones[x.dataset.a]); return (actual.precio + ad.reduce((s, a) => s + a.precio, 0)) * cant; }
function actualizarBotonProd() {
  $('pCant').textContent = cant;
  const b = $('pAgregar');
  if (actual.agotado) { b.textContent = M.t('Agotado por hoy', 'Sold out today'); b.disabled = true; return; }
  b.disabled = false; b.textContent = `${M.t('Agregar', 'Add')} · ${M.plata(precioActual())}`;
}
$('pAdic').addEventListener('change', actualizarBotonProd);
$('pMenos').onclick = () => { cant = Math.max(1, cant - 1); actualizarBotonProd(); };
$('pMas').onclick = () => { cant = Math.min(99, cant + 1); actualizarBotonProd(); };
$('pAgregar').onclick = () => {
  const adic = [...document.querySelectorAll('#pAdic input:checked')].map((x) => actual.adiciones[x.dataset.a].nombre);
  const nota = $('pNota').value.trim();
  const ex = carrito.find((l) => l.id === actual.id && l.nota === nota && l.adic.join('|') === adic.join('|'));
  if (ex) ex.cant = Math.min(99, ex.cant + cant); else carrito.push({ id: actual.id, cant, adic, nota });
  guardarCarrito(); M.hoja('hProd', false); pintarCarta(); pintarCarrito(true);
  if (navigator.vibrate) navigator.vibrate(30);
  M.toast(M.t('Agregado a tu pedido', 'Added to your order'), 'ok');
};

/* ---------- Carrito y pedido ---------- */
function pintarCarrito(salta) {
  const n = cantTotal(); const b = $('carritoBtn');
  b.classList.toggle('oculto', !n);
  $('carritoN').textContent = n; $('carritoTotal').textContent = M.plata(subtotal());
  if (salta) { b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta'); }
}
$('carritoBtn').onclick = () => { abrirPedido(); };
const CLI = 'mv_cliente';
function abrirPedido() {
  let c = {}; try { c = JSON.parse(localStorage.getItem(CLI) || '{}'); } catch {}
  $('cNombre').value = c.nombre || ''; $('cCel').value = c.celular || ''; $('cDir').value = c.direccion || ''; $('cBarrio').value = c.barrio || '';
  const mesaUrl = new URLSearchParams(location.search).get('mesa');
  if (mesaUrl) $('cMesa').value = mesaUrl;
  const tipos = [['domicilio', 'Domicilio', 'Delivery'], ['recoger', 'Para recoger', 'Pick-up'], ['mesa', 'En la mesa', 'At the table']].filter((t) => R.servicios[t[0]]);
  if (!tipo || !R.servicios[tipo]) tipo = mesaUrl && R.servicios.mesa ? 'mesa' : tipos[0]?.[0];
  $('tiposPedido').innerHTML = tipos.map((t) => `<button class="tipo-p ${t[0] === tipo ? 'on' : ''}" data-t="${t[0]}">${M.t(t[1], t[2])}</button>`).join('');
  $('cPago').innerHTML = (R.pagos || ['Efectivo']).map((p) => `<option ${p === c.pago ? 'selected' : ''}>${M.esc(p)}</option>`).join('');
  $('datosPago').textContent = R.datosPago || '';
  pintarPedido(); M.hoja('hPedido', true);
}
$('tiposPedido').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tipo = b.dataset.t; document.querySelectorAll('.tipo-p').forEach((x) => x.classList.toggle('on', x === b)); pintarPedido(); });
function pintarPedido() {
  $('itemsPedido').innerHTML = carrito.map((l, i) => {
    const p = prodDe(l.id); if (!p) return '';
    return `<div class="item-p"><div class="ft" style="${fondo(p.foto)}"></div><div class="tx"><b>${M.esc(nom(p))}</b>
      ${l.adic.length ? `<small>+ ${M.esc(l.adic.join(', '))}</small>` : ''}${l.nota ? `<small>${M.t('Nota', 'Note')}: ${M.esc(l.nota)}</small>` : ''}
      <small style="color:var(--tx);font-weight:700">${M.plata(lineaTotal(l))}</small></div>
      <div class="contador"><button data-menos="${i}">−</button><b>${l.cant}</b><button data-mas="${i}">+</button></div></div>`;
  }).join('') || `<p class="mut">${M.t('Tu pedido está vacío.', 'Your order is empty.')}</p>`;
  $('bCel').classList.toggle('oculto', tipo === 'mesa');
  $('bDir').classList.toggle('oculto', tipo !== 'domicilio');
  $('bMesa').classList.toggle('oculto', tipo !== 'mesa');
  const st = subtotal(); const dom = tipo === 'domicilio' ? R.costoDomicilio || 0 : 0;
  const falta = tipo === 'domicilio' && R.pedidoMinimo && st < R.pedidoMinimo ? R.pedidoMinimo - st : 0;
  $('totales').innerHTML = `<div><span>Subtotal</span><b>${M.plata(st)}</b></div>` +
    (tipo === 'domicilio' ? `<div><span>${M.t('Domicilio', 'Delivery')}</span><b>${dom ? M.plata(dom) : M.t('Gratis', 'Free')}</b></div>` : '') +
    `<div class="tot"><span>Total</span><span>${M.plata(st + dom)}</span></div>` +
    (falta ? `<p style="color:#b42318;font-weight:600;margin-top:6px">${M.t('Te faltan', 'You need')} ${M.plata(falta)} ${M.t('para el pedido mínimo de domicilio.', 'more for the delivery minimum.')}</p>` : '');
  const ab = M.abierto(R);
  $('btnEnviar').disabled = !carrito.length || !!falta || !ab;
  $('btnEnviar').textContent = ab ? M.t('Enviar pedido por WhatsApp', 'Send order on WhatsApp') : M.t('El restaurante está cerrado', 'The restaurant is closed');
}
$('itemsPedido').addEventListener('click', (e) => {
  const m = e.target.closest('[data-menos]'), p = e.target.closest('[data-mas]');
  if (m) { const l = carrito[m.dataset.menos]; l.cant--; if (l.cant < 1) carrito.splice(m.dataset.menos, 1); }
  else if (p) { const l = carrito[p.dataset.mas]; l.cant = Math.min(99, l.cant + 1); } else return;
  guardarCarrito(); pintarPedido(); pintarCarrito(); pintarCarta();
  if (!carrito.length) M.hoja('hPedido', false);
});

function mensajeWhatsApp(p) {
  const L = [];
  L.push(`*Pedido #${p.num}* · ${R.nombre}`);
  const l0 = M.lang; M.lang = 'es'; L.push(`${M.fechaLarga(p.fecha)}, ${M.hora12(p.hora)}`); M.lang = l0;
  L.push('------------------------------');
  for (const i of p.items) {
    L.push(`${i.cant} x ${i.nombre} — ${M.plata(i.total)}`);
    for (const a of i.adic) L.push(`   + ${a.nombre}`);
    if (i.nota) L.push(`   Nota: ${i.nota}`);
  }
  L.push('------------------------------');
  L.push(`Subtotal: ${M.plata(p.subtotal)}`);
  if (p.tipo === 'domicilio') L.push(`Domicilio: ${p.domicilio ? M.plata(p.domicilio) : 'Gratis'}`);
  L.push(`*Total: ${M.plata(p.total)}*`);
  L.push('------------------------------');
  L.push(`Entrega: ${{ domicilio: 'Domicilio', recoger: 'Para recoger', mesa: 'En la mesa' }[p.tipo]}`);
  L.push(`Nombre: ${p.nombre}`);
  if (p.celular) L.push(`Celular: ${p.celular}`);
  if (p.tipo === 'domicilio') L.push(`Dirección: ${p.direccion}${p.barrio ? ' (' + p.barrio + ')' : ''}`);
  if (p.tipo === 'mesa') L.push(`Mesa: ${p.mesa}`);
  L.push(`Pago: ${p.pago}`);
  if (p.nota) L.push(`Comentario: ${p.nota}`);
  if (p.idioma === 'en') L.push('(Cliente en inglés)');
  L.push('', `Hecho con Menú Vibras · ${location.origin}/r/${R.slug}`);
  return L.join('\n');
}
$('btnEnviar').onclick = async () => {
  const b = $('btnEnviar'); b.disabled = true; const txt0 = b.textContent; b.textContent = M.t('Enviando…', 'Sending…');
  const datos = { nombre: $('cNombre').value, celular: $('cCel').value, direccion: $('cDir').value, barrio: $('cBarrio').value, mesa: $('cMesa').value, pago: $('cPago').value, nota: $('cNota').value, tipo, idioma: M.lang, items: carrito };
  try { localStorage.setItem(CLI, JSON.stringify({ nombre: datos.nombre, celular: datos.celular, direccion: datos.direccion, barrio: datos.barrio, pago: datos.pago })); } catch {}
  try {
    const { pedido } = await M.api('pedido/' + R.slug, { method: 'POST', body: datos });
    const texto = mensajeWhatsApp(pedido);
    const wa = `https://wa.me/57${R.whatsapp}?text=${encodeURIComponent(texto)}`;
    carrito = []; guardarCarrito(); $('cNota').value = ''; pintarCarrito(); pintarCarta();
    M.hoja('hPedido', false);
    $('numListo').textContent = pedido.num;
    if (R.slug === 'demo') {
      $('waListo').removeAttribute('href'); $('waListo').classList.add('oculto');
      $('hListo').querySelector('p').innerHTML = M.t('Esto es una demostración: en tu carta, este pedido te llegaría así por WhatsApp:', 'This is a demo: on your menu, the order would reach you on WhatsApp like this:') +
        `<pre style="text-align:left;white-space:pre-wrap;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:12px;font:13px/1.45 Inter;color:var(--tx)">${M.esc(texto)}</pre>`;
      M.hoja('hListo', true);
    } else {
      $('waListo').href = wa; M.hoja('hListo', true);
      setTimeout(() => { location.href = wa; }, 500);
    }
  } catch (e) {
    M.toast(M.err(e), 'mal');
    if (['producto_agotado', 'producto_no_existe', 'cerrado'].includes(e.message)) await refrescar(true);
  } finally { b.textContent = txt0; pintarPedido(); }
};

/* ---------- Actualizar carta (precios y agotados) ---------- */
async function refrescar(silencio) {
  try {
    const d = await M.api('menu/' + R.slug);
    R = d.rest; limpiarCarrito(); M.aplicar();
    if (!silencio) M.toast(M.t('Carta actualizada', 'Menu updated'), 'ok');
  } catch (e) { if (!silencio) M.toast(M.err(e), 'mal'); }
}
$('btnRefrescar').onclick = () => refrescar(false);

iniciar();
