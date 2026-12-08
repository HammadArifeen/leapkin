"""The fifteen Leapkin desks (160x208 floors), with printed and doodled detail.

Detail stays low-contrast so hazards, gems and players always read on top.
Every desk is seeded, so rebuilding gives the same art.
"""

import math
import random

from PIL import Image

from gen_art import C, FONT

AW, AH = 160, 208

THEMES = {
    'mat': dict(name='CUTTING MAT', board='#f3e6cf', dot='#e4d1ae'),
    'notebook': dict(name='NOTEBOOK', board='#dfe8f3', dot='#c8d6e8'),
    'cork': dict(name='CORK BOARD', board='#f4e2d4', dot='#e6cbb6'),
    'graph': dict(name='GRAPH PAPER', board='#e3f1e6', dot='#cbe2d0'),
    'kraft': dict(name='KRAFT BOX', board='#ece2f2', dot='#d9cbe4'),
    'desk': dict(name='WOOD DESK', board='#f6ead2', dot='#e8d6b2'),
    'chalk': dict(name='CHALKBOARD', board='#e9e2d6', dot='#d8cdbc'),
    'blueprint': dict(name='BLUEPRINT', board='#e1e8f2', dot='#cad6e6'),
    'sketch': dict(name='SKETCHBOOK', board='#f3e7ee', dot='#e4d2de'),
    'picnic': dict(name='PICNIC CLOTH', board='#e4eef8', dot='#cddff2'),
    'treasure': dict(name='TREASURE MAP', board='#f5ead2', dot='#e7d5ae'),
    'music': dict(name='SHEET MUSIC', board='#f1ece2', dot='#e2d9c8'),
    'boardgame': dict(name='BOARD GAME', board='#e6f0e2', dot='#d0e0ca'),
    'comic': dict(name='COMIC PAGE', board='#f6e6d6', dot='#e8d2bc'),
    'jigsaw': dict(name='JIGSAW', board='#f3ead8', dot='#e4d6ba'),
    'calendar': dict(name='DESK CALENDAR', board='#f6e6e0', dot='#e8cfc6'),
    'postcard': dict(name='POSTCARD', board='#e2ecf5', dot='#cbdbea'),
}
MAP_ORDER = ['mat', 'notebook', 'cork', 'graph', 'kraft', 'desk', 'chalk', 'blueprint', 'sketch',
             'picnic', 'treasure', 'music', 'boardgame', 'comic', 'jigsaw', 'calendar', 'postcard']


# ------------------------------------------------------------------ helpers

def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def fill(col):
    return Image.new('RGBA', (AW, AH), hexc(col) if isinstance(col, str) else col)


def blend(img, x, y, col):
    """Paint `col` (with its alpha) over the pixel at x, y."""
    x, y = int(x), int(y)
    if not (0 <= x < img.width and 0 <= y < img.height):
        return
    r, g, b, a = col
    if a >= 255:
        img.putpixel((x, y), col)
        return
    br, bg, bb, ba = img.getpixel((x, y))
    k = a / 255.0
    img.putpixel((x, y), (round(br + (r - br) * k), round(bg + (g - bg) * k), round(bb + (b - bb) * k), max(ba, a)))


def box(img, x, y, w, h, col):
    for yy in range(int(y), int(y + h)):
        for xx in range(int(x), int(x + w)):
            blend(img, xx, yy, col)


def line(img, x0, y0, x1, y1, col, dash=None, skip=None):
    """1 px line; dash=(on, off) for dashes; skip(rnd) drops pixels for a dry pen."""
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    i = 0
    while True:
        if (dash is None or i % (dash[0] + dash[1]) < dash[0]) and (skip is None or not skip()):
            blend(img, x0, y0, col)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy
        i += 1


def poly(img, pts, col, closed=True, dash=None, skip=None):
    n = len(pts)
    for i in range(n if closed else n - 1):
        a, b = pts[i], pts[(i + 1) % n]
        line(img, a[0], a[1], b[0], b[1], col, dash, skip)


def ring(img, cx, cy, r, col, a0=0.0, a1=math.tau, dash=None, step=None):
    n = max(12, int(r * 7))
    seen = set()
    k = 0
    for i in range(n + 1):
        t = a0 + (a1 - a0) * i / n
        p = (round(cx + math.cos(t) * r), round(cy + math.sin(t) * r))
        if p in seen:
            continue
        seen.add(p)
        if dash is None or k % (dash[0] + dash[1]) < dash[0]:
            blend(img, p[0], p[1], col)
        k += 1


def disc(img, cx, cy, rx, ry, col, rnd=None, wobble=0.0):
    for y in range(int(cy - ry) - 2, int(cy + ry) + 3):
        for x in range(int(cx - rx) - 2, int(cx + rx) + 3):
            nx = (x + 0.5 - cx) / rx
            ny = (y + 0.5 - cy) / ry
            d = nx * nx + ny * ny
            if rnd is not None and wobble:
                ang = math.atan2(ny, nx)
                d *= 1.0 + wobble * math.sin(ang * 3 + rnd.random() * 0.4) * 0.5
            if d <= 1.0:
                blend(img, x, y, col)


def wash(img, cx, cy, rx, ry, col, edge, rnd):
    """Watercolour blob: soft fill with a darker drying edge."""
    a = rnd.random() * math.tau
    for y in range(int(cy - ry) - 3, int(cy + ry) + 4):
        for x in range(int(cx - rx) - 3, int(cx + rx) + 4):
            nx = (x + 0.5 - cx) / rx
            ny = (y + 0.5 - cy) / ry
            ang = math.atan2(ny, nx)
            lim = 1.0 + 0.16 * math.sin(ang * 3 + a) + 0.08 * math.sin(ang * 7 + a * 2)
            d = math.sqrt(nx * nx + ny * ny)
            if d <= lim:
                blend(img, x, y, edge if d > lim - 0.12 else col)


def text(img, s, x, y, col, k=1, spacing=1, skip=None):
    ox = 0
    for ch in s.upper():
        g = FONT.get(ch, FONT[' '])
        for gy, row in enumerate(g):
            for gx, cc in enumerate(row):
                if cc == '#' and (skip is None or not skip()):
                    for yy in range(k):
                        for xx in range(k):
                            blend(img, x + ox + gx * k + xx, y + gy * k + yy, col)
        ox += (5 + spacing) * k


DIG = {
    '0': ["###", "# #", "# #", "# #", "###"], '1': [" # ", "## ", " # ", " # ", "###"],
    '2': ["###", "  #", "###", "#  ", "###"], '3': ["###", "  #", " ##", "  #", "###"],
    '4': ["# #", "# #", "###", "  #", "  #"], '5': ["###", "#  ", "###", "  #", "###"],
    '6': ["###", "#  ", "###", "# #", "###"], '7': ["###", "  #", " # ", " # ", " # "],
    '8': ["###", "# #", "###", "# #", "###"], '9': ["###", "# #", "###", "  #", "###"],
    '+': ["   ", " # ", "###", " # ", "   "], '=': ["   ", "###", "   ", "###", "   "],
    "'": [" # ", " # ", "   ", "   ", "   "], 'x': ["   ", "# #", " # ", "# #", "   "],
}


def digits(img, s, x, y, col):
    for i, ch in enumerate(s):
        g = DIG.get(ch)
        if not g:
            continue
        for gy, row in enumerate(g):
            for gx, cc in enumerate(row):
                if cc == '#':
                    blend(img, x + i * 4 + gx, y + gy, col)


def noise(img, rnd, n, cols):
    for _ in range(n):
        blend(img, rnd.randrange(AW), rnd.randrange(AH), rnd.choice(cols))


def shadowed_paper(img, x, y, w, h, col, shadow=(45, 22, 5, 60)):
    box(img, x + 1, y + 1, w, h, shadow)
    box(img, x, y, w, h, col)


# ------------------------------------------------------------------ desks

