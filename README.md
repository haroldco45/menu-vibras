# Menú Vibras

Carta digital **gratis** para restaurantes de Colombia — una iniciativa de **Vibras Positivas HM**.
Sin mensualidad y sin comisiones: el cliente arma el pedido y le llega al negocio por WhatsApp.

- **Inicio y directorio:** `index.html` — explica el servicio, búsqueda en vivo de restaurantes por nombre, comida o ciudad.
- **Carta de cada negocio:** `/r/{direccion}` (función `netlify/functions/carta.mjs` + `carta.html`/`carta.js`). Fotos, categorías, recomendados, adiciones, búsqueda, carrito, domicilio / recoger / mesa, español e inglés, botón Actualizar. QR por mesa con `?mesa=5`.
- **Panel del negocio:** `admin.html` — registro gratis, pedidos del día con aviso sonoro, carta (agotados, orden, fotos propias o del banco), datos del negocio, horario, pagos, QR y aviso para imprimir, informes con descarga CSV, respaldo y cambio de clave.
- **Súper administrador (Vibras Positivas HM):** entrar en `admin.html` con la dirección `superadmin` y la clave maestra para ver todos los negocios y suspender los que abusen.
- **Datos:** Netlify Blobs (`netlify/functions/api.mjs`). Solo funciona en Netlify, no en GitHub Pages.
- **Ahorro de créditos de Netlify:** las cartas, el menú y las fotos quedan en el CDN de Netlify (`Netlify-CDN-Cache-Control`) y se borran del caché solo cuando el negocio guarda cambios. El panel revisa pedidos cada 60 s solo cuando está abierto y a la vista. Las fotos se achican en el celular antes de subirse.
- **Fotos reales:** robot de GitHub Actions (`fotos.json` → `tools/robot_fotos.py`) baja fotos de Wikimedia Commons, arma el banco de fotos de platos (`img/banco.json`), la vista previa `img/og.jpg` y los íconos. Para cambiar una foto: pon `"archivo": "Nombre exacto.jpg"` en `fotos.json`.

## Variables de entorno en Netlify
- `CLAVE_MAESTRA` — clave de Vibras Positivas HM (mínimo 6 caracteres). Sirve para el súper administrador y para rescatar la clave de un negocio.

## Prueba local
`npm install` y luego `node tools/servidor-prueba.mjs` → http://localhost:8787
