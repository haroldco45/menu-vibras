// Panel de administración — Menú Vibras (Vibras Positivas HM)
const $ = (id) => document.getElementById(id);
const SES = 'mv_sesion';
let A = null;      // { slug, clave }
let R = null;      // restaurante
let sucio = false;
let vista = 'pedidos';
let fechaPed = M.ahoraCol().fecha;
let pedidos = [];
let ultimoNum = 0;
let banco = null;
const fondo = (f) => (f ? `background-image:url('${M.esc(f.startsWith('img/') ? '/' + f : f)}')` : '');
const sitio = () => location.origin;
const urlCarta = () => `${sitio()}/r/${A.slug}`;
const PAGOS = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Tarjeta', 'Bre-B'];
const ESTADOS = [['nuevo', 'Nuevo', 'New'], ['preparando', 'Preparando', 'Preparing'], ['enviado', 'En camino', 'On the way'], ['entregado', 'Entregado', 'Delivered'], ['cancelado', 'Cancelado', 'Cancelled']];
const nomEstado = (e) => { const x = ESTADOS.find((s) => s[0] === e) || ESTADOS[0]; return M.t(x[1], x[2]); };
const api = (ruta, o = {}) => M.api(ruta, { ...o, auth: A }).catch((e) => { if (e.status === 401) salir(); throw e; });

