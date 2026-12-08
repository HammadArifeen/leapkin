"""Leapkin characters: nine bean-folk drawn as 1 px pixel stickers.

Each character is a sheet of 24x24 frames:
  row 0  idle    8 frames  (breathe, blink, personality beat)
  row 1  picked 12 frames  (crouch, launch, spin, land, grin) - CSS adds the vertical hop
  row 2  game    8 frames  [idle, blink, hop, land, look, hit, walk1, walk2]
"""

from gen_art import C, CLEAR, new, put, rect, shaded_ellipse, stickerize, rgba

FRAME = 24
BASE = 21  # drawing canvas before the sticker border (21 + 2*1 border + 1 shadow = 24)
SHADOW = (45, 22, 5, 90)

CHARACTERS = {
    'leapkin': dict(name='Leapkin', base='#ffc93c', hi='#fff09a', sh='#f2961f', dk='#c9650f', feet='#f2961f', feature='sprout'),
    'puff': dict(name='Puff', base='#ff8fc0', hi='#ffd6ea', sh='#e0569a', dk='#b03a78', feet='#e0569a', feature='cloud'),
    'volt': dict(name='Volt', base='#7ef0b0', hi='#d8ffe9', sh='#3fbf86', dk='#23865c', feet='#3fbf86', feature='bolt'),
    'mochi': dict(name='Mochi', base='#fff3e6', hi='#ffffff', sh='#ead2bd', dk='#b59276', feet='#ead2bd', feature='ears'),
    'duke': dict(name='Duke', base='#6d6fe0', hi='#a9abff', sh='#4a4cb8', dk='#2e3080', feet='#4a4cb8', feature='crown'),
    'ember': dict(name='Ember', base='#ff8a3d', hi='#ffd08a', sh='#e0561f', dk='#a83a12', feet='#e0561f', feature='flame'),
    # One earned in each mode: a paper-hat folder (hop), a helmeted racer (drift), an ink-blot ninja (brawl).
    'kami': dict(name='Kami', base='#6fd0ff', hi='#d4f3ff', sh='#2f9fe0', dk='#1b6aa8', feet='#2f9fe0', feature='paperhat'),
    'turbo': dict(name='Turbo', base='#f2473f', hi='#ff9a8a', sh='#c22a30', dk='#8a1a24', feet='#c22a30', feature='helmet'),
    'inky': dict(name='Inky', base='#4a4560', hi='#8d86a8', sh='#2f2b42', dk='#1b1828', feet='#2f2b42', feature='ninja',
                 face='#fff3e6'),
}
ORDER = ['leapkin', 'puff', 'volt', 'mochi', 'duke', 'ember', 'kami', 'turbo', 'inky']

INK = C['ink']
WHITE = C['white']
COR = C['coral']


def _c(h):
    return rgba(h)


def pose(rx=6.0, ry=6.5, eyes='open', look=(0, 0), mouth='smile', lean=0, beat=0, feet_dx=(0, 0), dy=0, side=0):
    return dict(rx=rx, ry=ry, eyes=eyes, look=look, mouth=mouth, lean=lean, beat=beat, feet_dx=feet_dx, dy=dy, side=side)