def arena_mat():
    img = fill(C['mat'])
    for y in range(AH):
        for x in range(AW):
            col = None
            if (x - y) % 40 == 0:
                col = C['mat_diag']
            if x % 10 == 0 or y % 10 == 0:
                col = C['mat_line']
            if x % 50 == 0 or y % 50 == 0:
                col = C['mat_major']
            if col:
                img.putpixel((x, y), col)
    tick = C['mat_tick']
    for x in range(0, AW, 5):
        for t in range(4 if x % 10 == 0 else 2):
            img.putpixel((x, t), tick); img.putpixel((x, AH - 1 - t), tick)
    for y in range(0, AH, 5):
        for t in range(4 if y % 10 == 0 else 2):
            img.putpixel((t, y), tick); img.putpixel((AW - 1 - t, y), tick)
    soft = hexc('#8fd1c4', 150)
    for i in range(1, AW // 10):
        digits(img, str(i), i * 10 - (2 if i < 10 else 4), 6, soft)
    for i in range(1, AH // 10):
        digits(img, str(i), 6, i * 10 - 2, soft)
    # angle guides from the bottom-left corner
    guide = hexc('#8fd1c4', 85)
    for deg in (30, 45, 60):
        a = math.radians(deg)
        line(img, 0, AH - 1, math.cos(a) * 260, AH - 1 - math.sin(a) * 260, guide, dash=(3, 2))
    for deg in (30, 45, 60):
        a = math.radians(deg)
        digits(img, str(deg), 18 + math.cos(a) * 30, AH - 8 - math.sin(a) * 30, soft)
    # circle templates
    for r in (8, 15, 22, 30):
        ring(img, 118, 52, r, guide, dash=(2, 2))
    line(img, 84, 52, 152, 52, guide)
    line(img, 118, 18, 118, 86, guide)
    # old knife cuts
    rnd = random.Random(3)
    for _ in range(9):
        x, y = rnd.randrange(14, AW - 30), rnd.randrange(14, AH - 30)
        ln = rnd.randrange(10, 26)
        a = rnd.uniform(-0.5, 0.5) + (math.pi / 2 if rnd.random() < 0.4 else 0)
        line(img, x, y, x + math.cos(a) * ln, y + math.sin(a) * ln, hexc('#c8efe6', 55))
    text(img, 'A3  SELF HEALING', 20, AH - 14, hexc('#8fd1c4', 110))
    return img


def arena_notebook():
    img = fill('#fbf7ec')
    rnd = random.Random(21)
    noise(img, rnd, 500, [hexc('#f1ebdd'), hexc('#fffdf6')])
    for y in range(12, AH, 9):
        for x in range(AW):
            img.putpixel((x, y), hexc('#bcd3ef'))
    for y in range(AH):
        img.putpixel((22, y), hexc('#f2a0a0'))
        img.putpixel((23, y), hexc('#f6c0c0'))
    for hy in (40, 104, 168):
        disc(img, 9, hy, 3.5, 3.5, hexc('#e4ddd0'))
        ring(img, 9, hy, 3.6, hexc('#cfc6b6'))
    # highlighter swipe over one line
    box(img, 30, 62, 96, 7, hexc('#fff176', 110))
    # handwriting squiggles on a few lines
    pen = hexc('#5b7fc4', 70)
    for ly, x0, x1 in ((19, 28, 118), (28, 28, 96), (73, 28, 140), (82, 28, 70), (181, 28, 100)):
        x = x0
        while x < x1:
            w = rnd.randrange(6, 16)
            for xx in range(x, min(x + w, x1)):
                yy = ly + round(math.sin(xx * 1.3) * 1.5) - 2
                blend(img, xx, yy, pen)
            x += w + rnd.randrange(3, 6)
    ink = hexc('#4f6fb8', 150)
    # doodles: star, heart, spiral, smiley, arrow
    star = [(130 + math.cos(-math.pi / 2 + i * math.pi * 4 / 5) * 10, 36 + math.sin(-math.pi / 2 + i * math.pi * 4 / 5) * 10) for i in range(5)]
    poly(img, star, ink)
    heart = []
    for i in range(40):
        t = i / 40 * math.tau
        heart.append((126 + 0.6 * 16 * math.sin(t) ** 3, 128 - 0.6 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    poly(img, heart, hexc('#e0569a', 150))
    pts = []
    for i in range(120):
        t = i / 120 * 3.2 * math.tau
        r = 1 + t * 1.3
        pts.append((46 + math.cos(t) * r, 150 + math.sin(t) * r))
    poly(img, pts, ink, closed=False)
    ring(img, 120, 92, 7, ink)
    blend(img, 118, 90, ink); blend(img, 122, 90, ink)
    ring(img, 120, 92, 4, ink, 0.4, math.pi - 0.4)
    poly(img, [(40, 104), (70, 98), (64, 94)], ink, closed=False)
    line(img, 70, 98, 64, 102, ink)
    text(img, 'HOP!', 76, 95, ink)
    # coffee ring
    ring(img, 104, 178, 13, hexc('#9b6a3a', 70), 0.3, 5.6)
    ring(img, 104, 178, 12, hexc('#9b6a3a', 40), 0.6, 5.2)
    # dog-ear corner
    for i in range(14):
        for j in range(14 - i):
            blend(img, AW - 1 - j, AH - 1 - i, hexc('#efe6d2'))
    line(img, AW - 15, AH - 1, AW - 1, AH - 15, hexc('#cfc2a8'))
    for i in range(1, 13):
        blend(img, AW - 1 - (13 - i), AH - 1 - i + 1, hexc('#ffffff', 90))
    return img


def arena_cork():
    rnd = random.Random(7)
    img = fill('#c99a5b')
    noise(img, rnd, 3400, [hexc('#b7864a'), hexc('#dcb27a'), hexc('#a87a40'), hexc('#d4a868')])
    for _ in range(46):  # old pin holes
        x, y = rnd.randrange(6, AW - 6), rnd.randrange(6, AH - 6)
        blend(img, x, y, hexc('#6a4420', 200))
        blend(img, x + 1, y, hexc('#e4c08c', 160))
    # polaroid
    shadowed_paper(img, 20, 26, 38, 44, hexc('#f6f1e6'))
    box(img, 23, 29, 32, 30, hexc('#9fd4ea'))
    box(img, 23, 49, 32, 10, hexc('#8ccf8a'))
    disc(img, 46, 36, 4, 4, hexc('#ffe27a'))
    disc(img, 32, 49, 9, 4, hexc('#6fbf6e'))
    text(img, 'ME!', 27, 61, hexc('#5b6b8a', 160))
    # sticky note
    shadowed_paper(img, 104, 36, 32, 32, hexc('#fff07a', 235))
    box(img, 104, 64, 32, 4, hexc('#f2d24a', 235))
    for ly in (44, 50, 56):
        line(img, 108, ly, 130, ly, hexc('#c9a93a', 150), skip=lambda: rnd.random() < 0.3)
    # index card
    shadowed_paper(img, 92, 140, 54, 36, hexc('#fbf5e8', 240))
    line(img, 92, 146, 145, 146, hexc('#f2a0a0'))
    for ly in (152, 158, 164, 170):
        line(img, 92, ly, 145, ly, hexc('#c7d8ef'))
    text(img, 'TO DO', 96, 148, hexc('#5b6b8a', 150))
    # torn scrap
    shadowed_paper(img, 24, 150, 40, 24, hexc('#ffd1e6', 225))
    for x in range(24, 64):
        if rnd.random() < 0.5:
            blend(img, x, 173, hexc('#c99a5b'))
    # pins (flat dots, not pushpin-shaped) and the red string
    pins = [(39, 27), (120, 37), (119, 141), (44, 151)]
    for (x, y) in pins:
        box(img, x - 1, y - 1, 3, 3, hexc('#e8443c'))
        blend(img, x - 1, y - 1, hexc('#ffb0a8'))
    for a, b in ((0, 1), (1, 2), (0, 3)):
        line(img, pins[a][0], pins[a][1] + 1, pins[b][0], pins[b][1] + 1, hexc('#c8302b', 125))
    # frame
    for i in range(3):
        for x in range(AW):
            img.putpixel((x, i), hexc('#8a5a2b') if i < 2 else hexc('#a8743c'))
            img.putpixel((x, AH - 1 - i), hexc('#6f4520') if i < 2 else hexc('#8a5a2b'))
        for y in range(AH):
            img.putpixel((i, y), hexc('#8a5a2b') if i < 2 else hexc('#a8743c'))
            img.putpixel((AW - 1 - i, y), hexc('#6f4520') if i < 2 else hexc('#8a5a2b'))
    return img


def arena_graph():
    img = fill('#f8fbff')
    for y in range(AH):
        for x in range(AW):
            if x % 5 == 0 or y % 5 == 0:
                img.putpixel((x, y), hexc('#dbe7f5'))
            if x % 25 == 0 or y % 25 == 0:
                img.putpixel((x, y), hexc('#aac4e8'))
    rnd = random.Random(13)
    pencil = hexc('#6b7385', 140)
    # axes with arrows
    line(img, 25, 185, 150, 185, pencil)
    line(img, 25, 185, 25, 95, pencil)
    poly(img, [(146, 182), (150, 185), (146, 188)], pencil, closed=False)
    poly(img, [(22, 99), (25, 95), (28, 99)], pencil, closed=False)
    for i in range(1, 6):
        line(img, 25 + i * 25, 184, 25 + i * 25, 186, pencil)
        digits(img, str(i), 24 + i * 25, 188, hexc('#6b7385', 120))
    # a red line chart with dots
    pts = [(25, 180), (45, 166), (65, 172), (85, 148), (105, 152), (125, 124), (145, 110)]
    red = hexc('#e8443c', 115)
    poly(img, pts, red, closed=False)
    for (x, y) in pts:
        box(img, x - 1, y - 1, 3, 3, red)
    # a dotted blue parabola
    blue = hexc('#3f86e0', 140)
    prev = None
    for i in range(0, 61):
        x = 30 + i * 2
        y = 30 + ((x - 90) / 30.0) ** 2 * 14
        if prev and i % 2 == 0:
            line(img, prev[0], prev[1], x, y, blue)
        prev = (x, y)
    text(img, 'Y=X', 104, 30, blue)
    digits(img, '2', 122, 28, blue)
    # compass arc and pivot
    ring(img, 48, 60, 20, pencil, 0.2, 4.6)
    box(img, 47, 59, 3, 3, pencil)
    line(img, 48, 60, 64, 48, hexc('#6b7385', 90), dash=(2, 2))
    # eraser smudges
    for _ in range(5):
        disc(img, rnd.randrange(20, 140), rnd.randrange(70, 180), rnd.randrange(6, 12), rnd.randrange(3, 6), hexc('#dfe3ea', 70))
    return img


def arena_kraft():
    rnd = random.Random(11)
    img = fill('#c9a374')
    for _ in range(160):
        x, y = rnd.randrange(AW), rnd.randrange(AH)
        for i in range(rnd.randrange(3, 9)):
            blend(img, x + i, y, hexc('#b99263'))
    noise(img, rnd, 1000, [hexc('#d6b285'), hexc('#bd955f')])
    # flap crease and packing tape over it
    cx = AW // 2
    box(img, cx - 11, 0, 22, AH, hexc('#e8cf9e', 120))
    line(img, cx - 11, 0, cx - 11, AH, hexc('#b48d5e', 160))
    line(img, cx + 10, 0, cx + 10, AH, hexc('#b48d5e', 160))
    line(img, cx - 6, 0, cx - 6, AH, hexc('#ffffff', 70))
    for y in range(AH):
        blend(img, cx, y, hexc('#a8814f', 140))
    # FRAGILE stamp, distressed
    red = hexc('#c8302b', 150)
    dry = lambda: rnd.random() < 0.22  # noqa: E731
    poly(img, [(12, 30), (66, 30), (66, 46), (12, 46)], red, skip=dry)
    poly(img, [(14, 32), (64, 32), (64, 44), (14, 44)], red, skip=dry)
    text(img, 'FRAGILE', 18, 35, red, skip=dry)
    # this side up arrows
    for ax in (108, 128):
        poly(img, [(ax, 24), (ax + 6, 30), (ax + 2, 30), (ax + 2, 38), (ax - 2, 38), (ax - 2, 30), (ax - 6, 30)], hexc('#2a1d0e', 150))
    text(img, 'THIS', 106, 42, hexc('#2a1d0e', 120))
    text(img, 'WAY UP', 100, 51, hexc('#2a1d0e', 120))
    # shipping label with a barcode
    shadowed_paper(img, 96, 138, 52, 46, hexc('#f7f3ea', 240))
    for i, ly in enumerate((143, 149, 155)):
        box(img, 100, ly, 30 - i * 6, 2, hexc('#9aa0aa', 200))
    bx = 100
    while bx < 144:
        w = rnd.choice((1, 1, 2, 3))
        box(img, bx, 162, w, 16, hexc('#2a1d0e', 210))
        bx += w + rnd.choice((1, 1, 2))
    # recycle mark (three arrows round a triangle)
    tri = [(36, 150), (50, 174), (22, 174)]
    poly(img, tri, hexc('#3c6e3a', 140), dash=(5, 2))
    # handling marks: a glass (fragile) and an umbrella (keep dry), boxed
    mk = hexc('#2a1d0e', 105)
    gx, gy = 22, 74
    poly(img, [(gx, gy), (gx + 22, gy), (gx + 22, gy + 28), (gx, gy + 28)], hexc('#2a1d0e', 70))
    poly(img, [(gx + 6, gy + 5), (gx + 16, gy + 5), (gx + 14, gy + 13), (gx + 8, gy + 13)], mk)
    line(img, gx + 11, gy + 13, gx + 11, gy + 21, mk)
    line(img, gx + 7, gy + 22, gx + 15, gy + 22, mk)
    line(img, gx + 14, gy + 7, gx + 13, gy + 10, hexc('#2a1d0e', 60))
    ux, uy = 112, 78
    poly(img, [(ux, uy), (ux + 26, uy), (ux + 26, uy + 28), (ux, uy + 28)], hexc('#2a1d0e', 70))
    ring(img, ux + 13, uy + 14, 9, mk, math.pi, math.tau)
    line(img, ux + 4, uy + 14, ux + 22, uy + 14, mk)
    line(img, ux + 13, uy + 14, ux + 13, uy + 23, mk)
    ring(img, ux + 11, uy + 23, 2, mk, 0, math.pi)
    for (dx, dy) in ((5, 4), (12, 2), (20, 5)):
        line(img, ux + dx, uy + dy, ux + dx - 1, uy + dy + 2, hexc('#2a1d0e', 70))
    text(img, 'KEEP DRY', 104, 110, hexc('#2a1d0e', 80))
    # the corrugated edge showing along the bottom, and a second strip of tape
    for x in range(2, AW - 2):
        blend(img, x, AH - 4 + round(math.sin(x * 0.9)), hexc('#a8814f', 150))
    line(img, 2, AH - 7, AW - 3, AH - 7, hexc('#b48d5e', 120))
    digits(img, '12x8x6', 16, 190, hexc('#2a1d0e', 80))
    return img


def arena_desk():
    rnd = random.Random(5)
    img = fill('#dba56a')
    plank = 20
    tones = ['#dba56a', '#d6a064', '#e0ab70', '#d39b5e']
    for band in range(AH // plank + 1):
        y0 = band * plank
        x = -rnd.randrange(10, 90)
        while x < AW:
            ln = rnd.randrange(80, 140)
            x0, x1 = max(x, 0), min(x + ln, AW)
            box(img, x0, y0, x1 - x0, plank, hexc(rnd.choice(tones)))
            # long meandering grain lines, a little broken like real grain
            for _ in range(rnd.randrange(3, 5)):
                gy = y0 + 3 + rnd.uniform(0, plank - 7)
                amp, per, ph = rnd.uniform(0.5, 1.8), rnd.uniform(16, 34), rnd.uniform(0, 6.3)
                col = hexc('#c08350', rnd.randrange(90, 170))
                for xx in range(x0, x1):
                    if rnd.random() < 0.07:
                        continue
                    yy = round(gy + amp * math.sin(xx / per + ph))
                    if y0 + 2 <= yy < y0 + plank - 1:
                        blend(img, xx, yy, col)
            # a cathedral arch (nested grain peaks) on some planks
            if ln > 90 and rnd.random() < 0.55:
                cx = x + rnd.randrange(30, ln - 30)
                for k in range(3):
                    w = 9 + k * 6
                    for xx in range(cx - w, cx + w + 1):
                        if not (x0 <= xx < x1):
                            continue
                        t = (xx - cx) / w
                        yy = round(y0 + plank - 3 - k * 3 - (1 - t * t) * (8 - k * 2))
                        if y0 + 2 <= yy < y0 + plank - 1:
                            blend(img, xx, yy, hexc('#b8794a', 150))
            # plank end seam
            if x + ln < AW:
                for yy in range(y0 + 1, y0 + plank):
                    blend(img, x + ln, yy, hexc('#a86c35'))
                    blend(img, x + ln + 1, yy, hexc('#e9b97f', 160))
            x += ln
        for xx in range(AW):
            blend(img, xx, y0, hexc('#a86c35'))
            blend(img, xx, y0 + 1, hexc('#e9b97f'))
    # knots
    for (kx, ky) in ((36, 50), (118, 110), (64, 170), (140, 30)):
        for r, a in ((1.5, 220), (3.0, 150), (4.5, 90)):
            ring(img, kx, ky, r, hexc('#9a5f2c', a))
        disc(img, kx, ky, 1.2, 1.0, hexc('#7d4a20'))
    # nail heads at the plank seams
    for band in range(1, AH // plank + 1):
        y = band * plank
        for x in (6, AW - 7):
            box(img, x, y - 3, 2, 2, hexc('#6b5440'))
            blend(img, x, y - 3, hexc('#c0a890'))
    # scratches
    for _ in range(12):
        x, y = rnd.randrange(10, AW - 20), rnd.randrange(10, AH - 10)
        ln = rnd.randrange(6, 18)
        a = rnd.uniform(-0.4, 0.4)
        line(img, x, y, x + math.cos(a) * ln, y + math.sin(a) * ln, hexc('#f3cf9c', 90))
    # coffee ring
    ring(img, 112, 160, 14, hexc('#6b3e16', 80), 0.0, 5.4)
    ring(img, 112, 160, 13, hexc('#6b3e16', 45), 0.5, 5.0)
    # carved initials and a heart
    carve = hexc('#8a5226', 170)
    text(img, 'LK', 30, 120, carve)
    hx, hy = 50, 121
    for (x, y) in ((1, 0), (2, 0), (4, 0), (5, 0), (0, 1), (3, 1), (6, 1), (0, 2), (6, 2), (1, 3), (5, 3), (2, 4), (4, 4), (3, 5)):
        blend(img, hx + x, hy + y, carve)
    return img


def arena_chalk():
    rnd = random.Random(31)
    img = fill('#2f4a3e')
    noise(img, rnd, 2600, [hexc('#35533f'), hexc('#2a4237'), hexc('#3a5848')])
    # erased smudges and swirls
    for _ in range(9):
        disc(img, rnd.randrange(10, AW - 10), rnd.randrange(10, AH - 10), rnd.randrange(10, 26), rnd.randrange(6, 14), hexc('#ffffff', 14))
    for _ in range(5):
        cx, cy = rnd.randrange(20, AW - 20), rnd.randrange(20, AH - 20)
        ring(img, cx, cy, rnd.randrange(10, 22), hexc('#ffffff', 26), rnd.random() * 3, rnd.random() * 3 + 2.5)
    chalk = hexc('#f4f1e6', 165)
    dusty = lambda: rnd.random() < 0.12  # noqa: E731
    # hopscotch
    hx, hy, s = 18, 112, 16
    cells = [(0, 4), (0, 3), (-0.5, 2), (0.5, 2), (0, 1), (-0.5, 0), (0.5, 0)]
    for i, (cxo, row) in enumerate(cells):
        x = hx + 8 + cxo * s
        y = hy + row * s
        poly(img, [(x, y), (x + s, y), (x + s, y + s), (x, y + s)], chalk, skip=dusty)
        digits(img, str(7 - i), x + 7, y + 6, chalk)
    # sun
    sun = hexc('#ffe27a', 170)
    ring(img, 128, 34, 9, sun)
    for i in range(10):
        a = i / 10 * math.tau
        line(img, 128 + math.cos(a) * 12, 34 + math.sin(a) * 12, 128 + math.cos(a) * 17, 34 + math.sin(a) * 17, sun, skip=dusty)
    # tic-tac-toe
    tx, ty = 100, 140
    for i in (1, 2):
        line(img, tx + i * 12, ty, tx + i * 12, ty + 36, chalk, skip=dusty)
        line(img, tx, ty + i * 12, tx + 36, ty + i * 12, chalk, skip=dusty)
    for (cx, cy) in ((0, 0), (1, 1), (2, 2)):
        x, y = tx + cx * 12 + 3, ty + cy * 12 + 3
        line(img, x, y, x + 6, y + 6, hexc('#ff9ec4', 180))
        line(img, x + 6, y, x, y + 6, hexc('#ff9ec4', 180))
    for (cx, cy) in ((2, 0), (0, 2)):
        ring(img, tx + cx * 12 + 6, ty + cy * 12 + 6, 3.5, hexc('#8fd3ff', 180))
    # sums and a star
    digits(img, '2+2=4', 22, 30, chalk)
    digits(img, '7x3=21', 22, 40, hexc('#8fd3ff', 150))
    star = [(64 + math.cos(-math.pi / 2 + i * math.pi * 4 / 5) * 8, 70 + math.sin(-math.pi / 2 + i * math.pi * 4 / 5) * 8) for i in range(5)]
    poly(img, star, hexc('#ffe27a', 170), skip=dusty)
    text(img, 'HOP DAY', 96, 70, chalk, skip=dusty)
    # wooden frame with a chalk tray along the bottom
    for i in range(4):
        col = hexc('#a5703c') if i in (1, 2) else hexc('#7d4f25')
        for x in range(AW):
            img.putpixel((x, i), col)
        for y in range(AH):
            img.putpixel((i, y), col)
            img.putpixel((AW - 1 - i, y), col)
    for i in range(7):
        col = hexc('#a5703c') if 1 <= i <= 4 else hexc('#7d4f25')
        for x in range(AW):
            img.putpixel((x, AH - 1 - i), col)
    box(img, 24, AH - 6, 12, 3, hexc('#f4f1e6'))
    box(img, 40, AH - 6, 9, 3, hexc('#ff9ec4'))
    box(img, 120, AH - 6, 14, 3, hexc('#fff3a0'))
    box(img, 64, AH - 7, 16, 4, hexc('#55606e'))
    box(img, 64, AH - 7, 16, 1, hexc('#8a96a6'))
    return img


def arena_blueprint():
    rnd = random.Random(17)
    img = fill('#21529c')
    for y in range(AH):
        for x in range(AW):
            if x % 8 == 0 or y % 8 == 0:
                img.putpixel((x, y), hexc('#2a5da8'))
            if x % 40 == 0 or y % 40 == 0:
                img.putpixel((x, y), hexc('#3a6dbb'))
    noise(img, rnd, 400, [hexc('#1e4c92'), hexc('#2757a2')])
    ln = hexc('#cfe2ff', 120)
    faint = hexc('#cfe2ff', 70)
    # house elevation
    hx, hy, w, h = 30, 46, 64, 40
    poly(img, [(hx, hy), (hx + w, hy), (hx + w, hy + h), (hx, hy + h)], ln)
    poly(img, [(hx - 4, hy), (hx + w // 2, hy - 24), (hx + w + 4, hy)], ln, closed=False)
    poly(img, [(hx + 26, hy + h), (hx + 26, hy + 18), (hx + 38, hy + 18), (hx + 38, hy + h)], ln, closed=False)
    for wx in (hx + 6, hx + 46):
        poly(img, [(wx, hy + 8), (wx + 12, hy + 8), (wx + 12, hy + 20), (wx, hy + 20)], ln)
        line(img, wx + 6, hy + 8, wx + 6, hy + 20, faint)
        line(img, wx, hy + 14, wx + 12, hy + 14, faint)
    # dimension lines
    dy = hy + h + 8
    line(img, hx, dy, hx + w, dy, faint)
    for x in (hx, hx + w):
        line(img, x, dy - 3, x, dy + 3, faint)
    poly(img, [(hx + 4, dy - 2), (hx, dy), (hx + 4, dy + 2)], faint, closed=False)
    poly(img, [(hx + w - 4, dy - 2), (hx + w, dy), (hx + w - 4, dy + 2)], faint, closed=False)
    digits(img, "24'", hx + w // 2 - 6, dy + 3, ln)
    dx = hx + w + 10
    line(img, dx, hy, dx, hy + h, faint)
    digits(img, "12'", dx + 3, hy + h // 2 - 2, ln)
    # gear
    gx, gy = 46, 150
    ring(img, gx, gy, 14, ln)
    ring(img, gx, gy, 5, ln)
    for i in range(10):
        a = i / 10 * math.tau
        line(img, gx + math.cos(a) * 14, gy + math.sin(a) * 14, gx + math.cos(a) * 18, gy + math.sin(a) * 18, ln)
    line(img, gx - 24, gy, gx + 24, gy, faint, dash=(4, 2))
    line(img, gx, gy - 24, gx, gy + 24, faint, dash=(4, 2))
    # compass rose
    cx, cy = 128, 104
    poly(img, [(cx, cy - 12), (cx + 3, cy), (cx, cy + 12), (cx - 3, cy)], ln)
    poly(img, [(cx - 12, cy), (cx, cy - 3), (cx + 12, cy), (cx, cy + 3)], faint)
    text(img, 'N', cx - 2, cy - 22, ln)
    # title block
    tb = (90, 164, 64, 38)
    poly(img, [(tb[0], tb[1]), (tb[0] + tb[2], tb[1]), (tb[0] + tb[2], tb[1] + tb[3]), (tb[0], tb[1] + tb[3])], ln)
    line(img, tb[0], tb[1] + 12, tb[0] + tb[2], tb[1] + 12, faint)
    line(img, tb[0], tb[1] + 24, tb[0] + tb[2], tb[1] + 24, faint)
    text(img, 'LEAPKIN', tb[0] + 4, tb[1] + 3, ln)
    text(img, 'HQ', tb[0] + 4, tb[1] + 15, faint)
    digits(img, '1', tb[0] + 4, tb[1] + 28, faint)
    return img


def arena_sketch():
    """A spiral sketchbook page: thumbnail frames under the binding, watercolour
    washes drying at the edges, pencil doodles round the outside and a clean
    middle left to draw in."""
    rnd = random.Random(23)
    img = fill('#fbf6ee')
    noise(img, rnd, 1800, [hexc('#f2ebdf'), hexc('#fffdf8'), hexc('#efe6d8')])
    # watercolour washes, all pushed out to the edges
    for (cx, cy, rx, ry, col, edge) in (
        (20, 84, 22, 20, '#ffb3cf', '#f08ab0'),
        (140, 172, 26, 22, '#a9dcff', '#79bfee'),
        (142, 72, 19, 16, '#ffe38a', '#f2c64e'),
        (24, 152, 21, 17, '#b9efc8', '#86d39c'),
    ):
        wash(img, cx, cy, rx, ry, hexc(col, 62), hexc(edge, 84), rnd)
    pencil = hexc('#5f5a66', 92)
    faint = hexc('#5f5a66', 48)
    dry = lambda: rnd.random() < 0.12
    # three thumbnail studies in a row: a sunrise, hills, a hop
    for i in range(3):
        x0 = 10 + i * 33
        poly(img, [(x0, 17), (x0 + 27, 17), (x0 + 27, 37), (x0, 37)], pencil, skip=dry)
    line(img, 11, 30, 36, 30, faint)
    ring(img, 23, 30, 5, pencil, math.pi, math.tau)
    for a in (3.5, 4.2, 4.71, 5.2, 5.9):
        line(img, 23 + math.cos(a) * 7, 30 + math.sin(a) * 7, 23 + math.cos(a) * 9, 30 + math.sin(a) * 9, faint)
    ring(img, 52, 41, 12, pencil, 3.75, 5.2)
    ring(img, 63, 44, 13, pencil, 3.9, 5.25)
    ring(img, 89, 36, 9, faint, math.pi + 0.5, math.tau - 0.5, dash=(2, 2))
    disc(img, 81, 33, 1.6, 1.6, pencil)
    disc(img, 98, 33, 1.6, 1.6, pencil)
    text(img, 'NO.07', 118, 24, hexc('#5f5a66', 84))
    # a sketched leapkin with a pencil shadow, out on the right edge
    cx, cy = 132, 116
    ring(img, cx, cy, 12, pencil)
    ring(img, cx + 0.5, cy + 0.5, 12.5, faint, 0.5, 3.0)
    box(img, cx - 5, cy - 3, 2, 3, pencil)
    box(img, cx + 4, cy - 3, 2, 3, pencil)
    ring(img, cx, cy + 2, 5, pencil, 0.5, math.pi - 0.5)
    line(img, cx, cy - 12, cx, cy - 17, pencil)
    poly(img, [(cx, cy - 17), (cx + 6, cy - 21), (cx + 2, cy - 16)], pencil)
    for i in range(-12, 13, 3):
        line(img, cx + i - 2, cy + 18, cx + i + 2, cy + 14, faint, skip=dry)
    # a little flower in the bottom corner
    fx, fy = 14, 180
    for i in range(5):
        a = i / 5 * math.tau
        ring(img, fx + math.cos(a) * 4, fy + math.sin(a) * 4, 3, pencil)
    line(img, fx, fy + 6, fx + 3, fy + 20, pencil)
    # colour test dabs along the bottom
    for i, col in enumerate(('#ff8fc0', '#ffc93c', '#7ef0b0', '#8fd3ff', '#b99cff')):
        disc(img, 40 + i * 12, 197, 4, 3, hexc(col, 140))
    # spiral binding along the top
    for x in range(6, AW - 4, 10):
        disc(img, x + 2, 7, 1.6, 1.6, hexc('#d8cfc2'))
        box(img, x + 1, 0, 3, 6, hexc('#9aa0aa'))
        box(img, x + 1, 0, 1, 6, hexc('#d6dae2'))
    return img


def arena_picnic():
    """A blue gingham picnic cloth: a paper plate with a sandwich and cherries
    in one corner, a checked napkin with a fork in the other, crumbs, and
    ants filing in along the hem. The middle is just cloth."""
    rnd = random.Random(29)
    img = fill('#fcfaf4')
    both, one = hexc('#bdd5ef'), hexc('#e1ebf7')
    for y in range(AH):
        for x in range(AW):
            a, b = (x // 10) % 2 == 0, (y // 10) % 2 == 0
            if a and b:
                img.putpixel((x, y), both)
            elif a or b:
                img.putpixel((x, y), one)
    for y in range(AH):
        for x in range(y % 3, AW, 3):
            blend(img, x, y, hexc('#ffffff', 34))      # the weave
    noise(img, rnd, 400, [hexc('#ffffff', 60), hexc('#9fbfe4', 50)])
    # a paper plate with a scalloped rim, top right
    cx, cy = 124, 42
    disc(img, cx + 2, cy + 3, 24, 24, hexc('#2d4a6b', 36))
    disc(img, cx, cy, 24, 24, hexc('#fffdf8'))
    for i in range(36):
        t = i / 36 * math.tau
        blend(img, cx + math.cos(t) * 21, cy + math.sin(t) * 21, hexc('#e3dccd'))
    ring(img, cx, cy, 16, hexc('#ece5d6'))
    # half a sandwich on it, and two cherries
    for i in range(15):
        line(img, cx - 11 + i, cy + 8, cx - 11 + i, cy + 8 - min(i, 14 - i) * 2 + 0, hexc('#f8e8c4'))
    poly(img, [(cx - 11, cy + 8), (cx - 4, cy - 6), (cx + 3, cy + 8)], hexc('#dcb87c'))
    line(img, cx - 9, cy + 6, cx + 1, cy + 6, hexc('#9fd68a'))
    line(img, cx - 8, cy + 4, cx, cy + 4, hexc('#ffc9a8'))
    for (bx, by) in ((cx + 8, cy - 3), (cx + 13, cy + 3)):
        disc(img, bx, by, 3, 3, hexc('#ee8a96'))
        blend(img, bx - 1, by - 1, hexc('#ffffff', 170))
    line(img, cx + 8, cy - 6, cx + 12, cy - 12, hexc('#8fb070'))
    line(img, cx + 13, cy, cx + 12, cy - 12, hexc('#8fb070'))
    # a checked napkin with a fork, bottom left
    nx, ny, nw, nh = 10, 152, 38, 44
    box(img, nx + 2, ny + 2, nw, nh, hexc('#2d4a6b', 30))
    box(img, nx, ny, nw, nh, hexc('#fffaf4'))
    for yy in range(nh):
        for xx in range(nw):
            a, b = (xx // 4) % 2 == 0, (yy // 4) % 2 == 0
            if a and b:
                blend(img, nx + xx, ny + yy, hexc('#f29a94', 120))
            elif a or b:
                blend(img, nx + xx, ny + yy, hexc('#f29a94', 50))
    steel, steel_dk = hexc('#eef1f6'), hexc('#b4bdcc')
    fx = nx + 18
    box(img, fx, ny + 18, 3, 22, steel)
    box(img, fx - 3, ny + 6, 9, 12, steel)
    for k in (-1, 2):
        box(img, fx + k, ny + 6, 2, 8, hexc('#fffaf4'))
        box(img, fx + k, ny + 6, 2, 8, hexc('#f29a94', 50))
    poly(img, [(fx - 4, ny + 5), (fx + 6, ny + 5), (fx + 6, ny + 18), (fx + 3, ny + 18), (fx + 3, ny + 40),
               (fx - 1, ny + 40), (fx - 1, ny + 18), (fx - 4, ny + 18)], steel_dk)
    # crumbs by the plate and the napkin
    for _ in range(9):
        box(img, cx - 34 + rnd.randrange(0, 60), cy + 22 + rnd.randrange(0, 22), rnd.choice((1, 2)), 1, hexc('#d9a35c', 170))
    for _ in range(5):
        box(img, nx + nw + rnd.randrange(2, 22), ny + rnd.randrange(4, nh), rnd.choice((1, 2)), 1, hexc('#d9a35c', 170))
    # ants filing in along the right hem toward the plate
    ink = hexc('#3a2a20', 150)
    for i in range(9):
        x = 151 + round(math.sin(i * 1.3) * 2)
        y = 196 - i * 13
        box(img, x, y, 1, 2, ink)
        blend(img, x, y + 2, ink)
        blend(img, x + 1, y + 1, hexc('#3a2a20', 70))
    text(img, 'PICNIC', 62, 194, hexc('#2d4a6b', 56))
    return img


def arena_treasure():
    """A treasure map: old parchment, a dotted trail over hills, palms and
    sea to the X, and a compass rose."""
    rnd = random.Random(31)
    img = fill('#f2e2bb')
    noise(img, rnd, 1800, [hexc('#ead6a8'), hexc('#f7ebcb'), hexc('#e4cd9a')])
    # scorched edges
    for y in range(AH):
        for x in range(AW):
            d = min(x, y, AW - 1 - x, AH - 1 - y)
            if d < 10:
                blend(img, x, y, hexc('#b88a4a', int((10 - d) * 9 + rnd.randrange(0, 12))))
    ink = hexc('#6b4a2a', 150)
    faint = hexc('#6b4a2a', 80)
    # the sea in the lower left, wavy lines
    for row in range(5):
        y0 = 150 + row * 10
        for x in range(8, 70 - row * 6, 8):
            ring(img, x + (row % 2) * 4, y0, 3, hexc('#3f86b0', 110), math.pi, math.tau)
    # hills
    for (hx, hy, w) in ((40, 60, 16), (60, 52, 20), (84, 62, 14)):
        poly(img, [(hx - w // 2, hy), (hx, hy - w // 2), (hx + w // 2, hy)], ink, closed=False)
        line(img, hx - 2, hy - w // 2 + 3, hx + 1, hy - w // 2 + 5, faint)
    # palm trees
    for (px, py) in ((122, 132), (134, 140)):
        line(img, px, py, px + 2, py - 14, ink)
        for a in (-2.6, -2.0, -1.2, -0.6):
            line(img, px + 2, py - 14, px + 2 + math.cos(a) * 7, py - 14 + math.sin(a) * 4 + 3, hexc('#3c6e3a', 150))
    # the trail to the X
    trail = [(30, 120), (52, 102), (74, 108), (96, 88), (110, 104), (120, 96), (132, 78)]
    for i in range(len(trail) - 1):
        line(img, trail[i][0], trail[i][1], trail[i + 1][0], trail[i + 1][1], hexc('#c8302b', 150), dash=(2, 2))
    xx, xy = 136, 74
    line(img, xx - 4, xy - 4, xx + 4, xy + 4, hexc('#c8302b', 200))
    line(img, xx - 4, xy + 4, xx + 4, xy - 4, hexc('#c8302b', 200))
    line(img, xx - 3, xy - 4, xx + 5, xy + 4, hexc('#c8302b', 120))
    # compass rose
    cx, cy = 128, 176
    ring(img, cx, cy, 11, faint)
    poly(img, [(cx, cy - 15), (cx + 3, cy), (cx, cy + 15), (cx - 3, cy)], ink)
    poly(img, [(cx - 15, cy), (cx, cy - 3), (cx + 15, cy), (cx, cy + 3)], faint)
    text(img, 'N', cx - 2, cy - 25, ink)
    text(img, 'HOP ISLE', 14, 16, hexc('#6b4a2a', 120))
    # the coast: the sea tinted in, a surf line, a little ship and some gulls
    for y in range(130, AH - 6):
        for x in range(6, 100):
            lim = 80 + 7 * math.sin(y / 8.0) - max(0, 146 + 4 * math.sin(x / 9.0) - y) * 3
            if x < lim:
                blend(img, x, y, hexc('#3f86b0', 20))
                if x >= lim - 1:
                    blend(img, x, y, hexc('#6b4a2a', 70))
    for x in range(6, 80):
        y = 146 + 4 * math.sin(x / 9.0)
        if x < 80 + 7 * math.sin(y / 8.0):
            blend(img, x, y, hexc('#6b4a2a', 70))
    sx, sy = 54, 192
    poly(img, [(sx, sy), (sx + 16, sy), (sx + 13, sy + 4), (sx + 3, sy + 4)], ink)
    line(img, sx + 8, sy, sx + 8, sy - 12, ink)
    poly(img, [(sx + 9, sy - 11), (sx + 15, sy - 3), (sx + 9, sy - 3)], faint)
    poly(img, [(sx + 7, sy - 9), (sx + 2, sy - 3), (sx + 7, sy - 3)], faint)
    for (bx, by) in ((104, 28), (116, 22), (126, 32)):
        poly(img, [(bx - 3, by - 1), (bx - 1, by - 2), (bx, by), (bx + 1, by - 2), (bx + 3, by - 1)], faint, closed=False)
    text(img, 'CAVE', 30, 72, hexc('#6b4a2a', 80))
    ring(img, 20, 76, 4, faint, math.pi, math.tau)
    line(img, 16, 76, 24, 76, faint)
    for (px, py) in ((84, 122), (94, 128), (72, 130)):   # paces, scribbled by the trail
        blend(img, px, py, ink)
        blend(img, px + 2, py + 1, ink)
    digits(img, '20', 60, 114, hexc('#6b4a2a', 110))
    text(img, 'PACES', 70, 113, hexc('#6b4a2a', 80))
    return img


def arena_music():
    """Sheet music: staves, notes hopping up and down them, bar lines and
    a title in pencil."""
    rnd = random.Random(37)
    img = fill('#fbf8f0')
    noise(img, rnd, 900, [hexc('#f3eee2'), hexc('#fffdf9')])
    staff = hexc('#8a90a2', 72)
    note = hexc('#5a6078', 96)
    text(img, 'HOP SONATA', 50, 10, hexc('#3a3f4c', 120))
    text(img, 'ALLEGRO', 8, 22, hexc('#7a8090', 110))
    for top in range(36, AH - 20, 34):
        for i in range(5):
            line(img, 6, top + i * 4, AW - 7, top + i * 4, staff)
        line(img, 6, top, 6, top + 16, staff)
        line(img, AW - 7, top, AW - 7, top + 16, staff)
        for bx in (58, 108):
            line(img, bx, top, bx, top + 16, staff)
        # a little clef
        ring(img, 13, top + 10, 3, note)
        line(img, 14, top - 3, 14, top + 18, note)
        # the notes: filled heads with stems, hopping around the staff
        x = 26
        while x < AW - 14:
            if 54 <= x <= 62 or 104 <= x <= 112:
                x += 4
                continue
            step = rnd.randrange(0, 9)
            ny = top + 16 - step * 2
            disc(img, x, ny, 2.2, 1.6, note)
            if step < 4:
                line(img, x + 2, ny, x + 2, ny - 10, note)
            else:
                line(img, x - 2, ny, x - 2, ny + 10, note)
            x += rnd.choice((8, 10, 12))
    # a pencilled crescendo and a coffee ring
    line(img, 70, AH - 14, 110, AH - 18, hexc('#7a8090', 90))
    line(img, 70, AH - 14, 110, AH - 10, hexc('#7a8090', 90))
    ring(img, 128, 160, 15, hexc('#a7743f', 60))
    ring(img, 128, 160, 14, hexc('#a7743f', 35))
    return img


def arena_boardgame():
    """A roll-and-move board game: a snaking track of pastel squares
    numbered 1 to 48, two ladders, two slides and a printed die."""
    rnd = random.Random(71)
    img = fill('#f6efdc')
    noise(img, rnd, 900, [hexc('#efe6cf'), hexc('#fbf6e8')])
    cols, rows, s = 6, 8, 22
    ox, oy = (AW - cols * s) // 2, (AH - rows * s) // 2
    tints = ['#f1dcd4', '#d9e6f0', '#dcebd3', '#f3e9c2']
    edge = hexc('#cfc2a6')
    num = hexc('#8a7a5c', 120)
    centre = {}
    n = 0
    for r in range(rows):
        for k in range(cols):
            c = k if r % 2 == 0 else cols - 1 - k
            n += 1
            x, y = ox + c * s, oy + (rows - 1 - r) * s
            centre[n] = (x + s // 2, y + s // 2)
            box(img, x + 1, y + 1, s - 1, s - 1, hexc(tints[(c + r * 3) % 4]))
            box(img, x + 1, y + 1, s - 1, 1, hexc('#ffffff', 90))
            poly(img, [(x, y), (x + s, y), (x + s, y + s), (x, y + s)], edge)
            digits(img, str(n), x + 3, y + 3, num)
    # the turn at the end of each row: a little printed chevron
    for r in range(rows - 1):
        c = cols - 1 if r % 2 == 0 else 0
        x, y = ox + c * s + s // 2, oy + (rows - 1 - r) * s
        poly(img, [(x - 3, y + 2), (x, y - 1), (x + 3, y + 2)], hexc('#8a7a5c', 90), closed=False)
    # ladders (up) and slides (down)
    wood = hexc('#b08a55', 150)
    for a, b in ((4, 28), (19, 41)):
        (x0, y0), (x1, y1) = centre[a], centre[b]
        ln = math.hypot(x1 - x0, y1 - y0)
        px, py = -(y1 - y0) / ln * 3, (x1 - x0) / ln * 3
        line(img, x0 - px, y0 - py, x1 - px, y1 - py, wood)
        line(img, x0 + px, y0 + py, x1 + px, y1 + py, wood)
        for i in range(1, int(ln // 6)):
            t = i * 6 / ln
            mx, my = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            line(img, mx - px, my - py, mx + px, my + py, wood)
    for a, b, col in ((33, 10, '#6fa88a'), (46, 26, '#7d9fc4')):
        (x0, y0), (x1, y1) = centre[a], centre[b]
        ln = math.hypot(x1 - x0, y1 - y0)
        px, py = -(y1 - y0) / ln, (x1 - x0) / ln
        prev = None
        for i in range(int(ln) + 1):
            t = i / ln
            w = math.sin(t * math.pi * 3) * 5 * math.sin(t * math.pi)
            p = (x0 + (x1 - x0) * t + px * w, y0 + (y1 - y0) * t + py * w)
            if prev:
                line(img, prev[0], prev[1], p[0], p[1], hexc(col, 150))
                line(img, prev[0] + 1, prev[1], p[0] + 1, p[1], hexc(col, 70))
            prev = p
        ring(img, x0, y0, 3, hexc(col, 170))
        blend(img, x0 - 1, y0 - 1, hexc('#4a5a52', 170))
        blend(img, x0 + 1, y0 - 1, hexc('#4a5a52', 170))
    # start and finish, printed in the margins
    text(img, 'START', ox + 2, AH - 12, hexc('#8a7a5c', 130))
    poly(img, [(ox + 34, AH - 9), (ox + 42, AH - 9), (ox + 39, AH - 12)], hexc('#8a7a5c', 130), closed=False)
    line(img, ox + 42, AH - 9, ox + 39, AH - 6, hexc('#8a7a5c', 130))
    text(img, 'FINISH', ox + 2, 4, hexc('#8a7a5c', 130))
    # a printed die and the maker's mark
    dx, dy = AW - 30, 3
    poly(img, [(dx, dy), (dx + 9, dy), (dx + 9, dy + 9), (dx, dy + 9)], hexc('#8a7a5c', 120))
    for (px, py) in ((2, 2), (7, 2), (2, 7), (7, 7), (4.5, 4.5)):
        box(img, dx + px, dy + py, 1, 1, hexc('#8a7a5c', 150))
    text(img, 'AGES 6+', AW - 58, AH - 12, hexc('#8a7a5c', 90))
    frame_inset = 1
    poly(img, [(frame_inset, frame_inset), (AW - 1 - frame_inset, frame_inset),
               (AW - 1 - frame_inset, AH - 1 - frame_inset), (frame_inset, AH - 1 - frame_inset)], hexc('#d9c9a4'))
    return img


def arena_comic():
    """A comic page on newsprint: six panels of halftone dots, speed lines,
    speech bubbles and sound effects, all in faded ink."""
    rnd = random.Random(73)
    img = fill('#f7f2e4')
    noise(img, rnd, 1400, [hexc('#efe9d8'), hexc('#fcf9f0')])
    ink = hexc('#4f4a5e', 150)
    soft = hexc('#4f4a5e', 80)

    def panel(x, y, w, h, tint, dot):
        box(img, x, y, w, h, hexc(tint))
        for yy in range(y + 2, y + h - 1, 3):
            for xx in range(x + 2 + ((yy - y) // 3 % 2) * 2, x + w - 1, 4):
                blend(img, xx, yy, hexc(dot))
        poly(img, [(x, y), (x + w - 1, y), (x + w - 1, y + h - 1), (x, y + h - 1)], ink)
        box(img, x + 1, y + h, w, 1, hexc('#4f4a5e', 40))

    def bubble(cx, cy, rx, ry, tail):
        disc(img, cx, cy, rx, ry, hexc('#fdfbf4'))
        ellipse_ring(img, cx, cy, rx, ry, ink)
        tx, ty = tail
        line(img, cx - 2, cy + ry - 1, tx, ty, ink)
        line(img, cx + 3, cy + ry - 1, tx, ty, ink)

    # row one: a sky panel and a speed-line panel
    panel(6, 9, 84, 57, '#dbe7f1', '#c9daea')
    for (cx, cy, rx) in ((28, 24, 10), (66, 44, 12)):
        disc(img, cx, cy, rx, 4, hexc('#f4f8fb'))
        disc(img, cx + 4, cy - 3, rx * 0.5, 3, hexc('#f4f8fb'))
    bubble(58, 22, 18, 8, (40, 38))
    text(img, 'HOP!', 47, 19, ink)
    panel(96, 9, 58, 57, '#f5ecc8', '#eadfae')
    page = img.copy()
    for i in range(18):
        a = i / 18 * math.tau + 0.1
        r0 = 13 + (i % 3) * 3
        line(img, 125 + math.cos(a) * r0, 37 + math.sin(a) * r0, 125 + math.cos(a) * 44, 37 + math.sin(a) * 44, soft)
    lines = img.crop((97, 10, 153, 65))                    # keep the lines inside the panel
    img.paste(page)
    img.paste(lines, (97, 10))
    text(img, 'BOING', 111, 34, ink)
    # row two: one wide panel, hills and a dotted hop
    panel(6, 74, 148, 58, '#dcebd6', '#cbdfc4')
    for (hx, hw, hh) in ((30, 34, 14), (84, 46, 20), (134, 30, 12)):
        for xx in range(hx - hw, hx + hw + 1):
            if not 7 <= xx <= 152:
                continue
            t = (xx - hx) / hw
            top = round(130 - (1 - t * t) * hh)
            for yy in range(top, 131):
                blend(img, xx, yy, hexc('#c3d9bb'))
            blend(img, xx, top, soft)
    prev = None
    for i in range(0, 41):
        t = i / 40
        p = (22 + t * 108, 110 - math.sin(t * math.pi) * 26)
        if i % 3 == 0:
            box(img, p[0], p[1], 2, 1, ink)
    ring(img, 130, 106, 5, ink)
    blend(img, 128, 105, ink); blend(img, 132, 105, ink)
    bubble(46, 88, 22, 8, (24, 104))
    text(img, 'WHEEE', 32, 85, ink)
    # row three: three small panels
    panel(6, 140, 44, 60, '#f1dede', '#e6cccc')
    text(img, '!!', 17, 160, ink, k=2)
    panel(56, 140, 52, 60, '#e4def0', '#d5cde6')
    burst = []
    for i in range(16):
        a = i / 16 * math.tau
        r = 20 if i % 2 == 0 else 12
        burst.append((82 + math.cos(a) * r, 170 + math.sin(a) * r * 1.1))
    poly(img, burst, ink)
    text(img, 'POW', 74, 167, ink)
    panel(114, 140, 40, 60, '#dbe7f1', '#c9daea')
    text(img, 'THE', 125, 158, ink)
    text(img, 'END', 125, 168, ink)
    line(img, 122, 180, 146, 180, soft)
    # the page furniture
    text(img, 'LEAPKIN COMICS', 6, 1, hexc('#4f4a5e', 70))
    digits(img, '12', AW - 14, AH - 6, hexc('#4f4a5e', 110))
    return img


def ellipse_ring(img, cx, cy, rx, ry, col):
    n = max(24, int((rx + ry) * 5))
    seen = set()
    for i in range(n):
        t = i / n * math.tau
        p = (round(cx + math.cos(t) * rx), round(cy + math.sin(t) * ry))
        if p not in seen:
            seen.add(p)
            blend(img, p[0], p[1], col)


def arena_jigsaw():
    """A half-term jigsaw: a pastel hillside picture cut into twenty
    pieces, one of them still missing."""
    rnd = random.Random(79)
    img = fill('#d3e5f1')
    # the picture: sky, sun, clouds, two hills, a pond
    for y in range(AH):
        for x in range(AW):
            if y < 96:
                col = '#d3e5f1' if (y // 12) % 2 == 0 else '#d8e9f3'
            else:
                col = '#cfe6c6'
            img.putpixel((x, y), hexc(col))
    disc(img, 122, 36, 15, 15, hexc('#f6ebb8'))
    ring(img, 122, 36, 19, hexc('#f6ebb8', 150), dash=(3, 3))
    for (cx, cy, rx) in ((36, 30, 16), (84, 58, 13), (140, 76, 11)):
        disc(img, cx, cy, rx, 5, hexc('#f3f8fb'))
        disc(img, cx - rx * 0.3, cy - 4, rx * 0.5, 4, hexc('#f3f8fb'))
    for (hx, hw, hh, col) in ((40, 70, 34, '#c2deb8'), (128, 62, 26, '#b9d8b0')):
        for xx in range(AW):
            t = (xx - hx) / hw
            if abs(t) > 1:
                continue
            top = round(118 - (1 - t * t) * hh)
            for yy in range(top, 119):
                img.putpixel((xx, yy), hexc(col))
    for y in range(118, AH):
        for x in range(AW):
            img.putpixel((x, y), hexc('#c6e0bc' if (x // 16 + y // 16) % 2 == 0 else '#cbe3c1'))
    disc(img, 54, 166, 30, 13, hexc('#cfe3ef'))
    ellipse_ring(img, 54, 166, 30, 13, hexc('#b4cfe0'))
    for (lx, ly) in ((40, 164), (62, 170), (70, 161)):
        line(img, lx, ly, lx + 6, ly, hexc('#f3f8fb'))
    for _ in range(26):                                   # flowers and grass ticks
        x, y = rnd.randrange(6, AW - 6), rnd.randrange(124, AH - 6)
        if math.hypot((x - 54) / 32, (y - 166) / 15) < 1:
            continue
        if rnd.random() < 0.5:
            blend(img, x, y, hexc('#f6f2dc'))
            blend(img, x, y + 1, hexc('#a9cba0'))
        else:
            line(img, x, y, x + 1, y - 2, hexc('#a9cba0'))
    noise(img, rnd, 500, [hexc('#ffffff', 40), hexc('#8aa0b0', 24)])
    # the cut: 4 x 5 pieces with a knob on every inside edge
    nx, ny = 4, 5
    xs = [round(i * AW / nx) for i in range(nx + 1)]
    ys = [round(j * AH / ny) for j in range(ny + 1)]
    cut = hexc('#5d6f7d', 95)
    lite = hexc('#ffffff', 85)
    hole = (2, 3)                                         # the missing piece (column, row)
    vk = {(i, j): rnd.choice((-1, 1)) for i in range(1, nx) for j in range(ny)}
    hk = {(i, j): rnd.choice((-1, 1)) for i in range(nx) for j in range(1, ny)}
    hi, hj = hole
    vk[(hi, hj)], vk[(hi + 1, hj)] = 1, 1                 # one tab in, one tab out
    hk[(hi, hj)], hk[(hi, hj + 1)] = 1, 1
    # the table shows through the hole
    x0, x1, y0, y1 = xs[hi], xs[hi + 1], ys[hj], ys[hj + 1]
    ym, xm = (y0 + y1) // 2, (x0 + x1) // 2
    table = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
    box(table, x0, y0, x1 - x0, y1 - y0, hexc('#d9bd92'))
    disc(table, x1 + 6.5, ym + 0.5, 5, 5, hexc('#d9bd92'))          # its right tab
    disc(table, xm + 0.5, y1 + 6.5, 5, 5, hexc('#d9bd92'))          # its bottom tab
    keep = img.copy()
    img.alpha_composite(table)
    for (cx, cy) in ((x0 + 6.5, ym + 0.5), (xm + 0.5, y0 + 6.5)):   # the neighbours' tabs poke in
        for yy in range(int(cy) - 6, int(cy) + 7):
            for xx in range(int(cx) - 6, int(cx) + 7):
                if math.hypot(xx + 0.5 - cx, yy + 0.5 - cy) <= 5:
                    img.putpixel((xx, yy), keep.getpixel((xx, yy)))
    for yy in range(y0, y1):                              # wood grain and the hole's inner shadow
        for xx in range(x0, x1):
            if img.getpixel((xx, yy)) == hexc('#d9bd92'):
                if (yy * 7 + xx // 9) % 5 == 0:
                    img.putpixel((xx, yy), hexc('#d2b488'))
    for j in range(ny):
        for i in range(1, nx):
            x, d = xs[i], vk[(i, j)]
            m = (ys[j] + ys[j + 1]) // 2
            for col, o in ((lite, 1), (cut, 0)):
                line(img, x + o, ys[j], x + o, m - 3, col)
                line(img, x + o, m + 3, x + o, ys[j + 1], col)
                line(img, x + o, m - 3, x + d * 2 + o, m - 3, col)
                line(img, x + o, m + 3, x + d * 2 + o, m + 3, col)
                if d > 0:
                    ring(img, x + 6 + o, m, 5, col, math.pi + 0.65, 3 * math.pi - 0.65)
                else:
                    ring(img, x - 6 + o, m, 5, col, 0.65, math.tau - 0.65)
    for j in range(1, ny):
        for i in range(nx):
            y, d = ys[j], hk[(i, j)]
            m = (xs[i] + xs[i + 1]) // 2
            for col, o in ((lite, 1), (cut, 0)):
                line(img, xs[i], y + o, m - 3, y + o, col)
                line(img, m + 3, y + o, xs[i + 1], y + o, col)
                line(img, m - 3, y + o, m - 3, y + d * 2 + o, col)
                line(img, m + 3, y + o, m + 3, y + d * 2 + o, col)
                if d > 0:
                    ring(img, m, y + 6 + o, 5, col, -math.pi / 2 + 0.65, 1.5 * math.pi - 0.65)
                else:
                    ring(img, m, y - 6 + o, 5, col, math.pi / 2 + 0.65, 2.5 * math.pi - 0.65)
    return img


def arena_calendar():
    """A desk calendar page: a month grid with small day numbers, the days
    gone by crossed off in pencil, one day ringed in red, spiral holes along
    the top."""
    rnd = random.Random(53)
    img = fill('#fbf7ee')
    noise(img, rnd, 900, [hexc('#f4eee0'), hexc('#fffdf8')])
    box(img, 0, 0, AW, 26, hexc('#f3c4bb'))
    box(img, 0, 25, AW, 1, hexc('#e0a297'))
    for x in range(8, AW - 4, 12):                       # the spiral binding's holes
        disc(img, x, 5, 2.2, 2.2, hexc('#fbf7ee'))
        ring(img, x, 5, 2, hexc('#c98a80', 150))
    text(img, 'DECEMBER', 44, 12, hexc('#a8483c', 170), k=1, spacing=4)
    grid = hexc('#9aa8bc', 70)
    num = hexc('#5f6778', 120)
    red = hexc('#d0584a', 150)
    cw, ch, x0, y0 = 22, 34, 3, 38
    for i, d in enumerate('SMTWTFS'):
        text(img, d, x0 + i * cw + 9, 29, red if i == 0 else num)
    for i in range(8):
        line(img, x0 + i * cw, y0, x0 + i * cw, AH - 1, grid)
    for j in range(6):
        line(img, x0, y0 + j * ch, x0 + 7 * cw, y0 + j * ch, grid)
    pencil = hexc('#7a8090', 80)
    for day in range(1, 32):
        cell = day + 1                                   # the 1st falls on a Tuesday
        cx, cy = x0 + (cell % 7) * cw, y0 + (cell // 7) * ch
        digits(img, str(day), cx + 3, cy + 3, red if cell % 7 == 0 else num)
        if day < 8:                                      # days gone by, crossed off
            line(img, cx + 6, cy + 12, cx + 16, cy + 28, pencil)
            line(img, cx + 16, cy + 12, cx + 6, cy + 28, pencil)
    cx, cy = x0 + 2 * cw + 11, y0 + ch + 19              # the 8th, ringed twice
    ellipse_ring(img, cx, cy, 9, 11, hexc('#d0584a', 170))
    ellipse_ring(img, cx + 1, cy, 8, 10, hexc('#d0584a', 90))
    text(img, 'HOP', x0 + 4 * cw + 3, y0 + 3 * ch + 16, hexc('#3f7fb0', 120))
    line(img, x0 + 4 * cw + 3, y0 + 3 * ch + 26, x0 + 5 * cw - 2, y0 + 3 * ch + 25, hexc('#3f7fb0', 100))
    ring(img, 30, 176, 13, hexc('#a7743f', 55))          # a coffee ring
    ring(img, 30, 176, 12, hexc('#a7743f', 30))
    return img


def arena_postcard():
    """An airmail postcard: striped edge, a stamp and postmark top right,
    address lines down the right, a pencilled note on the left."""
    rnd = random.Random(59)
    img = fill('#fbf6ea')
    noise(img, rnd, 900, [hexc('#f4eddc'), hexc('#fffcf4')])
    red, blue = hexc('#e58a80', 170), hexc('#8aa6d8', 170)
    for y in range(AH):                                  # the airmail edge: slanted red and blue bars
        for x in range(AW):
            if min(x, y, AW - 1 - x, AH - 1 - y) < 5:
                k = ((x + y) // 6) % 4
                if k == 0:
                    blend(img, x, y, red)
                elif k == 2:
                    blend(img, x, y, blue)
    ink = hexc('#5a6078', 120)
    text(img, 'POST CARD', 14, 14, hexc('#3a3f4c', 130), k=1, spacing=3)
    line(img, 80, 44, 80, AH - 16, hexc('#9aa0b2', 80), dash=(3, 2))
    # the stamp, with a perforated edge and a little gem on it
    sx, sy, sw, sh = 118, 12, 30, 36
    shadowed_paper(img, sx, sy, sw, sh, hexc('#fffdf6'))
    for x in range(sx, sx + sw, 4):
        blend(img, x + 1, sy, hexc('#fbf6ea'))
        blend(img, x + 1, sy + sh - 1, hexc('#fbf6ea'))
    for y in range(sy, sy + sh, 4):
        blend(img, sx, y + 1, hexc('#fbf6ea'))
        blend(img, sx + sw - 1, y + 1, hexc('#fbf6ea'))
    box(img, sx + 4, sy + 4, sw - 8, sh - 8, hexc('#cfe6f2'))
    gem = [(sx + 15, sy + 10), (sx + 22, sy + 17), (sx + 15, sy + 27), (sx + 8, sy + 17)]
    poly(img, gem, hexc('#d0508c', 200))
    line(img, sx + 8, sy + 17, sx + 22, sy + 17, hexc('#d0508c', 140))
    # the postmark: two rings and wavy cancel lines running off the stamp
    ring(img, 108, 44, 13, ink)
    ring(img, 108, 44, 9, hexc('#5a6078', 80))
    text(img, 'HOP', 100, 41, hexc('#5a6078', 110))
    for i in range(4):
        for x in range(120, 152):
            blend(img, x, 36 + i * 5 + round(math.sin(x * 0.55) * 1.4), hexc('#5a6078', 90))
    for y in (104, 122, 140, 158):                       # address lines
        line(img, 90, y, 148, y, hexc('#9aa0b2', 110))
    pen = hexc('#3f6fa8', 115)
    text(img, 'WISH YOU', 14, 70, pen)
    text(img, 'WERE', 14, 84, pen)
    text(img, 'HOPPING', 14, 98, pen)
    for i, y in enumerate((120, 132, 144)):              # the rest of the note, a scribble
        x = 14
        while x < 66 - i * 10:
            w = rnd.choice((5, 7, 9))
            for xx in range(x, x + w):
                blend(img, xx, y + round(math.sin(xx * 1.1) * 1.2), hexc('#3f6fa8', 80))
            x += w + 3
    box(img, 12, AH - 34, 44, 13, hexc('#8aa6d8', 60))    # the PAR AVION label
    text(img, 'AIRMAIL', 14, AH - 31, hexc('#2f5a9a', 150))
    return img


ARENAS = {
    'mat': arena_mat, 'notebook': arena_notebook, 'cork': arena_cork, 'graph': arena_graph,
    'kraft': arena_kraft, 'desk': arena_desk, 'chalk': arena_chalk, 'blueprint': arena_blueprint,
    'sketch': arena_sketch, 'picnic': arena_picnic, 'treasure': arena_treasure, 'music': arena_music,
    'boardgame': arena_boardgame, 'comic': arena_comic, 'jigsaw': arena_jigsaw,
    'calendar': arena_calendar, 'postcard': arena_postcard,
}