/* ================= ACCESO ================= */
document.querySelectorAll('[data-pes]').forEach((b) => b.onclick = () => pestana(b.dataset.pes));
function pestana(p) {
  document.querySelectorAll('[data-pes]').forEach((x) => x.classList.toggle('on', x.dataset.pes === p));
  $('fRegistro').classList.toggle('oculto', p !== 'registro'); $('fEntrar').classList.toggle('oculto', p !== 'entrar');
}
const aSlug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'y').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
let slugTocado = false, tSlug;
$('rNombre').addEventListener('input', () => { if (!slugTocado) { $('rSlug').value = aSlug($('rNombre').value); revisarSlug(); } });
$('rSlug').addEventListener('input', () => { slugTocado = true; const v = aSlug($('rSlug').value); if (v !== $('rSlug').value) $('rSlug').value = v; revisarSlug(); });
function revisarSlug() {
  clearTimeout(tSlug); const s = $('rSlug').value; const el = $('rSlugEstado');
  if (s.length < 3) { el.textContent = M.t('Mínimo 3 letras.', 'At least 3 characters.'); el.style.color = ''; return; }
  el.textContent = M.t('Revisando…', 'Checking…'); el.style.color = '';
  tSlug = setTimeout(async () => {
    try { const d = await M.api('disponible?slug=' + encodeURIComponent(s)); el.textContent = d.disponible ? `${sitio()}/r/${s} · ${M.t('disponible', 'available')}` : M.t('Esa dirección no está disponible. Prueba otra.', 'Not available. Try another.'); el.style.color = d.disponible ? 'var(--ok)' : '#b42318'; } catch {}
  }, 400);
}
$('fRegistro').onsubmit = async (e) => {
  e.preventDefault();
  if ($('rClave').value !== $('rClave2').value) return M.toast(M.t('Las claves no coinciden.', 'Passwords do not match.'), 'mal');
  const b = e.submitter; b.disabled = true;
  try {
    const body = { nombre: $('rNombre').value, slug: $('rSlug').value, whatsapp: $('rWa').value, ciudad: $('rCiudad').value, tipo: $('rTipo').value, clave: $('rClave').value, web: $('rWeb').value };
    await M.api('registro', { method: 'POST', body });
    entrarCon({ slug: body.slug, clave: body.clave }, true);
  } catch (er) { M.toast(M.err(er), 'mal'); } finally { b.disabled = false; }
};
$('fEntrar').onsubmit = async (e) => {
  e.preventDefault();
  const b = e.submitter; b.disabled = true;
  const slug = aSlug($('eSlug').value.replace(/^.*\/r\//, '')), clave = $('eClave').value;
  try {
    const d = await M.api('entrar', { method: 'POST', body: { slug, clave } });
    if (d.super) { A = { slug: 'superadmin', clave }; guardarSesion(); return abrirSuper(); }
    entrarCon({ slug, clave });
  } catch (er) { M.toast(M.err(er), 'mal'); } finally { b.disabled = false; }
};
function guardarSesion() { try { localStorage.setItem(SES, JSON.stringify(A)); } catch {} }
async function entrarCon(a, nuevo) {
  A = a; guardarSesion();
  try { const d = await api('admin/rest'); R = d.rest; } catch (e) { M.toast(M.err(e), 'mal'); return; }
  $('acceso').classList.add('oculto'); $('panel').classList.remove('oculto');
  pintarCabecera(); ir(nuevo ? 'carta' : 'pedidos');
  if (nuevo) M.toast(M.t('¡Tu carta está creada! Ahora agrega tus platos.', 'Your menu is ready! Now add your dishes.'), 'ok');
}
function salir() { try { localStorage.removeItem(SES); } catch {} location.href = '/admin.html#entrar'; location.reload(); }

/* ================= PANEL ================= */
function pintarCabecera() {
  $('nomPanel').textContent = R.nombre; $('urlPanel').textContent = urlCarta().replace(/^https?:\/\//, '');
  $('logoMini').setAttribute('style', fondo(R.logo)); $('verCarta').href = '/r/' + A.slug;
  const ab = M.abierto(R);
  $('estadoChip').innerHTML = `<span class="punto ${ab ? '' : 'cerrado'}"></span> ${ab ? M.t('Abierto', 'Open') : M.t('Cerrado', 'Closed')}`;
}
$('tabsPanel').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) ir(b.dataset.v); };
function ir(v) {
  vista = v;
  document.querySelectorAll('#tabsPanel [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  ['pedidos', 'carta', 'negocio', 'compartir', 'informes', 'mas'].forEach((x) => $('v-' + x).classList.toggle('oculto', x !== v));
  ({ pedidos: verPedidos, carta: verCarta, negocio: verNegocio, compartir: verCompartir, informes: verInformes, mas: verMas })[v]();
  scrollTo({ top: 0, behavior: 'smooth' });
}
function marcarSucio() { sucio = true; $('barraGuardar').classList.remove('oculto'); }
addEventListener('beforeunload', (e) => { if (sucio) { e.preventDefault(); e.returnValue = ''; } });
$('btnGuardar').onclick = guardar;
async function guardar() {
  const b = $('btnGuardar'); b.disabled = true;
  try {
    const d = await api('admin/rest', { method: 'POST', body: R });
    R = d.rest; sucio = false; $('barraGuardar').classList.add('oculto');
    pintarCabecera(); M.toast(M.t('Guardado. Tu carta ya está actualizada.', 'Saved. Your menu is updated.'), 'ok');
    if (vista === 'carta') verCarta(); if (vista === 'negocio') verNegocio();
  } catch (e) { M.toast(M.err(e), 'mal'); } finally { b.disabled = false; }
}

/* ================= PEDIDOS ================= */
async function cargarPedidos(avisar) {
  try {
    const d = await api('admin/pedidos?fecha=' + fechaPed);
    const max = Math.max(0, ...d.pedidos.map((p) => p.num));
    if (avisar && ultimoNum && max > ultimoNum && fechaPed === M.ahoraCol().fecha) sonar();
    if (fechaPed === M.ahoraCol().fecha) ultimoNum = Math.max(ultimoNum, max);
    pedidos = d.pedidos;
  } catch (e) { if (!avisar) M.toast(M.err(e), 'mal'); }
}
function sonar() {
  M.toast(M.t('¡Llegó un pedido nuevo!', 'New order!'), 'ok');
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18, 0.36].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [880, 1175, 1568][i]; g.gain.setValueAtTime(0.25, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.25); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.26); });
  } catch {}
}
async function verPedidos() {
  const v = $('v-pedidos');
  v.innerHTML = `<div class="fila"><h2 class="titulo-v" style="flex:1">${M.t('Pedidos', 'Orders')}</h2>
    <input type="date" id="fPed" value="${fechaPed}" style="width:auto"><button class="btn sec peq" id="recargarPed">${M.t('Actualizar', 'Refresh')}</button></div>
    <div id="resPed"></div><div id="listaPed"><p class="mut">${M.t('Cargando…', 'Loading…')}</p></div>`;
  $('fPed').onchange = async (e) => { fechaPed = e.target.value || M.ahoraCol().fecha; await cargarPedidos(); pintarPedidos(); };
  $('recargarPed').onclick = async () => { await cargarPedidos(); pintarPedidos(); M.toast(M.t('Pedidos actualizados', 'Orders refreshed')); };
  await cargarPedidos(); pintarPedidos();
}
function pintarPedidos() {
  if (vista !== 'pedidos' || !$('listaPed')) return;
  const val = pedidos.filter((p) => p.estado !== 'cancelado');
  const venta = val.reduce((s, p) => s + p.total, 0);
  $('resPed').innerHTML = `<div class="kpis"><div class="kpi dest"><span>${M.t('Ventas del día', 'Sales today')}</span><b>${M.plata(venta)}</b></div>
    <div class="kpi"><span>${M.t('Pedidos', 'Orders')}</span><b>${val.length}</b></div>
    <div class="kpi"><span>${M.t('Por atender', 'Pending')}</span><b>${pedidos.filter((p) => ['nuevo', 'preparando', 'enviado'].includes(p.estado)).length}</b></div></div>`;
  if (R.guardarPedidos === false) { $('listaPed').innerHTML = `<div class="panel mut">${M.t('Tienes desactivado guardar pedidos en el panel. Te llegan solo por WhatsApp. Puedes activarlo en Mi negocio.', 'Saving orders is off. They only reach you on WhatsApp. Turn it on in My business.')}</div>`; return; }
  if (!pedidos.length) { $('listaPed').innerHTML = `<div class="panel" style="text-align:center;padding:36px"><h3 style="font-size:22px">${M.t('Aún no hay pedidos este día', 'No orders this day yet')}</h3><p class="mut" style="margin:8px 0 16px">${M.t('Comparte tu enlace y tu QR para empezar a recibirlos.', 'Share your link and QR to start receiving them.')}</p><button class="btn" onclick="ir('compartir')">${M.t('Compartir mi carta', 'Share my menu')}</button></div>`; return; }
  $('listaPed').innerHTML = pedidos.map((p) => `
    <article class="pedido ${p.estado}">
      <div class="enc"><span class="num">#${p.num}</span><span class="estado ${p.estado}">${nomEstado(p.estado)}</span><span class="mut" style="flex:1;text-align:right">${M.hora12(p.hora)}</span></div>
      <p style="margin-top:6px"><b>${M.esc(p.nombre)}</b> · ${M.t({ domicilio: 'Domicilio', recoger: 'Para recoger', mesa: 'Mesa ' + M.esc(p.mesa) }[p.tipo], { domicilio: 'Delivery', recoger: 'Pick-up', mesa: 'Table ' + M.esc(p.mesa) }[p.tipo])}${p.celular ? ' · ' + M.esc(p.celular) : ''}</p>
      ${p.tipo === 'domicilio' ? `<p class="mut">${M.esc(p.direccion)}${p.barrio ? ' (' + M.esc(p.barrio) + ')' : ''}</p>` : ''}
      <ul>${p.items.map((i) => `<li>${i.cant} × ${M.esc(i.nombre)} <b style="float:right">${M.plata(i.total)}</b>${i.adic.map((a) => `<small>+ ${M.esc(a.nombre)}</small>`).join('')}${i.nota ? `<small>${M.t('Nota', 'Note')}: ${M.esc(i.nota)}</small>` : ''}</li>`).join('')}</ul>
      <div class="fila" style="justify-content:space-between"><span class="mut">${M.esc(p.pago)}${p.domicilio ? ' · ' + M.t('domicilio', 'delivery') + ' ' + M.plata(p.domicilio) : ''}</span><b style="font-size:20px">${M.plata(p.total)}</b></div>
      ${p.nota ? `<p class="mut" style="margin-top:6px">${M.t('Comentario', 'Comment')}: ${M.esc(p.nota)}</p>` : ''}
      <div class="fila" style="margin-top:12px;gap:8px">
        ${ESTADOS.filter((s) => s[0] !== p.estado).map((s) => `<button class="btn ${s[0] === 'cancelado' ? 'peligro' : 'sec'} peq" data-est="${s[0]}" data-num="${p.num}">${M.t(s[1], s[2])}</button>`).join('')}
        ${p.celular ? `<a class="btn wa peq" target="_blank" rel="noopener" href="https://wa.me/57${p.celular}?text=${encodeURIComponent(`Hola ${p.nombre}, tu pedido #${p.num} de ${R.nombre} está: ${nomEstado(p.estado)}.`)}">WhatsApp</a>` : ''}
        <button class="btn sec peq" data-imp="${p.num}">${M.t('Imprimir', 'Print')}</button>
      </div>
    </article>`).join('');
}
$('v-pedidos').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-est]');
  if (b) {
    if (b.dataset.est === 'cancelado' && !confirm(M.t('¿Cancelar este pedido?', 'Cancel this order?'))) return;
    b.disabled = true;
    try { const d = await api('admin/estado', { method: 'POST', body: { fecha: fechaPed, num: Number(b.dataset.num), estado: b.dataset.est } }); pedidos = pedidos.map((p) => (p.num === d.pedido.num ? d.pedido : p)); pintarPedidos(); }
    catch (er) { M.toast(M.err(er), 'mal'); b.disabled = false; }
  }
  const im = e.target.closest('[data-imp]');
  if (im) imprimirTicket(pedidos.find((p) => p.num === Number(im.dataset.imp)));
});
function imprimirTicket(p) {
  $('imprimir').innerHTML = `<div class="ticket"><b>${M.esc(R.nombre)}</b><br>Pedido #${p.num} · ${M.fechaLarga(p.fecha)} ${M.hora12(p.hora)}<br>--------------------------------<br>
    ${p.items.map((i) => `${i.cant} x ${M.esc(i.nombre)} ${M.plata(i.total)}<br>${i.adic.map((a) => `&nbsp;&nbsp;+ ${M.esc(a.nombre)}<br>`).join('')}${i.nota ? `&nbsp;&nbsp;Nota: ${M.esc(i.nota)}<br>` : ''}`).join('')}
    --------------------------------<br>Subtotal ${M.plata(p.subtotal)}<br>${p.domicilio ? `Domicilio ${M.plata(p.domicilio)}<br>` : ''}<b>TOTAL ${M.plata(p.total)}</b><br>--------------------------------<br>
    ${M.esc(p.nombre)} ${M.esc(p.celular || '')}<br>${p.tipo === 'domicilio' ? M.esc(p.direccion) + ' ' + M.esc(p.barrio || '') + '<br>' : p.tipo === 'mesa' ? 'Mesa ' + M.esc(p.mesa) + '<br>' : 'Para recoger<br>'}Pago: ${M.esc(p.pago)}<br>${p.nota ? 'Comentario: ' + M.esc(p.nota) + '<br>' : ''}<br>Menú Vibras</div>`;
  print();
}
// Revisa pedidos nuevos cada 60 s solo con el panel abierto y a la vista (ahorra créditos)
setInterval(async () => { if (A && R && vista === 'pedidos' && document.visibilityState === 'visible' && fechaPed === M.ahoraCol().fecha) { await cargarPedidos(true); pintarPedidos(); } }, 60000);
document.addEventListener('visibilitychange', async () => { if (A && R && vista === 'pedidos' && document.visibilityState === 'visible') { await cargarPedidos(true); pintarPedidos(); } });