def draw(cid, p):
    """Draw one character pose on a 21x21 canvas, then stickerize to 24x24."""
    cfg = CHARACTERS[cid]
    base, hi, sh, dk, feetc = (_c(cfg[k]) for k in ('base', 'hi', 'sh', 'dk', 'feet'))
    # Eyelids and mouth are ink, or a light colour on a dark body.
    face = _c(cfg['face']) if cfg.get('face') else INK
    img = new(BASE, BASE)
    cx = 10.5 + p['lean'] * 0.5
    ground = 20 + p['dy']
    rx, ry = p['rx'], p['ry']
    cy = ground - 1.5 - ry
    # feet (behind body edge, in front visually by being drawn after body bottom rows)
    shaded_ellipse(img, cx, cy, rx, ry, base, hi, sh, spec=WHITE if rx >= 4 else None, outline=dk)
    spread = max(1, round(rx * 0.55))
    for i, fx in enumerate((cx - spread, cx + spread)):
        fx = int(round(fx)) + p['feet_dx'][i]
        rect(img, fx - 1, int(ground) - 2, 3, 2, feetc)
        rect(img, fx - 1, int(ground) - 1, 3, 1, dk)
    top = int(round(cy - ry))
    _feature(img, cfg['feature'], cx, top, p, cfg)
    # face
    ey = int(round(cy - ry * 0.1))
    side = p['side']  # -1/+1 when turned for the spin (one eye visible)
    eye_xs = (int(round(cx - 2.5)), int(round(cx + 2.5)))
    if side:
        eye_xs = (int(round(cx + side * 1.5)),)
    lx, ly = p['look']
    for ex in eye_xs:
        e = p['eyes']
        if e == 'open':
            rect(img, ex - 1, ey - 1, 2, 3, WHITE)
            px = ex - 1 + (1 if lx > 0 else 0)
            py = ey - 1 + (1 if ly > 0 else 0) + (0 if ly < 0 else 0)
            rect(img, px, py + (1 if ly >= 0 else 0), 1, 2 if ly >= 0 else 2, INK)
        elif e == 'blink':
            rect(img, ex - 1, ey + 1, 2, 1, face)
        elif e == 'happy':
            put(img, ex - 1, ey + 1, face); put(img, ex, ey, face); put(img, ex + 1, ey + 1, face)
        elif e == 'x':
            put(img, ex - 1, ey - 1, face); put(img, ex + 1, ey - 1, face)
            put(img, ex, ey, face)
            put(img, ex - 1, ey + 1, face); put(img, ex + 1, ey + 1, face)
        elif e == 'wide':
            rect(img, ex - 1, ey - 1, 3, 3, WHITE)
            put(img, ex, ey, INK)
    if not side:
        put(img, eye_xs[0] - 2, ey + 2, COR)
        put(img, eye_xs[1] + 2, ey + 2, COR)
    mx = int(round(cx)) + (side if side else 0)
    my = ey + 3
    m = p['mouth']
    if m == 'smile':
        put(img, mx - 1, my, face); put(img, mx, my, face)
    elif m == 'open':
        rect(img, mx - 1, my, 2, 2, face); put(img, mx - 1, my + 1, COR)
    elif m == 'grin':
        put(img, mx - 2, my, face); rect(img, mx - 1, my + 1, 2, 1, face); put(img, mx + 1, my, face)
    elif m == 'o':
        put(img, mx - 1, my, face); put(img, mx, my, face); put(img, mx - 1, my + 1, face); put(img, mx, my + 1, face)
    elif m == 'flat':
        rect(img, mx - 1, my, 3, 1, face)
    out, _ = stickerize(img, border=1, shadow=(1, 1), shadow_col=SHADOW)
    return out


