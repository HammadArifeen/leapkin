"""Leapkin Drift sprites: karts, doodle bugs, shots, pickups and upgrade icons.

Same 1 px sticker style as the rest of Leapkin. Anything that turns (karts,
bugs) is drawn facing right, rotated, and only then given its sticker border,
so the border and the drop shadow stay crisp at every angle.

Usage:  python tools/art/drift.py      (also run by build_assets.py)
Writes leapkin/art/drift/*.png (Godot) and the karts to reddit/leapkin/public/art/drift/.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from PIL import Image  # noqa: E402

import chars  # noqa: E402
from gen_art import C, CLEAR, new, put, rect, shaded_ellipse, stickerize, rgba  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
GODOT = os.path.join(ROOT, 'leapkin', 'art', 'drift')
WEB = os.path.join(ROOT, 'reddit', 'leapkin', 'public', 'art', 'drift')
SH = (45, 22, 5, 90)
KART_DIRS = 16
BUG_DIRS = 8
INK = C['ink']
BUG_RED, BUG_HI, BUG_SH, BUG_DK = rgba('#ff3b30'), rgba('#ffa28a'), rgba('#dc1f2c'), rgba('#3b0a10')


def c(h, a=255):
    return rgba(h, a)


def stick(img):
    return stickerize(img, border=1, shadow=(1, 1), shadow_col=SH)[0]


def rotated(img, deg, size, k=8):
    """Rotate about the centre onto a size x size canvas, RotSprite style:
    blow up k times, rotate without blending, then let each k x k block vote
    for its most common colour. Keeps clean single-pixel lines at any angle."""
    pad = new(size, size)
    pad.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    big = pad.resize((size * k, size * k), Image.NEAREST).rotate(-deg, resample=Image.NEAREST)
    src = big.load()
    out = new(size, size)
    for y in range(size):
        for x in range(size):
            votes = {}
            for yy in range(y * k, y * k + k):
                for xx in range(x * k, x * k + k):
                    col = src[xx, yy]
                    col = col if col[3] >= 128 else CLEAR
                    votes[col] = votes.get(col, 0) + 1
            best = max(votes.items(), key=lambda kv: kv[1])[0]
            # thin features (outline, eyes) shouldn't lose to the body: a
            # colour with at least 40% of the block wins over clear
            if best == CLEAR:
                solid = [kv for kv in votes.items() if kv[0] != CLEAR]
                if solid:
                    top = max(solid, key=lambda kv: kv[1])
                    if top[1] >= k * k * 0.4:
                        best = top[0]
            put(out, x, y, best)
    return out


def trim_alpha(img):
    """Pixels the rotation left half-transparent become fully solid or clear."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else CLEAR
    return img


def wheel(img, x, y):
    rect(img, x, y, 4, 2, c('#3a2c1c'))
    put(img, x + 1, y, c('#6b5a44'))


# ------------------------------------------------------------------ karts

def kart(cid):
    """One kart facing right (top view), 18x14: a darker body in the
    character's colours, black wheels sticking out, and the character's round
    head in the seat looking ahead."""
    cfg = chars.CHARACTERS[cid]
    base, hi, sh, dk = (c(cfg[k]) for k in ('base', 'hi', 'sh', 'dk'))
    img = new(18, 14)
    tyre, tyre_hi = c('#241a10'), c('#5a4a36')
    for (x, y) in ((3, 0), (12, 0), (3, 11), (12, 11)):
        rect(img, x, y, 4, 3, tyre)
        rect(img, x + 1, y + (0 if y == 0 else 2), 2, 1, tyre_hi)
    for x in range(1, 18):
        half = 5 if x < 14 else (4 if x < 16 else 3)
        top, bot = 7 - half, 7 + half - 1
        for y in range(top, bot + 1):
            col = sh
            if y == top + 1:
                col = base
            if y == bot - 1:
                col = dk
            put(img, x, y, col)
        put(img, x, top, dk)
        put(img, x, bot, dk)
    for y in range(2, 12):
        put(img, 0, y, dk)
    for y in range(4, 10):
        put(img, 17, y, dk)
    rect(img, 1, 3, 2, 8, dk)                      # spoiler
    rect(img, 14, 4, 1, 6, c('#bfe8ff'))           # windscreen
    put(img, 14, 4, C['white'])
    shaded_ellipse(img, 8.5, 7.0, 4.2, 4.2, base, hi, sh, spec=C['white'], outline=dk)
    for y in (5, 8):
        rect(img, 10, y, 2, 1, INK)
    return img