/* ================= CARTA ================= */
function verCarta() {
  const v = $('v-carta');
  const cats = R.categorias || [];
  const sinCat = R.productos.filter((p) => !cats.some((c) => c.id === p.cat));
  v.innerHTML = `<div class="fila"><h2 class="titulo-v" style="flex:1">${M.t('Mi carta', 'My menu')}</h2>
      <button class="btn sec peq" id="nuevaCat">${M.t('Nueva categoría', 'New category')}</button><button class="btn peq" id="nuevoProd">${M.t('Agregar plato', 'Add dish')}</button></div>
    <p class="mut" style="margin-bottom:16px">${M.t('Toca un plato para editarlo. El interruptor marca si hay o no hay (agotado). Al terminar, toca Guardar cambios.', 'Tap a dish to edit it. The switch marks it available or sold out. When done, tap Save changes.')}</p>
    ${!R.productos.length ? `<div class="panel" style="text-align:center;padding:30px;margin-bottom:18px"><h3 style="font-size:22px">${M.t('Tu carta está vacía', 'Your menu is empty')}</h3><p class="mut" style="margin:8px 0 14px">${M.t('Agrega tu primer plato con foto y precio.', 'Add your first dish with photo and price.')}</p><button class="btn" onclick="editarProducto()">${M.t('Agregar mi primer plato', 'Add my first dish')}</button></div>` : ''}
    ${cats.map((c, ci) => bloqueCat(c, ci, cats.length)).join('')}
    ${sinCat.length ? `<div class="cat-bloque"><div class="cat-cab"><h3>${M.t('Sin categoría', 'No category')}</h3></div>${sinCat.map(filaProd).join('')}</div>` : ''}`;
  $('nuevaCat').onclick = () => { const n = prompt(M.t('Nombre de la nueva categoría (ej.: Postres)', 'New category name (e.g.: Desserts)')); if (!n) return; R.categorias.push({ id: 'c' + Date.now().toString(36), nombre: n.trim().slice(0, 60), nombreEn: '' }); marcarSucio(); verCarta(); };
  $('nuevoProd').onclick = () => editarProducto();
}
function bloqueCat(c, ci, n) {
  const prods = R.productos.filter((p) => p.cat === c.id);
  return `<div class="cat-bloque"><div class="cat-cab"><h3>${M.esc(c.nombre)}${c.nombreEn ? ` <small class="mut" style="font:500 14px Inter">· ${M.esc(c.nombreEn)}</small>` : ''}</h3>
    <button class="btn-ico" data-catsub="${ci}" ${ci === 0 ? 'disabled style="opacity:.3"' : ''}>↑</button><button class="btn-ico" data-catbaj="${ci}" ${ci === n - 1 ? 'disabled style="opacity:.3"' : ''}>↓</button>
    <button class="btn sec peq" data-catedit="${ci}">${M.t('Editar', 'Edit')}</button></div>
    ${prods.map(filaProd).join('') || `<p class="mut" style="padding:6px 0 4px">${M.t('Sin platos todavía.', 'No dishes yet.')}</p>`}
    <button class="btn sec peq" data-nuevoen="${M.esc(c.id)}">+ ${M.t('Agregar en', 'Add to')} ${M.esc(c.nombre)}</button></div>`;
}
function filaProd(p) {
  const i = R.productos.indexOf(p);
  return `<div class="p-adm ${p.agotado ? 'agotado' : ''}">
    <div class="ft" style="${fondo(p.foto)}" data-ed="${i}"></div>
    <div class="tx" data-ed="${i}"><b>${M.esc(p.nombre)}</b><span class="mut">${M.plata(p.precio)}${p.destacado ? ' · ' + M.t('Recomendado', 'Featured') : ''}${p.oculto ? ' · ' + M.t('Oculto', 'Hidden') : ''}</span></div>
    <div class="fila" style="gap:4px;flex-wrap:nowrap"><button class="btn-ico" data-psub="${i}">↑</button><button class="btn-ico" data-pbaj="${i}">↓</button></div>
    <div class="ag"><label class="interruptor"><input type="checkbox" data-hay="${i}" ${p.agotado ? '' : 'checked'}><span></span></label>${p.agotado ? M.t('Agotado', 'Sold out') : M.t('Hay', 'Available')}</div>
  </div>`;
}
$('v-carta').addEventListener('click', (e) => {
  const t = e.target.closest('[data-ed],[data-psub],[data-pbaj],[data-catsub],[data-catbaj],[data-catedit],[data-nuevoen]'); if (!t) return;
  const d = t.dataset;
  if (d.ed !== undefined) return editarProducto(Number(d.ed));
  if (d.nuevoen) return editarProducto(null, d.nuevoen);
  const mover = (arr, i, j) => { if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; marcarSucio(); verCarta(); };
  if (d.catsub) return mover(R.categorias, +d.catsub, +d.catsub - 1);
  if (d.catbaj) return mover(R.categorias, +d.catbaj, +d.catbaj + 1);
  if (d.psub || d.pbaj) {
    const i = +(d.psub || d.pbaj); const p = R.productos[i];
    const mismos = R.productos.map((x, k) => [x, k]).filter(([x]) => x.cat === p.cat).map(([, k]) => k);
    const pos = mismos.indexOf(i); const otro = mismos[pos + (d.psub ? -1 : 1)];
    if (otro === undefined) return; [R.productos[i], R.productos[otro]] = [R.productos[otro], R.productos[i]]; marcarSucio(); return verCarta();
  }
  if (d.catedit) return editarCategoria(+d.catedit);
});
$('v-carta').addEventListener('change', (e) => { const c = e.target.closest('[data-hay]'); if (!c) return; R.productos[+c.dataset.hay].agotado = !c.checked; marcarSucio(); verCarta(); });

