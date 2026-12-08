// Utilidades compartidas — Menú Vibras (Vibras Positivas HM)
const M = {
  lang: (() => { let g = null; try { g = localStorage.getItem('mv_lang'); } catch {} return g || ((navigator.language || 'es').slice(0, 2) === 'en' ? 'en' : 'es'); })(),
  // Texto en el idioma actual: M.t('Hola', 'Hello')
  t(es, en) { return M.lang === 'en' && en ? en : es; },
  setLang(l) { M.lang = l; try { localStorage.setItem('mv_lang', l); } catch {} M.aplicar(); },
  // Cambia los textos fijos marcados con data-es / data-en (y placeholders con data-ph-es / data-ph-en)
  aplicar(raiz = document) {
    document.documentElement.lang = M.lang;
    raiz.querySelectorAll('[data-es]').forEach((el) => { el.innerHTML = M.lang === 'en' && el.dataset.en ? el.dataset.en : el.dataset.es; });
    raiz.querySelectorAll('[data-ph-es]').forEach((el) => { el.placeholder = M.lang === 'en' && el.dataset.phEn ? el.dataset.phEn : el.dataset.phEs; });
    raiz.querySelectorAll('[data-lang-btn]').forEach((b) => { b.textContent = M.lang === 'en' ? 'Español' : 'English'; });
  },
  async api(ruta, { method = 'GET', body, auth } = {}) {
    const h = { 'content-type': 'application/json' };
    if (auth) { h['x-slug'] = auth.slug; h['x-clave'] = auth.clave; }
    let r;
    try { r = await fetch('/api/' + ruta, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch { throw Object.assign(new Error('red'), { status: 0 }); }
    const d = await r.json().catch(() => ({ error: 'red' }));
    if (!r.ok) { const e = new Error(d.error || 'error'); e.status = r.status; e.datos = d; throw e; }
    return d;
  },
  ERRORES: {
    red: ['Sin conexión. Intenta de nuevo.', 'No connection. Try again.'],
    nombre_invalido: ['Escribe tu nombre.', 'Please type your name.'],
    celular_invalido: ['El celular debe tener 10 dígitos.', 'Mobile number must have 10 digits.'],
    direccion_invalida: ['Escribe la dirección de entrega.', 'Please type the delivery address.'],
    mesa_invalida: ['Escribe el número de la mesa.', 'Please type your table number.'],
    pedido_vacio: ['Tu pedido está vacío.', 'Your order is empty.'],
    pedido_minimo: ['No alcanza el pedido mínimo para domicilio.', 'Delivery minimum not reached.'],
    producto_agotado: ['Un producto se acaba de agotar. Revisa tu pedido.', 'An item just sold out. Check your order.'],
    producto_no_existe: ['Un producto ya no está en la carta. Revisa tu pedido.', 'An item is no longer on the menu.'],
    cerrado: ['El restaurante está cerrado en este momento.', 'The restaurant is closed right now.'],
    tipo_invalido: ['Elige cómo quieres recibir tu pedido.', 'Choose how you want your order.'],
    slug_invalido: ['La dirección solo puede tener letras minúsculas, números y guiones (3 a 40).', 'Only lowercase letters, numbers and dashes (3–40).'],
    slug_ocupado: ['Esa dirección ya la tiene otro negocio. Prueba otra.', 'That address is taken. Try another.'],
    clave_corta: ['La clave debe tener al menos 6 caracteres.', 'Password must have at least 6 characters.'],
    clave_incorrecta: ['Clave incorrecta.', 'Wrong password.'],
    no_existe: ['No encontramos ese negocio.', 'Business not found.'],
    bloqueado: ['Demasiados intentos. Espera 15 minutos.', 'Too many attempts. Wait 15 minutes.'],
    muchos_registros: ['Ya se crearon varias cartas desde esta conexión hoy. Intenta mañana.', 'Too many sign-ups today. Try tomorrow.'],
    no_autorizado: ['Tu sesión venció. Vuelve a entrar.', 'Session expired. Sign in again.'],
    foto_muy_grande: ['La foto es muy pesada.', 'Photo is too large.'],
    muchas_fotos: ['Llegaste al límite de fotos.', 'Photo limit reached.'],
  },
  err(e) { const v = M.ERRORES[e.message]; return v ? M.t(v[0], v[1]) : M.t('Algo salió mal: ', 'Something went wrong: ') + e.message; },
  plata: (n) => '$' + Number(n || 0).toLocaleString('es-CO'),
  esc: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  // Hora real de Colombia (UTC-5)
  ahoraCol() { const d = new Date(Date.now() - 5 * 3600e3); return { fecha: d.toISOString().slice(0, 10), hora: d.toISOString().slice(11, 16), dia: d.getUTCDay() }; },
  sumarDias(f, n) { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
  DIAS: [['Dom', 'Sun'], ['Lun', 'Mon'], ['Mar', 'Tue'], ['Mié', 'Wed'], ['Jue', 'Thu'], ['Vie', 'Fri'], ['Sáb', 'Sat']],
  MESES: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  fechaLarga(f) { const d = new Date(f + 'T12:00:00Z'); return `${M.t(...M.DIAS[d.getUTCDay()])} ${d.getUTCDate()} ${M.MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`; },
  hora12(h) { if (!h) return ''; const [a, m] = h.split(':').map(Number); return `${((a + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; },
  foto(f) { return f || ''; },
  toast(msg, tipo = '') {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'toast on ' + tipo; clearTimeout(t._h); t._h = setTimeout(() => (t.className = 'toast'), 3400);
  },
  // ¿Está abierto ahora? (misma lógica que el servidor)
  abierto(r) {
    if (r.estadoManual === 'abierto') return true;
    if (r.estadoManual === 'cerrado') return false;
    const h = r.horario || {}; const a = M.ahoraCol();
    const mm = (x) => { const [p, q] = String(x || '0:0').split(':').map(Number); return p * 60 + (q || 0); };
    const m = mm(a.hora), ab = mm(h.abre), ci = mm(h.cierra), dias = h.dias || [];
    if (ci > ab) return dias.includes(a.dia) && m >= ab && m < ci;
    return (dias.includes(a.dia) && m >= ab) || (dias.includes((a.dia + 6) % 7) && m < ci);
  },
  hoja(id, abrir) { const v = document.getElementById(id); v.classList.toggle('on', abrir); document.body.style.overflow = abrir ? 'hidden' : ''; },
  // Animación al bajar
  revelar() {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: 0.12 }) : null;
    document.querySelectorAll('.rev:not(.vis)').forEach((el) => (io ? io.observe(el) : el.classList.add('vis')));
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang-btn]'); if (b) M.setLang(M.lang === 'en' ? 'es' : 'en');
  const c = e.target.closest('[data-cerrar]'); if (c) M.hoja(c.dataset.cerrar, false);
  const v = e.target.classList && e.target.classList.contains('velo') ? e.target : null; if (v) M.hoja(v.id, false);
});
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
