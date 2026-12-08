"""Leapkin Drift's tracks: ten dark, quiet sticker sheets.

The rule is contrast: a flat dark floor, so the red bugs, the yellow
boost trail and the white pops always read at a glance. These keep that
rule but stay Leapkin: each is a real desk thing cut out as a sticker
(cutting mat, slate, mouse pad, grip tape, record, denim, star chart, circuit
board, arcade carpet, road play mat), with its print kept to a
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
    'circuit': dict(name='CIRCUIT BOARD', board='#e2eee4', dot='#cbdecf'),
    'arcade': dict(name='ARCADE CARPET', board='#ece4f4', dot='#d9cde8'),
    'playmat': dict(name='PLAY MAT', board='#e4e9ee', dot='#ced6de'),
}
DRIFT_ORDER = ['nightmat', 'slate', 'mousepad', 'griptape', 'vinyl', 'denim', 'starmap',
               'circuit', 'arcade', 'playmat']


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
    """A black self-healing cutting mat: a faint grid, rulers along the edges,
    an angle fan in one corner, old knife scars, and a clear middle."""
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
    # knife scars: short straight cuts, mostly near the edges where work gets trimmed
    for _ in range(9):
        if rnd.random() < 0.5:
            x, y = rnd.choice((rnd.randrange(8, 34), rnd.randrange(AW - 34, AW - 8))), rnd.randrange(30, AH - 30)
        else:
            x, y = rnd.randrange(20, AW - 20), rnd.choice((rnd.randrange(12, 40), rnd.randrange(AH - 44, AH - 16)))
        a = rnd.choice((0.0, 0.2, 1.4, 1.57, 0.78, 2.4))
        n = rnd.randrange(8, 20)
        line(img, x, y, x + math.cos(a) * n, y + math.sin(a) * n, hexc('#3a4050'))
        line(img, x + 1, y + 1, x + 1 + math.cos(a) * n, y + 1 + math.sin(a) * n, hexc('#191c22'))
    tick = hexc('#ffffff', 46)
    for x in range(4, AW - 3, 4):
        n = 4 if x % 20 == 0 else 2
        line(img, x, 1, x, n, tick)
        line(img, x, AH - 2, x, AH - 1 - n, hexc('#ffffff', 30))
    for y in range(4, AH - 3, 4):
        n = 4 if (y - 4) % 20 == 0 else 2
        line(img, 1, y, n, y, tick)
        line(img, AW - 2, y, AW - 1 - n, y, hexc('#ffffff', 30))
    for i, x in enumerate(range(40, AW - 8, 40)):
        text(img, str(i + 1), x + 2, 6, hexc('#ffffff', 34))
    for i, y in enumerate(range(64, AH - 30, 40)):
        text(img, str(i + 1), 6, y + 2, hexc('#ffffff', 34))
    # the angle fan out of the bottom left corner, with its arcs
    faint = hexc('#ffffff', 22)
    ox, oy = 8, AH - 9
    for deg in (30, 45, 60):
        a = math.radians(deg)
        line(img, ox, oy, ox + math.cos(a) * 62, oy - math.sin(a) * 62, faint, dash=(4, 3))
        text(img, str(deg), ox + math.cos(a) * 68 - 4, oy - math.sin(a) * 68 - 4, hexc('#ffffff', 30))
    ring(img, ox, oy, 30, faint, -math.pi / 2, 0)
    ring(img, ox, oy, 50, faint, -math.pi / 2, 0, dash=(3, 3))
    line(img, ox, oy, ox + 62, oy, faint)
    line(img, ox, oy, ox, oy - 62, faint)
    # paper-size corner marks and the maker's line
    mark = hexc('#ffffff', 36)
    for (x, y, sx, sy) in ((18, 18, 1, 1), (AW - 19, 18, -1, 1), (AW - 19, AH - 19, -1, -1)):
        line(img, x, y, x + sx * 7, y, mark)
        line(img, x, y, x, y + sy * 7, mark)
    text(img, 'A4', AW - 34, 22, hexc('#ffffff', 30))
    text(img, 'SELF HEALING', AW - 86, AH - 16, hexc('#ffffff', 26))
    # a registration cross in the middle
    line(img, 76, 104, 84, 104, faint)
    line(img, 80, 100, 80, 108, faint)
    return img


def arena_slate():
    """A dark slate with a practice track chalked on it: two kerbs, a dashed
    racing line, a chequered start, lap tallies, and the sweep of the duster."""
    rnd = random.Random(43)
    img = fill('#1e2a26')
    noise(img, rnd, 1700, [hexc('#22302b'), hexc('#1b2622'), hexc('#243229')])
    # where the duster went: broad faint swipes
    for (x0, y0, half, reach) in ((-10, 40, 20, 150), (30, 150, 16, 130), (90, 0, 13, 110)):
        for y in range(AH):
            for x in range(AW):
                u = (x - x0) * 0.8 + (y - y0) * 0.6
                v = abs((x - x0) * 0.6 - (y - y0) * 0.8)
                if v < half and 0 <= u <= reach:
                    blend(img, x, y, hexc('#ffffff', 5))
    chalk = hexc('#f4f1e6', 34)
    faint = hexc('#f4f1e6', 17)
    ellipse(img, 80, 104, 66, 88, chalk)
    ellipse(img, 80, 104, 36, 56, chalk)
    ellipse(img, 80, 104, 51, 72, faint, dash=(4, 5))
    # chequered start across the right-hand straight
    for i in range(9):
        for j in range(2):
            if (i + j) % 2 == 0:
                box(img, 118 + i * 3, 101 + j * 3, 3, 3, hexc('#f4f1e6', 38))
    # which way round: chevrons on the left-hand straight
    for k in range(3):
        poly(img, [(24, 94 + k * 9), (29, 99 + k * 9), (34, 94 + k * 9)], faint, closed=False)
    # lap tallies and labels, tucked in the corners
    for i in range(4):
        line(img, 8 + i * 3, 8, 8 + i * 3, 16, chalk)
    line(img, 6, 15, 19, 9, chalk)
    line(img, 24, 8, 24, 16, chalk)
    text(img, 'LAP 1', 8, AH - 13, hexc('#f4f1e6', 32))
    text(img, 'GO', AW - 20, 8, hexc('#f4f1e6', 26))
    # the slate's bevelled edge
    frame_line(img, 0, hexc('#2c3b35'))
    frame_line(img, 1, hexc('#17201d'))
    return img


def arena_mousepad():
    """A purple-black gaming mouse pad: woven cloth, a printed honeycomb that
    fades out toward the middle (where the mouse lives), a stitched rim."""
    rnd = random.Random(47)
    img = fill('#25212e')
    for y in range(AH):
        for x in range(AW):
            if (x + y * 3) % 5 == 0:
                img.putpixel((x, y), hexc('#272231'))
    noise(img, rnd, 900, [hexc('#2a2535'), hexc('#221e2a')])
    # honeycomb print: strongest in the corners, gone by the middle
    keep_out = ((AW - 58, AH - 30, AW, AH), (0, 0, 36, 36), (0, AH - 22, 28, AH))
    R = 9.0
    col_step, row_step = R * 1.5, R * math.sqrt(3)
    for ci in range(-1, int(AW / col_step) + 2):
        for ri in range(-1, int(AH / row_step) + 2):
            hx = ci * col_step
            hy = ri * row_step + (row_step / 2 if ci % 2 else 0)
            if any(x0 - R <= hx <= x1 + R and y0 - R <= hy <= y1 + R for (x0, y0, x1, y1) in keep_out):
                continue
            d = math.hypot((hx - 80) / 80.0, (hy - 104) / 104.0)
            a = int(min(46, max(0.0, d - 0.62) * 95))
            if a < 4:
                continue
            pts = [(hx + math.cos(k * math.tau / 6) * R, hy + math.sin(k * math.tau / 6) * R) for k in range(6)]
            poly(img, pts, hexc('#8f7cff', a))
    for y in range(AH):                                   # where the mouse has worn it smooth
        for x in range(AW):
            d = math.hypot((x - 84) / 36.0, (y - 112) / 46.0)
            if d < 1:
                blend(img, x, y, hexc('#ffffff', int(6 * (1 - d))))
    # the maker's marks
    text(img, 'LEAPKIN', AW - 52, AH - 22, hexc('#ffffff', 22))
    text(img, 'GP', AW - 52, AH - 14, hexc('#b9a8ff', 30))
    line(img, AW - 38, AH - 11, AW - 10, AH - 11, hexc('#b9a8ff', 26))
    ring(img, 20, 22, 7, hexc('#ffffff', 18))
    ring(img, 16, 16, 3, hexc('#ffffff', 18))
    ring(img, 24, 16, 3, hexc('#ffffff', 18))
    line(img, 17, 24, 23, 24, hexc('#ffffff', 18))
    text(img, 'XL', 10, AH - 14, hexc('#ffffff', 14))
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
    # a die-cut row of diamonds, the deck's outline, the brand and a peeling corner
    cutc = hexc('#111113')
    for x in range(20, AW - 16, 12):
        poly(img, [(x, 122), (x + 3, 119), (x + 6, 122), (x + 3, 125)], cutc)
    ring(img, 80, 78, 76, hexc('#ffffff', 9), math.pi + 0.25, math.tau - 0.25)
    ring(img, 80, AH - 78, 76, hexc('#ffffff', 9), 0.25, math.pi - 0.25)
    text(img, 'LEAPKIN', 59, 140, hexc('#ffffff', 15))
    text(img, 'SKATE CO', 56, 149, hexc('#ffffff', 10))
    for i in range(11):
        line(img, AW - 1 - i, AH - 11 + i, AW - 1, AH - 11 + i, hexc('#2c2c30'))
    line(img, AW - 12, AH - 1, AW - 1, AH - 12, hexc('#3a3a3f'))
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


def arena_circuit():
    """A dark green circuit board: copper traces under the mask, solder
    pads, three chips, silkscreen labels and one tiny status LED."""
    rnd = random.Random(83)
    img = fill('#11261e')
    noise(img, rnd, 700, [hexc('#142b22'), hexc('#0f221b')])
    trace = hexc('#1b3a2d')
    edge = hexc('#16302a')
    pad = hexc('#2c5847')
    silk = hexc('#ffffff', 26)

    def route(pts):
        for o, col in ((1, edge), (0, trace)):
            for i in range(len(pts) - 1):
                line(img, pts[i][0] + o, pts[i][1] + o, pts[i + 1][0] + o, pts[i + 1][1] + o, col)

    def via(x, y):
        ring(img, x, y, 2, pad)
        blend(img, x, y, hexc('#0a1712'))

    # buses: bundles of parallel traces that jog at 45 degrees
    for k in range(5):
        x = 22 + k * 4
        route([(x, 6), (x, 60 + k * 4), (x + 18, 78 + k * 4), (x + 18, 124), (x + 4, 138), (x + 4, 200)])
    for k in range(4):
        y = 150 + k * 4
        route([(60, y), (96 - k * 4, y), (112 - k * 4, y - 16), (152, y - 16)])
    for k in range(3):
        x = 118 + k * 5
        route([(x, 8), (x, 40), (x - 14, 54), (x - 14, 92)])
    route([(8, 96), (30, 96)])
    route([(64, 30), (100, 30), (108, 22), (118, 22)])
    route([(70, 176), (70, 190), (84, 200)])
    route([(140, 150), (140, 196)])
    route([(96, 100), (150, 100)])
    # chips: a dark body, a notch, a row of legs down each side
    for (cx, cy, w, h, name) in ((66, 26, 22, 30, 'U1'), (104, 94, 30, 22, 'U2'), (100, 176, 26, 24, 'U3')):
        box(img, cx, cy, w, h, hexc('#0b1813'))
        poly(img, [(cx, cy), (cx + w - 1, cy), (cx + w - 1, cy + h - 1), (cx, cy + h - 1)], hexc('#1d352b'))
        ring(img, cx + 3, cy + 3, 1, hexc('#1d352b'))
        if h >= w:
            for y in range(cy + 3, cy + h - 2, 4):
                box(img, cx - 2, y, 2, 2, pad)
                box(img, cx + w, y, 2, 2, pad)
        else:
            for x in range(cx + 3, cx + w - 2, 4):
                box(img, x, cy - 2, 2, 2, pad)
                box(img, x, cy + h, 2, 2, pad)
        text(img, name, cx + w // 2 - 5, cy + h // 2 - 3, hexc('#ffffff', 20))
    # resistors and capacitors: two pads and a silkscreen outline
    for (x, y, vert, name) in ((14, 110, False, 'R1'), (14, 124, False, 'R2'), (134, 66, True, 'C1'),
                               (146, 66, True, 'C2'), (54, 176, True, 'R3'), (14, 30, False, 'C3')):
        w, h = (4, 10) if vert else (10, 4)
        poly(img, [(x - 2, y - 2), (x + w + 1, y - 2), (x + w + 1, y + h + 1), (x - 2, y + h + 1)], silk)
        if vert:
            box(img, x, y, 4, 3, pad); box(img, x, y + 7, 4, 3, pad)
        else:
            box(img, x, y, 3, 4, pad); box(img, x + 7, y, 3, 4, pad)
    for (x, y) in ((8, 96), (30, 96), (64, 30), (60, 150), (60, 154), (60, 158), (60, 162), (70, 176), (84, 200),
                   (140, 150), (140, 196), (150, 100), (104, 92), (109, 92), (114, 92)):
        via(x, y)
    for (x, y) in ((8, 8), (AW - 9, 8), (8, AH - 9), (AW - 9, AH - 9)):   # mounting holes
        ring(img, x, y, 4, hexc('#24483a'))
        disc(img, x + 0.5, y + 0.5, 2.5, 2.5, hexc('#0a1712'))
    # the status LED (ambient.gd blinks it): a dim lens between two pads
    box(img, 138, 22, 3, 4, pad); box(img, 147, 22, 3, 4, pad)
    box(img, 142, 22, 4, 4, hexc('#1f4a44'))
    text(img, 'PWR', 136, 28, silk)
    text(img, 'LK-01', 100, 8, silk)
    text(img, 'REV C', 8, AH - 28, silk)
    text(img, 'LEAPKIN', 22, AH - 10, hexc('#ffffff', 18))
    return img


def arena_arcade():
    """Arcade carpet: midnight purple, scattered with dim squiggles,
    triangles, rings and zigzags that would glow under a black light."""
    rnd = random.Random(89)
    img = fill('#1b1730')
    for y in range(AH):
        for x in range(AW):
            if (x * 3 + y * 5) % 7 == 0:
                img.putpixel((x, y), hexc('#1e1a35'))     # the pile
    noise(img, rnd, 1100, [hexc('#211c3a'), hexc('#17142a')])
    inks = ['#2b4a6e', '#3a2f72', '#1f5560', '#4a3070', '#2a3f80']
    placed = []
    tries = 0
    while len(placed) < 34 and tries < 900:
        tries += 1
        x, y = rnd.randrange(10, AW - 10), rnd.randrange(10, AH - 10)
        if any(math.hypot(x - px, y - py) < 22 for (px, py) in placed):
            continue
        placed.append((x, y))
        # bright at the walls, worn dim down the middle where the play is
        far = math.hypot((x - 80) / 80.0, (y - 104) / 104.0)
        col = hexc(rnd.choice(inks), int(rnd.choice((150, 180, 210)) * min(1.0, max(0.3, far * 1.25 - 0.2))))
        kind = len(placed) % 6
        a = rnd.random() * math.tau
        if kind == 0:                                     # triangle
            poly(img, [(x + math.cos(a + i * math.tau / 3) * 7, y + math.sin(a + i * math.tau / 3) * 7) for i in range(3)], col)
        elif kind == 1:                                   # squiggle
            prev = None
            for i in range(19):
                t = i - 9
                p = (x + math.cos(a) * t - math.sin(a) * math.sin(t * 0.9) * 3,
                     y + math.sin(a) * t + math.cos(a) * math.sin(t * 0.9) * 3)
                if prev:
                    line(img, prev[0], prev[1], p[0], p[1], col)
                prev = p
        elif kind == 2:                                   # ring
            ring(img, x, y, rnd.choice((4, 5, 6)), col)
        elif kind == 3:                                   # zigzag
            pts = [(x + math.cos(a) * (i * 4 - 8) - math.sin(a) * (3 if i % 2 else -3),
                    y + math.sin(a) * (i * 4 - 8) + math.cos(a) * (3 if i % 2 else -3)) for i in range(5)]
            poly(img, pts, col, closed=False)
        elif kind == 4:                                   # confetti dashes
            for i in range(3):
                bx, by = x + rnd.randrange(-6, 7), y + rnd.randrange(-6, 7)
                line(img, bx, by, bx + math.cos(a) * 3, by + math.sin(a) * 3, col)
        else:                                             # a plus
            line(img, x - 3, y, x + 3, y, col)
            line(img, x, y - 3, x, y + 3, col)
    # a worn path where everyone walks to the machines, and gum
    for y in range(AH):
        for x in range(AW):
            d = abs(x - (80 + math.sin(y / 40.0) * 18))
            if d < 15:
                blend(img, x, y, hexc('#ffffff', int(6 * (1 - d / 15))))
    for _ in range(5):
        disc(img, rnd.randrange(12, AW - 12), rnd.randrange(12, AH - 12), 2.4, 1.8, hexc('#141126'))
    text(img, 'INSERT COIN', AW - 74, AH - 12, hexc('#ffffff', 16))
    frame_line(img, 1, hexc('#2a2448'))
    return img


def arena_playmat():
    """A kids' road play mat at night: tarmac roads with dashed centre
    lines round dark city blocks, a roundabout, a crossing and a car park."""
    rnd = random.Random(97)
    img = fill('#232a33')
    noise(img, rnd, 900, [hexc('#262e38'), hexc('#20262f')])
    road = hexc('#191c22')
    kerb = hexc('#2f3743')
    mark = hexc('#ffffff', 30)
    vx, hy, w = (40, 120), (38, 104, 170), 18        # road centre lines, road width
    for x in vx:
        box(img, x - w // 2, 0, w, AH, road)
    for y in hy:
        box(img, 0, y - w // 2, AW, w, road)
    cx, cy, r = 120, 104, 21                          # the roundabout
    disc(img, cx + 0.5, cy + 0.5, r, r, road)
    for y in range(AH):                               # kerbs: wherever road meets block
        for x in range(AW):
            if img.getpixel((x, y)) != road:
                for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < AW and 0 <= yy < AH and img.getpixel((xx, yy)) == road:
                        img.putpixel((x, y), kerb)
                        break
    noise(img, rnd, 500, [hexc('#1c2027', 160), hexc('#15181d', 160)])
    for x in vx:                                      # centre dashes, not through junctions
        for y in range(2, AH - 2):
            if any(abs(y - yy) < w // 2 + 3 for yy in hy) or math.hypot(x - cx, y - cy) < r + 2:
                continue
            if y % 8 < 4:
                blend(img, x, y, mark)
    for y in hy:
        for x in range(2, AW - 2):
            if any(abs(x - xx) < w // 2 + 3 for xx in vx) or math.hypot(x - cx, y - cy) < r + 2:
                continue
            if x % 8 < 4:
                blend(img, x, y, mark)
    disc(img, cx + 0.5, cy + 0.5, 8, 8, hexc('#27323a'))   # the island
    ring(img, cx, cy, 8, kerb)
    ring(img, cx, cy, 14, mark, dash=(3, 3))
    for i in range(5):                                # a zebra crossing
        box(img, 33 + i * 3, 72, 2, 9, hexc('#ffffff', 24))
    for i in range(5):
        box(img, 62, 164 + i * 3, 9, 2, hexc('#ffffff', 24))
    # the blocks: roofs, a park, a car park, a pond, all a shade off the ground
    roof = hexc('#2a323d')
    for (x, y, bw, bh) in ((58, 56, 22, 14), (86, 56, 16, 30), (58, 76, 22, 10), (4, 120, 22, 16), (4, 142, 22, 12),
                           (136, 6, 18, 16), (56, 6, 20, 18), (84, 6, 22, 18), (4, 4, 22, 20)):
        box(img, x + 1, y + 1, bw, bh, hexc('#1b2028', 150))
        box(img, x, y, bw, bh, roof)
        line(img, x + 1, y + bh // 2, x + bw - 2, y + bh // 2, hexc('#313a47'))
    for i in range(4):                                # car park bays
        line(img, 60 + i * 9, 122, 60 + i * 9, 136, mark)
    line(img, 60, 122, 87, 122, mark)
    text(img, 'P', 92, 126, mark)
    disc(img, 76, 150, 14, 6, hexc('#1f3038'))        # the pond in the park
    for (tx, ty) in ((56, 190), (70, 196), (90, 188), (100, 198), (140, 188), (148, 198), (8, 190), (20, 198),
                     (140, 130), (150, 142), (6, 54), (20, 62), (8, 80), (22, 88)):
        disc(img, tx + 0.5, ty + 0.5, 3, 3, hexc('#233a33'))
        blend(img, tx - 1, ty - 1, hexc('#2b473e'))
    # tyre marks from someone's toy car
    tyre = hexc('#0f1114', 120)
    for off in (0, 4):
        ring(img, 40, 104, 14 + off, tyre, math.pi * 0.5, math.pi)
        ring(img, 120, 38, 12 + off, tyre, math.pi, math.pi * 1.5)
    text(img, 'LEAP ST', 62, 92, hexc('#ffffff', 18))
    return img


ARENAS = {
    'nightmat': arena_nightmat, 'slate': arena_slate, 'mousepad': arena_mousepad, 'griptape': arena_griptape,
    'vinyl': arena_vinyl, 'denim': arena_denim, 'starmap': arena_starmap,
    'circuit': arena_circuit, 'arcade': arena_arcade, 'playmat': arena_playmat,
}


def register():
    """Add the tracks to the shared desk tables (so things.arena_sheet and
    things.board can cut them)."""
    import maps
    maps.THEMES.update(DRIFT_THEMES)
    maps.ARENAS.update(ARENAS)