function editarCategoria(ci) {
  const c = R.categorias[ci];
  $('edTitulo').textContent = M.t('Categoría', 'Category');
  $('edCuerpo').innerHTML = `<label>${M.t('Nombre', 'Name')}</label><input id="cNom" value="${M.esc(c.nombre)}" maxlength="60">
    <label>${M.t('Nombre en inglés (opcional)', 'English name (optional)')}</label><input id="cNomEn" value="${M.esc(c.nombreEn || '')}" maxlength="60">
    <button class="btn ancho" style="margin-top:18px" id="cOk">${M.t('Listo', 'Done')}</button>
    <button class="btn peligro ancho" style="margin-top:10px" id="cBorrar">${M.t('Eliminar categoría', 'Delete category')}</button>`;
  $('cOk').onclick = () => { c.nombre = $('cNom').value.trim() || c.nombre; c.nombreEn = $('cNomEn').value.trim(); marcarSucio(); M.hoja('hEditor', false); verCarta(); };
  $('cBorrar').onclick = () => {
    const n = R.productos.filter((p) => p.cat === c.id).length;
    if (!confirm(n ? M.t(`Esta categoría tiene ${n} platos. Se borrarán también. ¿Seguro?`, `This category has ${n} dishes. They will be deleted too. Sure?`) : M.t('¿Eliminar la categoría?', 'Delete category?'))) return;
    R.productos = R.productos.filter((p) => p.cat !== c.id); R.categorias.splice(ci, 1); marcarSucio(); M.hoja('hEditor', false); verCarta();
  };
  M.hoja('hEditor', true);
}

let edFoto = '';
function editarProducto(i = null, catId) {
  if (!R.categorias.length) R.categorias.push({ id: 'platos', nombre: 'Platos', nombreEn: 'Dishes' });
  const nuevo = i === null;
  const p = nuevo ? { id: 'p' + Date.now().toString(36), cat: catId || R.categorias[0].id, nombre: '', nombreEn: '', desc: '', descEn: '', precio: 0, foto: '', adiciones: [], agotado: false, destacado: false, oculto: false } : { ...R.productos[i] };
  edFoto = p.foto || '';
  $('edTitulo').textContent = nuevo ? M.t('Nuevo plato', 'New dish') : M.t('Editar plato', 'Edit dish');
  $('edCuerpo').innerHTML = `
    <div class="foto-ed" id="edFotoCaja" style="${fondo(edFoto)}">
      <label class="btn peq" style="margin:0">${M.t('Subir foto', 'Upload photo')}<input type="file" accept="image/*" id="edArchivo" class="oculto"></label>
      <button class="btn sec peq" id="edBanco">${M.t('Fotos de ejemplo', 'Sample photos')}</button>
      ${edFoto ? `<button class="btn sec peq" id="edQuitar">${M.t('Quitar', 'Remove')}</button>` : ''}
    </div>
    <label>${M.t('Nombre del plato', 'Dish name')}</label><input id="eNom" value="${M.esc(p.nombre)}" maxlength="80" placeholder="Bandeja paisa">
    <div class="grid2"><div><label>${M.t('Precio', 'Price')}</label><input id="ePrecio" inputmode="numeric" value="${p.precio || ''}" placeholder="25000"></div>
    <div><label>${M.t('Categoría', 'Category')}</label><select id="eCat">${R.categorias.map((c) => `<option value="${M.esc(c.id)}" ${c.id === p.cat ? 'selected' : ''}>${M.esc(c.nombre)}</option>`).join('')}</select></div></div>
    <label>${M.t('Descripción', 'Description')}</label><textarea id="eDesc" maxlength="280" placeholder="${M.t('Qué trae, porción, acompañantes…', 'What it includes, portion, sides…')}">${M.esc(p.desc)}</textarea>
    <details style="margin-top:12px"><summary style="font-weight:700;cursor:pointer">${M.t('En inglés (para turistas, opcional)', 'In English (for tourists, optional)')}</summary>
      <label>${M.t('Nombre en inglés', 'English name')}</label><input id="eNomEn" value="${M.esc(p.nombreEn || '')}" maxlength="80">
      <label>${M.t('Descripción en inglés', 'English description')}</label><textarea id="eDescEn" maxlength="280">${M.esc(p.descEn || '')}</textarea></details>
    <label>${M.t('Adiciones (una por línea: nombre = precio)', 'Add-ons (one per line: name = price)')}</label>
    <textarea id="eAdic" placeholder="Queso extra = 2500&#10;Aguacate = 3000">${(p.adiciones || []).map((a) => `${a.nombre} = ${a.precio}`).join('\n')}</textarea>
    <div class="fila" style="margin-top:12px"><label class="check"><input type="checkbox" id="eDest" ${p.destacado ? 'checked' : ''}> ${M.t('Recomendado (sale arriba)', 'Featured (shown on top)')}</label>
    <label class="check"><input type="checkbox" id="eOculto" ${p.oculto ? 'checked' : ''}> ${M.t('Ocultar de la carta', 'Hide from menu')}</label></div>
    <button class="btn ancho" style="margin-top:18px" id="eOk">${nuevo ? M.t('Agregar a la carta', 'Add to menu') : M.t('Listo', 'Done')}</button>
    ${nuevo ? '' : `<button class="btn peligro ancho" style="margin-top:10px" id="eBorrar">${M.t('Eliminar plato', 'Delete dish')}</button>`}`;
  $('edArchivo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    M.toast(M.t('Subiendo foto…', 'Uploading photo…'));
    try { edFoto = await subirFoto(f, 1000); $('edFotoCaja').setAttribute('style', fondo(edFoto)); M.toast(M.t('Foto lista', 'Photo ready'), 'ok'); } catch (er) { M.toast(M.err(er), 'mal'); }
  };
  $('edBanco').onclick = () => abrirBanco((f) => { edFoto = f; $('edFotoCaja').setAttribute('style', fondo(edFoto)); });
  if ($('edQuitar')) $('edQuitar').onclick = () => { edFoto = ''; $('edFotoCaja').setAttribute('style', ''); };
  $('eOk').onclick = () => {
    const nom = $('eNom').value.trim(); if (!nom) return M.toast(M.t('Escribe el nombre del plato.', 'Type the dish name.'), 'mal');
    const precio = Number(String($('ePrecio').value).replace(/\D/g, '')) || 0;
    const adiciones = $('eAdic').value.split('\n').map((l) => { const [a, b] = l.split('='); return { nombre: (a || '').trim(), precio: Number(String(b || '').replace(/\D/g, '')) || 0 }; }).filter((a) => a.nombre);
    Object.assign(p, { nombre: nom, precio, cat: $('eCat').value, desc: $('eDesc').value.trim(), nombreEn: $('eNomEn').value.trim(), descEn: $('eDescEn').value.trim(), adiciones, destacado: $('eDest').checked, oculto: $('eOculto').checked, foto: edFoto });
    if (nuevo) R.productos.push(p); else R.productos[i] = p;
    marcarSucio(); M.hoja('hEditor', false); verCarta();
  };
  if (!nuevo) $('eBorrar').onclick = () => { if (!confirm(M.t('¿Eliminar este plato?', 'Delete this dish?'))) return; R.productos.splice(i, 1); marcarSucio(); M.hoja('hEditor', false); verCarta(); };
  M.hoja('hEditor', true);
}