def kart_sheet(cid):
    base = kart(cid)
    cell = 25
    out = new(cell * KART_DIRS, cell)
    for i in range(KART_DIRS):
        fr = rotated(base, i * 360 / KART_DIRS, 22)
        fr = stick(fr)
        out.alpha_composite(fr, (i * cell + (cell - fr.width) // 2, (cell - fr.height) // 2))
    return out


# ------------------------------------------------------------------ doodle bug

def bug(frame):
    """A bright red beetle scuttling right, 11x10, legs alternating per frame.
    Red is the danger colour: on the dark tracks it is the one thing
    that reads as "run" at a glance."""
    img = new(11, 10)
    leg = c('#7a121c')
    off = (0, 1) if frame == 0 else (1, 0)
    for i, lx in enumerate((3, 5, 7)):
        o = off[i % 2]
        put(img, lx - o, 0, leg); put(img, lx - o + 1, 1, leg)
        put(img, lx - (1 - o), 9, leg); put(img, lx - (1 - o) + 1, 8, leg)
    shaded_ellipse(img, 4.8, 5.0, 4.4, 3.6, BUG_RED, BUG_HI, BUG_SH, outline=BUG_DK)
    # the split between the wing cases, and two spots
    for x in range(2, 7):
        put(img, x, 5, BUG_SH)
    # head and eyes at the front
    shaded_ellipse(img, 8.7, 5.0, 1.9, 2.2, BUG_DK, c('#5a0e16'), BUG_DK)
    put(img, 9, 4, C['white']); put(img, 9, 6, C['white'])
    return img


def bug_sheet():
    cell = 16
    out = new(cell * BUG_DIRS, cell * 2)
    for f in range(2):
        b = bug(f)
        for i in range(BUG_DIRS):
            fr = stickerize(rotated(b, i * 360 / BUG_DIRS, 14), border=1, shadow=(1, 2),
                            shadow_col=(0, 0, 0, 150), border_col=BUG_DK)[0]
            out.alpha_composite(fr, (i * cell + (cell - fr.width) // 2, f * cell + (cell - fr.height) // 2))
    return out


# ------------------------------------------------------------------ shots and pickups

def pellet(col, hi, sh):
    img = new(4, 4)
    shaded_ellipse(img, 2, 2, 2.1, 2.1, col, hi, sh)
    put(img, 1, 1, C['white'])
    return stick(img)


def gumball():
    img = new(9, 9)
    shaded_ellipse(img, 4.5, 4.5, 4.4, 4.4, C['mint'], c('#d8ffe9'), C['mint_sh'], spec=C['white'], outline=c('#23865c'))
    return stick(img)


def heart():
    """Green: on the dark tracks red means bug, so the
    one-hit-back pickup must never be red."""
    rows = ["..##.##..", ".#######.", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."]
    img = new(9, 8)
    base, hi, sh = c('#5fcf5a'), c('#c4f5a8'), c('#2f9643')
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == '#':
                col = base
                if y >= 4 or x >= 6:
                    col = sh
                if y <= 2 and x <= 3:
                    col = hi
                put(img, x, y, col)
    put(img, 2, 1, C['white']); put(img, 1, 2, C['white'])
    return stick(img)


def gift():
    img = new(12, 12)
    rect(img, 1, 4, 10, 8, C['yel'])
    rect(img, 1, 4, 10, 1, C['yel_hi'])
    rect(img, 1, 10, 10, 2, C['yel_sh'])
    rect(img, 0, 3, 12, 3, C['yel_hi'])
    rect(img, 0, 5, 12, 1, C['yel_sh'])
    rect(img, 5, 3, 2, 9, C['pink'])
    rect(img, 0, 3, 12, 1, C['yel_dk'])
    # bow
    for (x, y) in ((3, 1), (4, 0), (4, 2), (7, 0), (7, 2), (8, 1), (2, 1), (9, 1)):
        put(img, x, y, C['pink'])
    rect(img, 5, 1, 2, 2, C['pink_sh'])
    for y in range(3, 12):
        put(img, 0, y, C['yel_dk']); put(img, 11, y, C['yel_dk'])
    rect(img, 0, 11, 12, 1, C['yel_dk'])
    return stick(img)


def skid():
    """2x2 tyre-mark dab (tinted and faded in game)."""
    img = new(2, 2)
    rect(img, 0, 0, 2, 2, c('#3a2c1c'))
    return img


# ------------------------------------------------------------------ upgrade icons (12x12, no sticker)

def _icon():
    return new(12, 12)


def ico_dots(points, col=None):
    img = _icon()
    for (x, y) in points:
        shaded_ellipse(img, x, y, 1.6, 1.6, col or C['yel'], C['yel_hi'], C['yel_sh'])
    return img


def ico_gumball(r):
    img = _icon()
    shaded_ellipse(img, 6, 6, r, r, C['mint'], c('#d8ffe9'), C['mint_sh'], spec=C['white'], outline=c('#23865c'))
    return img


def ico_bolt(col=None):
    img = _icon()
    pts = [(7, 0), (6, 1), (5, 2), (4, 3), (3, 4), (4, 5), (5, 5), (6, 5), (7, 5), (6, 6), (5, 7), (4, 8), (3, 9), (2, 10), (2, 11),
           (6, 0), (5, 1), (4, 2), (3, 3), (8, 5), (5, 6), (4, 7), (3, 8)]
    for (x, y) in pts:
        put(img, x + 1, y, col or C['yel'])
    for (x, y) in ((7, 0), (8, 5)):
        put(img, x + 1, y, C['yel_dk'])
    return img


def ico_cloud():
    img = _icon()
    shaded_ellipse(img, 4, 4, 3, 2.6, c('#d7dde8'), C['white'], c('#9aa4b8'))
    shaded_ellipse(img, 7.5, 3.5, 3, 2.8, c('#d7dde8'), C['white'], c('#9aa4b8'))
    for (x, y) in ((6, 7), (5, 8), (6, 8), (5, 9), (4, 10), (4, 11)):
        put(img, x, y, C['yel'])
    return img


def ico_boom(r):
    img = _icon()
    for i in range(16):
        a = i * math.tau / 16
        rr = r if i % 2 == 0 else r * 0.55
        for t in range(0, int(rr * 2) + 1):
            x = 6 + math.cos(a) * t / 2
            y = 6 + math.sin(a) * t / 2
            put(img, int(round(x)), int(round(y)), C['orange'] if t > rr else C['yel'])
    shaded_ellipse(img, 6, 6, r * 0.45, r * 0.45, C['yel_hi'], C['white'], C['yel'])
    return img


def ico_heart():
    h = heart()
    img = _icon()
    img.alpha_composite(h.crop((0, 0, min(12, h.width), min(12, h.height))), (0, 0))
    return img


def ico_flame():
    img = _icon()
    rows = ["....#.....", "...##.....", "...###....", "..####....", "..#####...", ".######...", ".#######..", ".#######..", "..#####...", "...###...."]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == '#':
                col = C['orange'] if y < 6 else C['yel']
                if 6 <= y and 3 <= x <= 5:
                    col = C['yel_hi']
                put(img, x + 1, y + 1, col)
    return img


def ico_shield():
    img = _icon()
    for y in range(11):
        w = 9 if y < 6 else 9 - (y - 5) * 2
        x0 = 6 - w // 2 - 1
        for x in range(x0, x0 + w):
            edge = x == x0 or x == x0 + w - 1 or y == 0 or y == 10
            put(img, x + 1, y, c('#2f6fd0') if edge else c('#7fb2ff'))
    put(img, 4, 2, C['white']); put(img, 4, 3, C['white'])
    return img


def ico_wheel():
    img = _icon()
    for i in range(40):
        a = i * math.tau / 40
        put(img, int(round(6 + math.cos(a) * 4.6)), int(round(6 + math.sin(a) * 4.6)), INK)
    for t in range(-4, 5):
        put(img, 6 + t, 6, INK)
    for t in range(0, 5):
        put(img, 6, 6 + t, INK)
    rect(img, 5, 5, 3, 3, C['red'])
    return img


def ico_clover():
    img = _icon()
    for (cx, cy) in ((4, 4), (8, 4), (4, 8), (8, 8)):
        shaded_ellipse(img, cx, cy, 2.3, 2.3, c('#5fe39c'), c('#d8ffe9'), c('#2f9b5c'))
    put(img, 6, 6, c('#2f9b5c'))
    for (x, y) in ((7, 9), (8, 10), (9, 11)):
        put(img, x, y, c('#2f9b5c'))
    return img


def ico_crit():
    img = _icon()   # crit shots are blue in game
    shaded_ellipse(img, 6, 6, 1.6, 1.6, c('#1d9bf0'), c('#a8dcff'), c('#0f6bb0'))
    for (x, y) in ((6, 1), (6, 2), (6, 10), (6, 11), (1, 6), (2, 6), (10, 6), (11, 6)):
        put(img, x, y, C['yel'])
    return img


ICONS = {
    'shot': lambda: ico_dots([(2, 6), (6, 6), (10, 6)]),
    'twin': lambda: ico_dots([(4, 4), (8, 8)]),
    'quad': lambda: ico_dots([(6, 2), (2, 6), (10, 6), (6, 10)]),
    'crit': ico_crit,
    'orb': lambda: ico_gumball(3.4),
    'orb_big': lambda: ico_gumball(5.4),
    'zap': ico_bolt,
    'storm': ico_cloud,
    'boom': lambda: ico_boom(4.0),
    'boom_big': lambda: ico_boom(6.0),
    'heart': ico_heart,
    'boost': ico_flame,
    'shield': ico_shield,
    'wheel': ico_wheel,
    'clover': ico_clover,
}


def icon_sheet():
    names = list(ICONS)
    out = new(12 * len(names), 12)
    for i, n in enumerate(names):
        out.alpha_composite(ICONS[n](), (i * 12, 0))
    return out, names


# ------------------------------------------------------------------ build

def save(img, rel, web=False):
    for base in ([GODOT, WEB] if web else [GODOT]):
        p = os.path.join(base, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        img.save(p)


def main():
    for cid in chars.ORDER:
        save(kart_sheet(cid), f'kart_{cid}.png', web=True)
    save(bug_sheet(), 'bug.png')
    save(pellet(C['yel'], C['yel_hi'], C['yel_sh']), 'shot.png')
    save(pellet(c('#1d9bf0'), c('#a8dcff'), c('#0f6bb0')), 'shot_crit.png')   # blue: red is for bugs
    save(gumball(), 'orb.png')
    save(heart(), 'heart.png', web=True)
    save(gift(), 'gift.png', web=True)
    save(skid(), 'skid.png')
    sheet, names = icon_sheet()
    save(sheet, 'icons.png')
    # the tracks, cut like the hop desks and saved beside them
    import drift_maps
    import things
    drift_maps.register()
    maps_dir = os.path.join(ROOT, 'leapkin', 'art', 'maps')
    for m in drift_maps.DRIFT_ORDER:
        things.arena_sheet(m).save(os.path.join(maps_dir, f'{m}.png'))
        things.board(m, 64, 64).save(os.path.join(maps_dir, f'{m}_board.png'))
    print('drift tracks:', ' '.join(drift_maps.DRIFT_ORDER))
    print('drift icons:', ' '.join(names))


if __name__ == '__main__':
    main()
