"""Leapkin Drift's tracks: seven dark, quiet sticker sheets.

The rule is contrast: a flat dark floor, so the red bugs, the yellow
boost trail and the white pops always read at a glance. These keep that
rule but stay Leapkin: each is a real desk thing cut out as a sticker
(cutting mat, slate, mouse pad, grip tape, record, denim, star chart), with its print kept to a
whisper (a few shades off the floor) and nothing red, yellow or white
bigger than a tick mark.

Imported by drift.py, which registers them with maps.THEMES / ARENAS and
saves them next to the hop desks (leapkin/art/maps/<id>.png, <id>_board.png).
"""

import math
import random

from maps import AW, AH, hexc, fill, blend, box, line, ring, disc, noise, text, poly

DRIFT_THEMES = {
    'nightmat': dict(name='NIGHT MAT', board='#e6e3dc', dot='#d3cfc6'),
    'slate': dict(name='SLATE', board='#e3e9e1', dot='#ccd7c9'),
    'mousepad': dict(name='MOUSE PAD', board='#ebe5f1', dot='#d8cfe3'),
    'griptape': dict(name='GRIP TAPE', board='#f2e3c6', dot='#e3cda5'),
    'vinyl': dict(name='RECORD', board='#ece6e6', dot='#dbd2d2'),
    'denim': dict(name='DENIM CASE', board='#e2e7f0', dot='#cbd3e2'),
    'starmap': dict(name='STAR CHART', board='#e6e6f2', dot='#d1d1e6'),
}
DRIFT_ORDER = ['nightmat', 'slate', 'mousepad', 'griptape', 'vinyl', 'denim', 'starmap']


def ellipse(img, cx, cy, rx, ry, col, dash=None):
    n = max(24, int((rx + ry) * 4))
    seen = []
    k = 0
    for i in range(n):
        t = i / n * math.tau
        p = (round(cx + math.cos(t) * rx), round(cy + math.sin(t) * ry))
        if p in seen:
            continue
        seen.append(p)
        if dash is None or k % (dash[0] + dash[1]) < dash[0]:
            blend(img, p[0], p[1], col)
        k += 1


def frame_line(img, inset, col, dash=None):
    """A painted line `inset` px in from the sheet's edge, all the way round."""
    x0, y0, x1, y1 = inset, inset, AW - 1 - inset, AH - 1 - inset
    poly(img, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], col, dash=dash)


# ------------------------------------------------------------------ tracks

def arena_nightmat():
    """A black self-healing cutting mat: a faint grid, a ruler along two
    edges, a protractor circle in the middle."""
    rnd = random.Random(41)
    img = fill('#22262e')
    noise(img, rnd, 900, [hexc('#262a33'), hexc('#1f232a')])
    minor, major = hexc('#292e38'), hexc('#313745')
    for y in range(AH):
        for x in range(AW):
            if x % 40 == 0 or y % 40 == 24:
                img.putpixel((x, y), major)
            elif x % 8 == 0 or y % 8 == 0:
                img.putpixel((x, y), minor)
    tick = hexc('#ffffff', 46)
    for x in range(4, AW - 3, 4):
        n = 4 if x % 20 == 0 else 2
        line(img, x, 1, x, n, tick)
    for y in range(4, AH - 3, 4):
        n = 4 if (y - 4) % 20 == 0 else 2
        line(img, 1, y, n, y, tick)
    for i, x in enumerate(range(40, AW - 8, 40)):
        text(img, str(i + 1), x + 2, 6, hexc('#ffffff', 34))
    # protractor circle and a 45 degree guide
    faint = hexc('#ffffff', 20)
    ring(img, 80, 104, 34, faint, dash=(3, 3))
    ring(img, 80, 104, 3, faint)
    line(img, AW - 54, AH - 3, AW - 3, AH - 54, faint, dash=(4, 3))
    return img