/* Fotos: se achican en el celular antes de subir (ahorra datos y créditos) */
function comprimir(file, max) {
  return new Promise((ok, mal) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      let q = 0.8, d = c.toDataURL('image/jpeg', q);
      while (d.length > 1.1e6 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
      ok(d);
    };
    img.onerror = () => mal(new Error('foto_invalida')); img.src = u;
  });
}
async function subirFoto(file, max) { const data = await comprimir(file, max); const d = await api('admin/foto', { method: 'POST', body: { data } }); return d.foto; }
async function abrirBanco(elegir) {
  if (!banco) { try { banco = await (await fetch('/img/banco.json')).json(); } catch { banco = []; } }
  $('banco').innerHTML = banco.length ? banco.map((b, i) => `<button data-b="${i}"><div style="${fondo(b.archivo)}"></div><span>${M.esc(M.t(b.nombre, b.nombreEn))}</span></button>`).join('') : `<p class="mut">${M.t('Las fotos de ejemplo se están preparando.', 'Sample photos are being prepared.')}</p>`;
  $('banco').onclick = (e) => { const b = e.target.closest('[data-b]'); if (!b) return; elegir(banco[b.dataset.b].archivo); M.hoja('hBanco', false); };
  M.hoja('hBanco', true);
}

/* ================= MI NEGOCIO ================= */
function verNegocio() {
  const v = $('v-negocio'); const h = R.horario || {};
  v.innerHTML = `<h2 class="titulo-v">${M.t('Mi negocio', 'My business')}</h2>
  <div class="panel">
    <h3 style="font-size:20px">${M.t('Fotos', 'Photos')}</h3>
    <div class="grid2" style="margin-top:10px">
      <div><label>${M.t('Logo', 'Logo')}</label><div class="foto-ed" id="nLogo" style="height:150px;${fondo(R.logo)}"><label class="btn peq" style="margin:0">${M.t('Subir logo', 'Upload logo')}<input type="file" accept="image/*" class="oculto" data-sube="logo"></label></div></div>
      <div><label>${M.t('Foto de portada', 'Cover photo')}</label><div class="foto-ed" id="nPortada" style="height:150px;${fondo(R.portada)}"><label class="btn peq" style="margin:0">${M.t('Subir portada', 'Upload cover')}<input type="file" accept="image/*" class="oculto" data-sube="portada"></label><button class="btn sec peq" id="portadaBanco">${M.t('Ejemplos', 'Samples')}</button></div></div>
    </div>
    <p class="mut" style="font-size:13px;margin-top:8px">${M.t('La portada también sale cuando compartes el enlace por WhatsApp.', 'The cover also shows when you share the link on WhatsApp.')}</p>
  </div>
  <div class="panel" style="margin-top:14px">
    <h3 style="font-size:20px">${M.t('Datos', 'Details')}</h3>
    <label>${M.t('Nombre del negocio', 'Business name')}</label><input data-k="nombre" value="${M.esc(R.nombre)}" maxlength="80">
    <label>${M.t('Frase corta', 'Tagline')}</label><input data-k="eslogan" value="${M.esc(R.eslogan)}" maxlength="120" placeholder="${M.t('Ej.: Comida casera hecha con cariño', 'E.g.: Homemade food made with love')}">
    <div class="grid2"><div><label>${M.t('Tipo', 'Type')}</label><input data-k="tipo" value="${M.esc(R.tipo)}" maxlength="40"></div><div><label>${M.t('Ciudad', 'City')}</label><input data-k="ciudad" value="${M.esc(R.ciudad)}" maxlength="60"></div></div>
    <label>${M.t('Dirección del local', 'Address')}</label><input data-k="direccion" value="${M.esc(R.direccion)}" maxlength="120">
    <div class="grid2"><div><label>WhatsApp ${M.t('(donde llegan los pedidos)', '(orders go here)')}</label><input data-k="whatsapp" value="${M.esc(R.whatsapp)}" inputmode="numeric" maxlength="10"></div><div><label>Instagram</label><input data-k="instagram" value="${M.esc(R.instagram)}" maxlength="60" placeholder="@minegocio"></div></div>
    <label>${M.t('Color de tu carta', 'Menu color')}</label><input type="color" data-k="color" value="${M.esc(R.color || '#e8432e')}" style="height:52px;padding:4px">
    <label>${M.t('Aviso arriba de la carta (opcional)', 'Notice on top of the menu (optional)')}</label><input data-k="aviso" value="${M.esc(R.aviso)}" maxlength="240" placeholder="${M.t('Ej.: Hoy 2x1 en jugos', 'E.g.: 2-for-1 juices today')}">
  </div>
  <div class="panel" style="margin-top:14px">
    <h3 style="font-size:20px">${M.t('Horario', 'Hours')}</h3>
    <div class="fila" style="margin-top:10px">${M.DIAS.map((d, i) => `<label class="check"><input type="checkbox" data-dia="${i}" ${(h.dias || []).includes(i) ? 'checked' : ''}> ${M.t(d[0], d[1])}</label>`).join('')}</div>
    <div class="grid2"><div><label>${M.t('Abre', 'Opens')}</label><input type="time" data-h="abre" value="${h.abre || '11:00'}"></div><div><label>${M.t('Cierra', 'Closes')}</label><input type="time" data-h="cierra" value="${h.cierra || '21:00'}"></div></div>
    <label>${M.t('Estado de la carta', 'Menu status')}</label>
    <select data-k="estadoManual"><option value="auto" ${R.estadoManual === 'auto' ? 'selected' : ''}>${M.t('Según el horario', 'Follow the hours')}</option><option value="abierto" ${R.estadoManual === 'abierto' ? 'selected' : ''}>${M.t('Abierto siempre (recibe pedidos)', 'Always open')}</option><option value="cerrado" ${R.estadoManual === 'cerrado' ? 'selected' : ''}>${M.t('Cerrado (no recibe pedidos)', 'Closed (no orders)')}</option></select>
  </div>
  <div class="panel" style="margin-top:14px">
    <h3 style="font-size:20px">${M.t('Pedidos y pagos', 'Orders and payments')}</h3>
    <div class="fila" style="margin-top:10px">${[['domicilio', 'Domicilio', 'Delivery'], ['recoger', 'Para recoger', 'Pick-up'], ['mesa', 'En la mesa', 'At the table']].map((s) => `<label class="check"><input type="checkbox" data-serv="${s[0]}" ${R.servicios[s[0]] ? 'checked' : ''}> ${M.t(s[1], s[2])}</label>`).join('')}</div>
    <div class="grid2"><div><label>${M.t('Valor del domicilio', 'Delivery fee')}</label><input data-k="costoDomicilio" data-num value="${R.costoDomicilio || ''}" inputmode="numeric" placeholder="0 = ${M.t('gratis', 'free')}"></div>
    <div><label>${M.t('Pedido mínimo para domicilio', 'Delivery minimum')}</label><input data-k="pedidoMinimo" data-num value="${R.pedidoMinimo || ''}" inputmode="numeric" placeholder="0"></div></div>
    <label>${M.t('Tiempo de entrega', 'Delivery time')}</label><input data-k="tiempoEntrega" value="${M.esc(R.tiempoEntrega)}" maxlength="40">
    <label>${M.t('Formas de pago', 'Payment methods')}</label>
    <div class="fila">${PAGOS.map((p) => `<label class="check"><input type="checkbox" data-pago="${p}" ${(R.pagos || []).includes(p) ? 'checked' : ''}> ${p}</label>`).join('')}</div>
    <label>${M.t('Datos para pagar (Nequi, cuenta… opcional)', 'Payment details (optional)')}</label><input data-k="datosPago" value="${M.esc(R.datosPago)}" maxlength="300" placeholder="Nequi 300 000 0000 a nombre de…">
  </div>
  <div class="panel" style="margin-top:14px">
    <label class="check" style="border:0;padding:6px 0"><input type="checkbox" data-bool="directorio" ${R.directorio ? 'checked' : ''}> ${M.t('Mostrar mi negocio en el directorio de Menú Vibras', 'Show my business in the Menú Vibras directory')}</label>
    <label class="check" style="border:0;padding:6px 0"><input type="checkbox" data-bool="guardarPedidos" ${R.guardarPedidos !== false ? 'checked' : ''}> ${M.t('Guardar los pedidos en mi panel (para informes)', 'Save orders in my panel (for reports)')}</label>
  </div>`;
  v.oninput = v.onchange = (e) => {
    const t = e.target;
    if (t.dataset.k) R[t.dataset.k] = t.dataset.num !== undefined ? Number(String(t.value).replace(/\D/g, '')) || 0 : t.value;
    else if (t.dataset.dia !== undefined) R.horario.dias = [...v.querySelectorAll('[data-dia]:checked')].map((x) => +x.dataset.dia);
    else if (t.dataset.h) R.horario[t.dataset.h] = t.value;
    else if (t.dataset.serv) R.servicios[t.dataset.serv] = t.checked;
    else if (t.dataset.pago) R.pagos = [...v.querySelectorAll('[data-pago]:checked')].map((x) => x.dataset.pago);
    else if (t.dataset.bool) R[t.dataset.bool] = t.checked;
    else if (t.dataset.sube && e.type === 'change') return subirNegocio(t);
    else return;
    marcarSucio();
  };
  $('portadaBanco').onclick = () => abrirBanco((f) => { R.portada = f; $('nPortada').setAttribute('style', 'height:150px;' + fondo(f)); marcarSucio(); });
}
async function subirNegocio(input) {
  const f = input.files[0]; if (!f) return; const k = input.dataset.sube;
  M.toast(M.t('Subiendo foto…', 'Uploading photo…'));
  try { R[k] = await subirFoto(f, k === 'logo' ? 500 : 1400); $(k === 'logo' ? 'nLogo' : 'nPortada').setAttribute('style', 'height:150px;' + fondo(R[k])); marcarSucio(); M.toast(M.t('Foto lista. Toca Guardar cambios.', 'Photo ready. Tap Save changes.'), 'ok'); }
  catch (er) { M.toast(M.err(er), 'mal'); }
}

