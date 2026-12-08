# Robot de fotos de Menú Vibras: baja fotos reales de Wikimedia Commons, las recorta,
# arma el banco de fotos de platos (img/banco.json), la vista previa (og.jpg) y los íconos.
import json, io, os, sys, urllib.request, urllib.parse
from PIL import Image, ImageDraw, ImageFont, ImageOps
UA = {'User-Agent': 'VibrasPositivasHM-MenuVibras/1.0 (haroldco45@users.noreply.github.com)'}
SITIO = os.environ.get('SITIO', 'menu-vibras.netlify.app')
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
def api(params):
    params.update(format='json', formatversion=2)
    return json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)))
def candidatos(q, n=15):
    d = api(dict(action='query', generator='search', gsrsearch=q + ' filetype:bitmap', gsrnamespace=6, gsrlimit=n,
                 prop='imageinfo', iiprop='url|size|mime|extmetadata', iiurlwidth=1800))
    return sorted(d.get('query', {}).get('pages', []), key=lambda p: p.get('index', 99))
def info_archivo(nombre):
    return api(dict(action='query', titles='File:' + nombre, prop='imageinfo', iiprop='url|size|mime|extmetadata', iiurlwidth=1800))['query']['pages']
fotos = json.load(open('fotos.json'))
try: creditos = json.load(open('img/creditos.json'))
except Exception: creditos = {}
usados = {c.get('archivo') for c in creditos.values()}
malos = set()  # fotos que se cambiaron: no se vuelven a usar
solo_faltantes = os.environ.get('TODAS') != '1'
os.makedirs('img', exist_ok=True)
for clave, c in fotos.items():
    if clave.startswith('_'): continue
    destino = f'img/{clave}.jpg'
    previo = creditos.get(clave, {})
    igual = previo.get('archivo') == 'File:' + c['archivo'] if c.get('archivo') else previo.get('buscar', c.get('buscar')) == c.get('buscar') and previo.get('saltar', 0) == int(c.get('saltar', 0))
    if solo_faltantes and os.path.exists(destino) and previo and igual: continue
    if previo.get('archivo'): usados.discard(previo['archivo']); malos.add(previo['archivo'])
    try:
        pages = info_archivo(c['archivo']) if c.get('archivo') else candidatos(c['buscar'])
    except Exception as e:
        print('fallo búsqueda', clave, e); continue
    salto = int(c.get('saltar', 0)); ok = False
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png') or ii.get('width', 0) < 700: continue
        if p['title'] in usados or p['title'] in malos: continue
        if salto: salto -= 1; continue
        try: im = Image.open(io.BytesIO(get(ii.get('thumburl') or ii['url']))).convert('RGB')
        except Exception as e: print('fallo', p['title'], e); continue
        im = ImageOps.fit(im, (c['ancho'], c['alto']), Image.LANCZOS, centering=(0.5, 0.5))
        im.save(destino, quality=80, optimize=True, progressive=True)
        meta = ii.get('extmetadata', {})
        creditos[clave] = {'archivo': p['title'], 'pagina': ii.get('descriptionurl'),
                           'autor': (meta.get('Artist', {}).get('value') or '')[:200], 'licencia': meta.get('LicenseShortName', {}).get('value'),
                           'buscar': c.get('buscar'), 'saltar': int(c.get('saltar', 0))}
        usados.add(p['title']); ok = True
        print(clave, '<-', p['title']); break
    if not ok: print('SIN FOTO para', clave, file=sys.stderr)
json.dump(creditos, open('img/creditos.json', 'w'), ensure_ascii=False, indent=1)
# Banco de fotos de platos para los restaurantes
banco = [{'archivo': f"img/{b['clave']}.jpg", 'nombre': b['nombre'], 'nombreEn': b['nombreEn']} for b in fotos['_banco'] if os.path.exists(f"img/{b['clave']}.jpg")]
json.dump(banco, open('img/banco.json', 'w'), ensure_ascii=False, indent=1)

def fuente(url, tam):
    try: return ImageFont.truetype(io.BytesIO(get(url)), tam)
    except Exception: return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', tam)
BRI = 'https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz,wdth,wght%5D.ttf'
ROJO, NAR, AMA, OSC = (232, 67, 46), (255, 138, 31), (255, 197, 49), (29, 20, 16)
# Vista previa del enlace (1200x630) con foto real
base = Image.open('img/hero1.jpg' if os.path.exists('img/hero1.jpg') else 'img/hero2.jpg').convert('RGB')
og = ImageOps.fit(base, (1200, 630), Image.LANCZOS)
sombra = Image.new('L', (1200, 630)); ds = ImageDraw.Draw(sombra)
for x in range(1200): ds.line([(x, 0), (x, 630)], fill=int(250 * max(0, 1 - x / 1100) ** 0.5))
og = Image.composite(Image.new('RGB', (1200, 630), OSC), og, sombra)
d = ImageDraw.Draw(og)
for i, col in enumerate([ROJO, NAR, AMA, NAR, ROJO]): d.rectangle((i * 240, 0, i * 240 + 240, 12), fill=col)
f1, f2, f3 = fuente(BRI, 112), fuente(BRI, 46), fuente(BRI, 30)
d.text((60, 90), 'Menú', font=f1, fill=(255, 255, 255))
d.text((60 + d.textlength('Menú', font=f1) + 10, 90), 'Vibras', font=f1, fill=NAR)
d.text((62, 240), 'Tu carta digital GRATIS', font=f2, fill=(255, 255, 255))
d.text((62, 300), 'Sin mensualidad · Sin comisiones', font=f2, fill=AMA)
d.text((62, 360), 'Pedidos directo a tu WhatsApp', font=f2, fill=(240, 220, 200))
d.rounded_rectangle((60, 470, 60 + d.textlength(SITIO, font=f3) + 48, 530), 30, fill=ROJO)
d.text((84, 478), SITIO, font=f3, fill=(255, 255, 255))
d.text((62, 560), 'Una iniciativa de Vibras Positivas HM', font=f3, fill=(200, 180, 165))
og.save('img/og.jpg', quality=86, optimize=True)
# Íconos: foto real de un plato con borde de colores
fuente_ic = 'img/banco-bandeja-paisa.jpg' if os.path.exists('img/banco-bandeja-paisa.jpg') else 'img/hero1.jpg'
for n in (192, 512):
    ic = ImageOps.fit(Image.open(fuente_ic).convert('RGB'), (n, n), Image.LANCZOS)
    dd = ImageDraw.Draw(ic); w = max(6, n // 20)
    dd.rectangle((0, 0, n - 1, n - 1), outline=NAR, width=w)
    dd.rectangle((0, n - w * 3, n, n), fill=ROJO)
    ic.save(f'img/icono-{n}.png', optimize=True)
print('listo')