def _feature(img, kind, cx, top, p, cfg):
    beat = p['beat']
    lean = p['lean']
    x0 = int(round(cx))
    if kind == 'sprout':
        stem = [(x0, top - 1), (x0, top - 2), (x0 + (lean > 0) - (lean < 0), top - 3)]
        for (x, y) in stem:
            put(img, x, y, _c('#3fbf86'))
        bx, by = stem[-1][0] + (beat if beat else 0), top - 4 - (1 if beat else 0)
        shaded_ellipse(img, bx + 0.5, by + 0.5, 1.6, 1.6, C['mint'], WHITE, C['mint_sh'])
        put(img, bx - 2, by + 1, _c('#3fbf86')); put(img, bx - 1, by + 1, _c('#7ef0b0'))  # leaf
    elif kind == 'cloud':
        rise = 1 if beat else 0
        for (dx, dy, r) in ((-2, -1, 1.6), (0, -2, 2.0), (2, -1, 1.6)):
            shaded_ellipse(img, x0 + dx + 0.5, top + dy - rise + 0.5, r, r * 0.9, WHITE, WHITE, _c('#ffd6ea'))
        if beat:
            put(img, x0 + 4, top - 5, _c('#ffd6ea'))
    elif kind == 'bolt':
        col, dark = _c('#ffe14d'), _c('#c99a12')
        pts = [(x0, top - 1), (x0 + 1, top - 2), (x0, top - 3), (x0 + 1, top - 4), (x0 + 2, top - 5)]
        for i, (x, y) in enumerate(pts):
            put(img, x, y, col if i % 2 == 0 else dark)
        if beat:
            sx, sy = pts[-1]
            for (dx, dy) in ((1, 0), (-1, 0), (0, -1), (2, 1), (-2, -1)):
                put(img, sx + dx, sy + dy, C['spark'] if abs(dx) < 2 else WHITE)
    elif kind == 'ears':
        dk = _c(cfg['dk']); base = _c(cfg['base']); pk = _c('#ffb3cf')
        wob = 1 if beat else 0
        for sgn in (-1, 1):
            ex = x0 + sgn * 3 + (sgn * wob)
            rect(img, ex - 1, top - 2, 2, 3, base)
            put(img, ex - 1, top - 2, dk); put(img, ex, top - 2, dk)
            put(img, ex - (1 if sgn < 0 else 0), top - 1, pk)
    elif kind == 'crown':
        gold, gsh, gem = C['yel'], C['yel_dk'], C['pink']
        tilt = 1 if beat else 0
        bx = x0 - 2 + tilt
        rect(img, bx, top - 2, 5, 2, gold)
        rect(img, bx, top - 1, 5, 1, gsh)
        for i in (0, 2, 4):
            put(img, bx + i, top - 3, gold)
        put(img, bx + 2, top - 2, gem)
        if beat:
            put(img, bx + 4, top - 4, WHITE)
    elif kind in ('paperhat', 'helmet', 'ninja'):
        _feature_more(img, kind, cx, top, p, cfg)
    elif kind == 'flame':
        big = 1 if beat else 0
        red, org, yel = C['red'], C['orange'], C['yel_hi']
        rect(img, x0 - 1, top - 2, 3, 2, red)
        rect(img, x0 - 1, top - 3 - big, 2, 1 + big, org)
        put(img, x0, top - 4 - big, org)
        put(img, x0, top - 2, yel)
        if big:
            put(img, x0 + 1, top - 5 - big, red)
            put(img, x0 - 1, top - 4 - big, yel)


def _body_row(img, y):
    """x range (inclusive) of the body's pixels on row y, or None."""
    xs = [x for x in range(img.width) if 0 <= y < img.height and img.getpixel((x, y))[3] > 0]
    return (min(xs), max(xs)) if xs else None


def _feature_more(img, kind, cx, top, p, cfg):
    beat = p['beat']
    lean = p['lean']
    x0 = int(round(cx))
    dk = _c(cfg['dk'])
    if kind == 'paperhat':
        # A folded paper hat: a wide triangle with a brim, tipping on the beat.
        paper_c, fold, edge = _c('#ff7a59'), _c('#ffb9a3'), _c('#c9482c')
        tip = (1 if beat else 0) + (1 if lean > 0 else -1 if lean < 0 else 0)
        rect(img, x0 - 4, top, 9, 1, edge)                      # brim
        rect(img, x0 - 3, top, 3, 1, fold)
        for i, half in enumerate((3, 2, 1, 0)):
            y = top - 1 - i
            shift = tip if i >= 2 else 0
            for x in range(x0 - half + shift, x0 + half + 1 + shift):
                put(img, x, y, fold if x < x0 + shift else paper_c)
            put(img, x0 + half + shift, y, edge)
        if beat:
            put(img, x0 + 4, top - 4, WHITE)
    elif kind == 'helmet':
        # A racing helmet over the top of the head, with a stripe and a spoiler on top.
        shell, shell_sh, stripe, rim = _c('#f4f6fb'), _c('#c9d2e6'), _c('#ffc93c'), _c('#26304f')
        rows = max(3, int(round(p['ry'] * 0.55)))
        for i in range(rows):
            y = top + i
            span = _body_row(img, y)
            if not span:
                continue
            a, b = span
            for x in range(a + 1, b):
                col = shell if x < x0 + 2 else shell_sh
                if x0 - 1 <= x <= x0:
                    col = stripe
                if i == rows - 1:
                    col = rim
                put(img, x, y, col)
        up = 1 if beat else 0                                    # the spoiler pops up on the beat
        rect(img, x0 - 1, top - 1 - up, 2, 1 + up, rim)          # post
        rect(img, x0 - 3, top - 2 - up, 6, 1, stripe)            # wing
        put(img, x0 - 4, top - 2 - up, rim); put(img, x0 + 3, top - 2 - up, rim)
        if beat:
            put(img, x0 - 4, top - 2, WHITE); put(img, x0 - 5, top - 1, shell_sh)   # a puff of speed
    elif kind == 'ninja':
        # A headband across the brow with two tails off one side that flick on the beat.
        band, band_sh = _c('#ffc93c'), _c('#f2961f')
        y = top + max(2, int(round(p['ry'] * 0.3)))
        span = _body_row(img, y)
        if span:
            a, b = span
            for x in range(a, b + 1):
                put(img, x, y, band if x < b - 1 else band_sh)
            b = min(b, img.width - 4)
            put(img, b + 1, y, band_sh)                          # the knot
            if beat:                                             # tails flick up
                rect(img, b + 2, y - 1, 2, 1, band); put(img, b + 3, y - 2, band)
                rect(img, b + 2, y, 2, 1, band_sh)
            else:
                rect(img, b + 2, y, 2, 1, band); put(img, b + 3, y - 1, band)
                rect(img, b + 2, y + 1, 1, 2, band_sh); put(img, b + 3, y + 2, band_sh)