def arena_slate():
    """A dark slate: chalk dust, a half-wiped practice loop, a chequered start."""
    rnd = random.Random(43)
    img = fill('#1e2a26')
    noise(img, rnd, 2400, [hexc('#22302b'), hexc('#1b2622'), hexc('#25342e')])
    for _ in range(8):
        disc(img, rnd.randrange(12, AW - 12), rnd.randrange(12, AH - 12), rnd.randrange(12, 28), rnd.randrange(7, 14),
             hexc('#ffffff', 5))
    for _ in range(4):
        cx, cy = rnd.randrange(24, AW - 24), rnd.randrange(24, AH - 24)
        ring(img, cx, cy, rnd.randrange(10, 20), hexc('#ffffff', 16), rnd.random() * 3, rnd.random() * 3 + 2.2)
    chalk = hexc('#f4f1e6', 30)
    ellipse(img, 80, 104, 58, 78, chalk, dash=(5, 3))
    ellipse(img, 80, 104, 30, 48, chalk, dash=(5, 3))
    # chequered start across the loop's bottom
    for i in range(4):
        for j in range(2):
            if (i + j) % 2 == 0:
                box(img, 110 + i * 3 - 2, 104 + j * 3 - 2, 3, 3, hexc('#f4f1e6', 36))
    text(img, 'LAP 1', 8, AH - 12, hexc('#f4f1e6', 30))
    return img


def arena_mousepad():
    """A purple-black gaming mouse pad: woven speckle, two racing stripes,
    a stitched rim."""
    rnd = random.Random(47)
    img = fill('#25212e')
    for y in range(AH):
        for x in range(AW):
            if (x + y * 3) % 5 == 0:
                img.putpixel((x, y), hexc('#272231'))
    noise(img, rnd, 900, [hexc('#2a2535'), hexc('#221e2a')])
    stripe = hexc('#ffffff', 6)
    # two diagonal stripes from the lower left to the upper right
    for off, w in ((-26, 9), (-8, 4)):
        for y in range(AH):
            x0 = int((AH - y) * 0.62) + off
            for x in range(x0, x0 + w):
                blend(img, x, y, stripe)
    text(img, 'LEAPKIN', AW - 52, AH - 22, hexc('#ffffff', 18))
    text(img, 'GP', AW - 52, AH - 14, hexc('#ffffff', 12))
    frame_line(img, 2, hexc('#5b526b', 150), dash=(3, 2))
    return img


