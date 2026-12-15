#!/usr/bin/env python3
"""Convierte infografías PNG (1920×1080) en JPG ligeros para img/alertas/.

Las alertas, efemérides y máximos se publican en la web solo para que Buffer
las recoja por URL. En PNG pesan ~850 KB cada una y se quedan para siempre en
el historial del repo; en JPG calidad 90 bajan a ~220 KB sin pérdida visible
(X recomprime igualmente).

Uso:
    python3 tools/optimizar-alertas.py RUTA.png [RUTA2.png ...]

Escribe img/alertas/<mismo nombre>.jpg y no borra el PNG de origen. Sube a la
web solo el .jpg. Necesita Pillow (ya está en el entorno del Explorador).
"""
import os
import sys

from PIL import Image

CALIDAD = 90
ANCHO_MAX = 1920
DESTINO = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'img', 'alertas')


def optimizar(ruta):
    im = Image.open(ruta)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        fondo = Image.new('RGB', im.size, (255, 255, 255))
        fondo.paste(im, mask=im.split()[-1])
        im = fondo
    else:
        im = im.convert('RGB')
    if im.width > ANCHO_MAX:
        im = im.resize((ANCHO_MAX, round(im.height * ANCHO_MAX / im.width)), Image.LANCZOS)
    base = os.path.splitext(os.path.basename(ruta))[0]
    salida = os.path.join(DESTINO, base + '.jpg')
    im.save(salida, 'JPEG', quality=CALIDAD, optimize=True, progressive=True)
    antes, despues = os.path.getsize(ruta), os.path.getsize(salida)
    print(f'{os.path.basename(salida)}: {antes // 1024} KB -> {despues // 1024} KB')
    return salida


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    os.makedirs(DESTINO, exist_ok=True)
    for r in sys.argv[1:]:
        optimizar(r)