/* ================= COMPARTIR Y QR ================= */
function qrUrl(texto, tam = 8) { try { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createDataURL(tam, 2); } catch { return ''; } }
function verCompartir() {
  const u = urlCarta(); const qr = qrUrl(u);
  const msg = M.t(`Mira nuestra carta y haz tu pedido aquí: ${u}`, `See our menu and order here: ${u}`);
  $('v-compartir').innerHTML = `<h2 class="titulo-v">${M.t('Compartir y QR', 'Share & QR')}</h2>
  <div class="panel qr-caja">
    <img src="${qr}" alt="QR">
    <div><label>${M.t('Tu enlace', 'Your link')}</label><div class="enlace">${M.esc(u)}</div>
      <div class="fila" style="margin-top:12px;gap:8px">
        <button class="btn peq" id="copiar">${M.t('Copiar enlace', 'Copy link')}</button>
        <a class="btn wa peq" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${M.t('Compartir por WhatsApp', 'Share on WhatsApp')}</a>
        ${navigator.share ? `<button class="btn sec peq" id="compartirNat">${M.t('Más opciones', 'More options')}</button>` : ''}
        <a class="btn sec peq" download="qr-${A.slug}.png" href="${qrUrl(u, 16)}">${M.t('Descargar QR', 'Download QR')}</a>
        <button class="btn osc peq" id="imprimirQR">${M.t('Imprimir aviso para mesas', 'Print table poster')}</button>
      </div></div>
  </div>
  ${R.servicios.mesa ? `<div class="panel" style="margin-top:14px"><h3 style="font-size:20px">${M.t('QR por mesa', 'QR per table')}</h3><p class="mut">${M.t('Así el pedido llega con el número de mesa puesto.', 'Orders arrive with the table number filled in.')}</p>
    <div class="fila" style="margin-top:10px"><input id="nMesas" type="number" min="1" max="60" value="10" style="width:110px"><button class="btn sec peq" id="qrMesas">${M.t('Imprimir QR de mesas', 'Print table QRs')}</button></div></div>` : ''}
  <div class="panel" style="margin-top:14px"><h3 style="font-size:20px">${M.t('Ideas para vender más', 'Ideas to sell more')}</h3>
    <ul style="margin:10px 0 0 18px;color:var(--mut)">
      <li>${M.t('Pon el enlace en la biografía de tu Instagram.', 'Put the link in your Instagram bio.')}</li>
      <li>${M.t('Publícalo en tus estados de WhatsApp cada día con el plato del día.', 'Post it on your WhatsApp status daily with the dish of the day.')}</li>
      <li>${M.t('Pega el aviso con el QR en las mesas, la caja y la puerta.', 'Stick the QR poster on tables, the counter and the door.')}</li>
      <li>${M.t('Marca tus platos estrella como Recomendado.', 'Mark your star dishes as Featured.')}</li>
    </ul></div>`;
  $('copiar').onclick = async () => { try { await navigator.clipboard.writeText(u); M.toast(M.t('Enlace copiado', 'Link copied'), 'ok'); } catch { prompt('', u); } };
  if ($('compartirNat')) $('compartirNat').onclick = () => navigator.share({ title: R.nombre, text: msg, url: u }).catch(() => {});
  $('imprimirQR').onclick = () => { $('imprimir').innerHTML = aviso(u, ''); setTimeout(print, 300); };
  if ($('qrMesas')) $('qrMesas').onclick = () => { const n = Math.min(60, Math.max(1, +$('nMesas').value || 1)); $('imprimir').innerHTML = Array.from({ length: n }, (_, i) => aviso(`${u}?mesa=${i + 1}`, `${M.t('Mesa', 'Table')} ${i + 1}`)).join('<div style="page-break-after:always"></div>'); setTimeout(print, 400); };
}
function aviso(u, mesa) {
  return `<div class="aviso-qr"><h1>${M.esc(R.nombre)}</h1><p style="font-size:22px;margin-top:8px">${M.t('Escanea, mira la carta y pide desde tu celular', 'Scan, see the menu and order from your phone')}</p>
    <img src="${qrUrl(u, 12)}" alt="QR">${mesa ? `<h2 style="font-size:40px">${mesa}</h2>` : ''}<p style="font-size:16px">${M.esc(u.replace(/^https?:\/\//, ''))}</p><p style="margin-top:14px;color:#777">Menú Vibras · Vibras Positivas HM</p></div>`;
}