def arena_griptape():
    """Skateboard grip tape: black grit, a few scuffs, the truck bolts."""
    rnd = random.Random(53)
    img = fill('#1e1e20')
    noise(img, rnd, 5200, [hexc('#262628'), hexc('#18181a'), hexc('#2b2b2e'), hexc('#151517')])
    for _ in range(14):
        x, y = rnd.randrange(8, AW - 8), rnd.randrange(8, AH - 8)
        a = rnd.random() * math.tau
        n = rnd.randrange(6, 16)
        line(img, x, y, x + math.cos(a) * n, y + math.sin(a) * n, hexc('#ffffff', 12))
    # the truck bolts, four at each end
    for cy in (24, AH - 24):
        for (dx, dy) in ((-14, -7), (14, -7), (-14, 7), (14, 7)):
            bx, by = 80 + dx, cy + dy
            disc(img, bx, by, 2.4, 2.4, hexc('#3a3a3e'))
            disc(img, bx - 0.4, by - 0.4, 1.2, 1.2, hexc('#55555a'))
    # a cut line and a faint stencil arrow
    faint = hexc('#ffffff', 16)
    line(img, 8, AH // 2, AW - 9, AH // 2, faint, dash=(2, 4))
    poly(img, [(80, 70), (92, 82), (85, 82), (85, 94), (75, 94), (75, 82), (68, 82)], faint)
    return img


def arena_vinyl():
    """A black record: fine grooves, a dim label in the middle, a sheen."""
    rnd = random.Random(59)
    img = fill('#18171c')
    cx, cy = 80, 104
    for y in range(AH):
        for x in range(AW):
            d = math.hypot(x - cx, y - cy)
            if 24 < d and int(d) % 3 == 0:
                img.putpixel((x, y), hexc('#1d1c22'))
            if int(d) in (52, 53, 78, 79):
                img.putpixel((x, y), hexc('#141318'))    # gaps between tracks
    noise(img, rnd, 400, [hexc('#201f26'), hexc('#141318')])
    # the sheen: two faint wedges of light
    for y in range(AH):
        for x in range(AW):
            a = math.atan2(y - cy, x - cx)
            d = math.hypot(x - cx, y - cy)
            if d > 24 and (abs(a + 2.2) < 0.18 or abs(a - 0.94) < 0.18):
                blend(img, x, y, hexc('#ffffff', 9))
    disc(img, cx, cy, 22, 22, hexc('#2c3b3f'))
    ring(img, cx, cy, 22, hexc('#22302f'))
    ring(img, cx, cy, 17, hexc('#ffffff', 14))
    text(img, 'LEAP', cx - 11, cy - 12, hexc('#ffffff', 26))
    text(img, '45', cx - 5, cy + 6, hexc('#ffffff', 22))
    disc(img, cx, cy, 2.2, 2.2, hexc('#0c0c0f'))
    return img


def arena_denim():
    """A denim pencil case: indigo twill, a stitched pocket and a rivet."""
    rnd = random.Random(61)
    img = fill('#1f2a45')
    for y in range(AH):
        for x in range(AW):
            if (x + y) % 3 == 0:
                img.putpixel((x, y), hexc('#24304e'))
            elif (x + y) % 3 == 1 and (x * 7 + y) % 5 == 0:
                img.putpixel((x, y), hexc('#1a233b'))
    noise(img, rnd, 900, [hexc('#2a3656'), hexc('#18203a')])
    for _ in range(10):                                   # faded wear
        disc(img, rnd.randrange(10, AW - 10), rnd.randrange(10, AH - 10), rnd.randrange(8, 22),
             rnd.randrange(4, 10), hexc('#ffffff', 5))
    stitch = hexc('#c9a36a', 70)
    frame_line(img, 4, stitch, dash=(2, 2))
    # the back pocket
    px, py, pw, ph = 92, 124, 52, 60
    pocket = [(px, py), (px + pw, py), (px + pw, py + ph - 12), (px + pw // 2, py + ph), (px, py + ph - 12)]
    poly(img, pocket, hexc('#151c30', 160))
    poly(img, [(x + (2 if x < px + pw // 2 else -2), y + 2) for (x, y) in pocket], stitch, dash=(2, 2))
    for i in range(2):                                    # the pocket's arc stitching
        ring(img, px + pw // 2, py + 26 + i * 6, 16, stitch, math.pi + 0.5, math.tau - 0.5, dash=(2, 2))
    disc(img, 26, 30, 2.6, 2.6, hexc('#6b5232'))
    disc(img, 25.6, 29.6, 1.2, 1.2, hexc('#8c7048'))
    text(img, 'LEAPKIN', 12, AH - 16, hexc('#ffffff', 14))
    return img


def arena_starmap():
    """A star chart: deep blue, faint grid curves, dim stars joined into
    constellations (a frog, of course) and a moon ring."""
    rnd = random.Random(67)
    img = fill('#151a2e')
    noise(img, rnd, 700, [hexc('#181e34'), hexc('#121628')])
    grid = hexc('#ffffff', 9)
    for r in (40, 70, 100, 130):
        ring(img, 80, 230, r + 40, grid, math.pi, math.tau)
    for x in range(20, AW, 40):
        line(img, x, 0, 80 + (x - 80) * 0.4, AH, grid)
    for _ in range(140):
        blend(img, rnd.randrange(AW), rnd.randrange(AH), hexc('#ffffff', rnd.choice((24, 36, 50, 70))))
    star = hexc('#ffffff', 80)
    link = hexc('#9fb4ff', 30)
    frog = [(40, 40), (56, 30), (72, 36), (68, 54), (48, 56), (40, 40)]
    for shape in (frog, [(100, 120), (116, 108), (134, 116), (126, 138)], [(24, 150), (40, 168), (30, 186)]):
        poly(img, shape, link, closed=False)
        for (x, y) in shape:
            box(img, x, y - 1, 1, 3, star)
            box(img, x - 1, y, 3, 1, star)
    ring(img, 128, 46, 12, hexc('#ffffff', 22))
    ring(img, 128, 46, 11, hexc('#ffffff', 10))
    text(img, 'RANA', 50, 64, hexc('#9fb4ff', 40))
    return img


ARENAS = {
    'nightmat': arena_nightmat, 'slate': arena_slate, 'mousepad': arena_mousepad, 'griptape': arena_griptape,
    'vinyl': arena_vinyl, 'denim': arena_denim, 'starmap': arena_starmap,
}


def register():
    """Add the tracks to the shared desk tables (so things.arena_sheet and
    things.board can cut them)."""
    import maps
    maps.THEMES.update(DRIFT_THEMES)
    maps.ARENAS.update(ARENAS)