def idle_poses():
    return [
        pose(),
        pose(rx=6.2, ry=6.3),
        pose(rx=6.4, ry=6.1),
        pose(rx=6.2, ry=6.3),
        pose(eyes='blink'),
        pose(),
        pose(beat=1, mouth='grin', rx=6.3, ry=6.2),
        pose(beat=1, mouth='open', eyes='happy'),
    ]


def picked_poses():
    return [
        pose(rx=6.8, ry=5.6, eyes='happy'),
        pose(rx=7.4, ry=5.0, eyes='happy', mouth='grin'),
        pose(rx=5.0, ry=7.6, eyes='wide', mouth='o'),
        pose(rx=4.2, ry=7.2, eyes='open', mouth='o', side=1),
        pose(rx=2.6, ry=7.0, eyes='open', mouth='flat', side=1),
        pose(rx=4.2, ry=7.2, eyes='open', mouth='o', side=-1),
        pose(rx=6.0, ry=7.0, eyes='happy', mouth='open', beat=1),
        pose(rx=6.0, ry=7.0, eyes='happy', mouth='grin', beat=1),
        pose(rx=5.4, ry=7.2, eyes='open', mouth='open'),
        pose(rx=7.6, ry=5.0, eyes='happy', mouth='grin'),
        pose(rx=6.4, ry=6.1, eyes='happy', mouth='grin', beat=1),
        pose(eyes='happy', mouth='grin', beat=1),
    ]


def game_poses():
    return [
        pose(),
        pose(eyes='blink'),
        pose(rx=5.0, ry=7.6, mouth='o'),
        pose(rx=7.6, ry=5.0, eyes='happy'),
        pose(eyes='wide', mouth='o', look=(1, 0)),
        pose(eyes='x', mouth='open', rx=6.6, ry=6.0),
        pose(lean=-1, feet_dx=(-1, 1)),
        pose(lean=1, feet_dx=(1, -1)),
    ]


def sheet(cid):
    rows = [idle_poses(), picked_poses(), game_poses()]
    out = new(FRAME * 12, FRAME * 3)
    for r, poses in enumerate(rows):
        for i, p in enumerate(poses):
            fr = draw(cid, p)
            out.alpha_composite(fr, (i * FRAME + (FRAME - fr.width) // 2, r * FRAME + (FRAME - fr.height)))
    return out


def silhouette(img):
    """Locked-character silhouette: solid ink, keeping the sticker border."""
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a > 200 and (r, g, b) != (255, 255, 255):
                px[x, y] = (58, 44, 30, 255)
    return out