/* ================= INFORMES ================= */
let infDesde = M.sumarDias(M.ahoraCol().fecha, -6), infHasta = M.ahoraCol().fecha, infDatos = [];
async function verInformes() {
  $('v-informes').innerHTML = `<h2 class="titulo-v">${M.t('Informes', 'Reports')}</h2>
    <div class="fila" style="margin-bottom:14px"><input type="date" id="iDesde" value="${infDesde}" style="width:auto"><span class="mut">${M.t('a', 'to')}</span><input type="date" id="iHasta" value="${infHasta}" style="width:auto">
    <button class="btn peq" id="iVer">${M.t('Ver', 'View')}</button><button class="btn sec peq" id="iCsv">${M.t('Descargar Excel (CSV)', 'Download CSV')}</button></div>
    <div id="iRes"><p class="mut">${M.t('Cargando…', 'Loading…')}</p></div>`;
  $('iVer').onclick = async () => { infDesde = $('iDesde').value; infHasta = $('iHasta').value; await cargarInforme(); };
  $('iCsv').onclick = csv;
  await cargarInforme();
}
async function cargarInforme() {
  try { const d = await api(`admin/informe?desde=${infDesde}&hasta=${infHasta}`); infDesde = d.desde; infHasta = d.hasta; infDatos = d.pedidos.filter((p) => p.estado !== 'cancelado'); pintarInforme(); }
  catch (e) { $('iRes').innerHTML = `<p class="mut">${M.err(e)}</p>`; }
}
function pintarInforme() {
  const P = infDatos; const venta = P.reduce((s, p) => s + p.total, 0);
  const dias = []; for (let f = infDesde; f <= infHasta; f = M.sumarDias(f, 1)) dias.push(f);
  const porDia = dias.map((f) => [f, P.filter((p) => p.fecha === f).reduce((s, p) => s + p.total, 0)]);
  const max = Math.max(1, ...porDia.map((x) => x[1]));
  const prods = {}; P.forEach((p) => p.items.forEach((i) => { prods[i.nombre] = prods[i.nombre] || [0, 0]; prods[i.nombre][0] += i.cant; prods[i.nombre][1] += i.total; }));
  const top = Object.entries(prods).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10);
  const grupo = (k) => { const g = {}; P.forEach((p) => { g[p[k]] = (g[p[k]] || 0) + p.total; }); return Object.entries(g).sort((a, b) => b[1] - a[1]); };
  const tipoN = { domicilio: M.t('Domicilio', 'Delivery'), recoger: M.t('Para recoger', 'Pick-up'), mesa: M.t('Mesa', 'Table') };
  $('iRes').innerHTML = `<div class="kpis"><div class="kpi dest"><span>${M.t('Ventas', 'Sales')}</span><b>${M.plata(venta)}</b></div>
    <div class="kpi"><span>${M.t('Pedidos', 'Orders')}</span><b>${P.length}</b></div><div class="kpi"><span>${M.t('Valor promedio', 'Avg. order')}</span><b>${M.plata(P.length ? Math.round(venta / P.length) : 0)}</b></div></div>
    <div class="panel"><h3 style="font-size:20px">${M.t('Ventas por día', 'Sales by day')}</h3><div class="barras">${porDia.map(([f, v], i) => `<div title="${M.fechaLarga(f)}: ${M.plata(v)}"><small>${v ? M.plata(Math.round(v / 1000)) + 'k' : ''}</small><i style="height:${(v / max) * 100}%;animation-delay:${i * 30}ms"></i><small>${f.slice(8)}/${f.slice(5, 7)}</small></div>`).join('')}</div></div>
    <div class="grid2" style="margin-top:14px">
      <div class="panel"><h3 style="font-size:20px">${M.t('Platos más pedidos', 'Top dishes')}</h3><div class="top-lista">${top.map(([n, [c, t]]) => `<div><span>${c} × ${M.esc(n)}</span><b>${M.plata(t)}</b></div>`).join('') || `<p class="mut">${M.t('Sin datos', 'No data')}</p>`}</div></div>
      <div class="panel"><h3 style="font-size:20px">${M.t('Cómo piden y pagan', 'Order and payment types')}</h3><div class="top-lista">${grupo('tipo').map(([k, v]) => `<div><span>${tipoN[k] || k}</span><b>${M.plata(v)}</b></div>`).join('')}${grupo('pago').map(([k, v]) => `<div><span>${M.esc(k)}</span><b>${M.plata(v)}</b></div>`).join('')}</div></div>
    </div>`;
}
function csv() {
  const filas = [['Pedido', 'Fecha', 'Hora', 'Estado', 'Tipo', 'Cliente', 'Celular', 'Dirección', 'Productos', 'Subtotal', 'Domicilio', 'Total', 'Pago']];
  infDatos.forEach((p) => filas.push([p.num, p.fecha, p.hora, p.estado, p.tipo, p.nombre, p.celular, p.direccion, p.items.map((i) => `${i.cant} x ${i.nombre}`).join(' | '), p.subtotal, p.domicilio, p.total, p.pago]));
  const t = '﻿' + filas.map((f) => f.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  descargar(new Blob([t], { type: 'text/csv;charset=utf-8' }), `pedidos-${A.slug}-${infDesde}-a-${infHasta}.csv`);
}
function descargar(blob, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ================= MÁS ================= */
function verMas() {
  $('v-mas').innerHTML = `<h2 class="titulo-v">${M.t('Más opciones', 'More options')}</h2>
  <div class="panel"><h3 style="font-size:20px">${M.t('Respaldo', 'Backup')}</h3><p class="mut">${M.t('Descarga tu carta y tus pedidos de los últimos 12 meses. Guárdalo en tu correo o en Drive.', 'Download your menu and last 12 months of orders.')}</p>
    <div class="fila" style="margin-top:12px"><button class="btn peq" id="bResp">${M.t('Descargar respaldo', 'Download backup')}</button>
    <label class="btn sec peq" style="margin:0">${M.t('Restaurar carta desde respaldo', 'Restore menu from backup')}<input type="file" accept=".json,application/json" id="bRest" class="oculto"></label></div></div>
  <div class="panel" style="margin-top:14px"><h3 style="font-size:20px">${M.t('Cambiar clave', 'Change password')}</h3>
    <div class="grid2"><div><label>${M.t('Nueva clave', 'New password')}</label><input type="password" id="nClave" minlength="6" autocomplete="new-password"></div><div><label>${M.t('Repítela', 'Repeat')}</label><input type="password" id="nClave2" autocomplete="new-password"></div></div>
    <button class="btn sec peq" style="margin-top:12px" id="bClave">${M.t('Cambiar clave', 'Change password')}</button></div>
  <div class="panel" style="margin-top:14px"><h3 style="font-size:20px">${M.t('¿Necesitas ayuda o algo a la medida?', 'Need help or something custom?')}</h3>
    <p class="mut">${M.t('Vibras Positivas HM hace apps de turnos, inventario, cierre diario y más para tu negocio.', 'Vibras Positivas HM builds booking, inventory and daily-closing apps for your business.')}</p>
    <a class="btn wa peq" style="margin-top:12px" target="_blank" rel="noopener" href="https://wa.me/573117700431?text=${encodeURIComponent('Hola, tengo mi carta en Menú Vibras (' + urlCarta() + ') y necesito ayuda.')}">WhatsApp Vibras Positivas HM</a></div>
  <div class="fila" style="margin-top:18px"><button class="btn osc" id="bSalir">${M.t('Cerrar sesión', 'Sign out')}</button><button class="btn peligro" id="bEliminar">${M.t('Eliminar mi carta', 'Delete my menu')}</button><button class="chip" data-lang-btn></button></div>`;
  M.aplicar($('v-mas'));
  $('bResp').onclick = async () => { try { const d = await api('admin/respaldo'); descargar(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), `respaldo-menu-vibras-${A.slug}-${M.ahoraCol().fecha}.json`); } catch (e) { M.toast(M.err(e), 'mal'); } };
  $('bRest').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d.rest || !confirm(M.t('Esto reemplaza tu carta actual por la del respaldo. ¿Seguir?', 'This replaces your current menu with the backup. Continue?'))) return;
      await api('admin/restaurar', { method: 'POST', body: { rest: d.rest } }); R = (await api('admin/rest')).rest; pintarCabecera(); M.toast(M.t('Carta restaurada', 'Menu restored'), 'ok'); } catch (er) { M.toast(M.err(er), 'mal'); }
  };
  $('bClave').onclick = async () => {
    const n = $('nClave').value; if (n !== $('nClave2').value) return M.toast(M.t('Las claves no coinciden.', 'Passwords do not match.'), 'mal');
    try { await api('admin/clave', { method: 'POST', body: { nueva: n } }); A.clave = n; guardarSesion(); M.toast(M.t('Clave cambiada', 'Password changed'), 'ok'); $('nClave').value = $('nClave2').value = ''; } catch (e) { M.toast(M.err(e), 'mal'); }
  };
  $('bSalir').onclick = salir;
  $('bEliminar').onclick = async () => {
    const c = prompt(M.t(`Esto borra tu carta, fotos y pedidos para siempre. Escribe "${A.slug}" para confirmar:`, `This deletes your menu, photos and orders forever. Type "${A.slug}" to confirm:`));
    if (c !== A.slug) return;
    try { await api('admin/eliminar', { method: 'POST', body: { confirmar: A.slug } }); sucio = false; salir(); } catch (e) { M.toast(M.err(e), 'mal'); }
  };
}

/* ================= SÚPER ADMINISTRADOR ================= */
let superLista = [];
async function abrirSuper() {
  $('acceso').classList.add('oculto'); $('super').classList.remove('oculto');
  try { superLista = (await M.api('super/lista', { auth: A })).restaurantes; } catch (e) { M.toast(M.err(e), 'mal'); return salir(); }
  pintarSuper();
}
function pintarSuper() {
  const q = $('qSuper').value.toLowerCase();
  const l = superLista.filter((r) => !q || [r.slug, r.nombre, r.ciudad, r.whatsapp].join(' ').toLowerCase().includes(q)).sort((a, b) => (b.creado || '').localeCompare(a.creado || ''));
  $('listaSuper').innerHTML = `<p class="mut" style="margin-bottom:10px">${l.length} ${l.length === 1 ? M.t('negocio', 'business') : M.t('negocios', 'businesses')}</p>` + l.map((r) => `<div class="fila-super">
    <div class="tx"><b>${M.esc(r.nombre)}</b> <span class="mut">/r/${M.esc(r.slug)} · ${M.esc(r.ciudad || '')} · ${r.productos} ${M.t('platos', 'dishes')}</span><br><small class="mut">${M.t('Creada', 'Created')} ${(r.creado || '').slice(0, 10)} · WhatsApp ${M.esc(r.whatsapp)}</small></div>
    <a class="btn sec peq" href="/r/${M.esc(r.slug)}" target="_blank" rel="noopener">${M.t('Ver', 'View')}</a>
    <a class="btn wa peq" href="https://wa.me/57${M.esc(r.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>
    <button class="btn ${r.suspendido ? '' : 'peligro'} peq" data-sus="${M.esc(r.slug)}" data-v="${r.suspendido ? 0 : 1}">${r.suspendido ? M.t('Reactivar', 'Reactivate') : M.t('Suspender', 'Suspend')}</button></div>`).join('');
}
$('qSuper').oninput = pintarSuper;
$('salirSuper').onclick = salir;
$('listaSuper').onclick = async (e) => {
  const b = e.target.closest('[data-sus]'); if (!b) return;
  try { await M.api('super/suspender', { method: 'POST', auth: A, body: { slug: b.dataset.sus, suspendido: b.dataset.v === '1' } }); superLista.find((r) => r.slug === b.dataset.sus).suspendido = b.dataset.v === '1'; pintarSuper(); } catch (er) { M.toast(M.err(er), 'mal'); }
};

/* ================= INICIO ================= */
const aplicarBase = M.aplicar;
M.aplicar = (r) => { aplicarBase(r); if (!r && R && !$('panel').classList.contains('oculto')) { pintarCabecera(); if (vista === 'pedidos') pintarPedidos(); else ir(vista); } if (!r && !$('super').classList.contains('oculto')) pintarSuper(); };
M.aplicar();
(async () => {
  let s = null; try { s = JSON.parse(localStorage.getItem(SES) || 'null'); } catch {}
  if (location.hash === '#entrar') pestana('entrar');
  if (s && s.slug === 'superadmin') { A = s; return abrirSuper(); }
  if (s && s.slug && s.clave) return entrarCon(s);
  pestana(location.hash === '#entrar' ? 'entrar' : 'registro');
})();
