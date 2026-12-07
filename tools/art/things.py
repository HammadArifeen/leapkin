"""Leapkin hazards, pickups, effects, decor, maps and UI pieces (1 px stickers)."""

import math
import random

from gen_art import C, CLEAR, new, put, rect, shaded_ellipse, stickerize, rgba, paste, text, FONT

SH = (45, 22, 5, 90)


def c(h, a=255):
    return rgba(h, a)


def stick(img, shadow=(1, 1)):
    return stickerize(img, border=1, shadow=shadow, shadow_col=SH)[0]


def strip(frames):
    w = max(f.width for f in frames)
    h = max(f.height for f in frames)
    out = new(w * len(frames), h)
    for i, f in enumerate(frames):
        out.alpha_composite(f, (i * w + (w - f.width) // 2, (h - f.height) // 2))
    return out


# ------------------------------------------------------------------ pickups

def gem_frame(frame):
    rows = [3, 5, 7, 7, 5, 3, 1]
    img = new(7, len(rows))
    for y, w in enumerate(rows):
        x0 = (7 - w) // 2
        for x in range(x0, x0 + w):
            col = C['pink']
            if y <= 2 and x <= 3:
                col = C['pink_hi']
            elif x >= 4 or y >= 4:
                col = C['pink_sh']
            put(img, x, y, col)
    gl = [(2, 1), (3, 2), (4, 3), None][frame % 4]
    if gl:
        put(img, gl[0], gl[1], C['white'])
    return stick(img)


def gem():
    return strip([gem_frame(i) for i in range(4)])


# ------------------------------------------------------------------ hazards

def bomb_frame(frame, flash):
    img = new(13, 13)
    body = (C['red'], C['red_hi'], C['red_sh']) if flash else (C['navy'], C['navy_hi'], C['navy_sh'])
    shaded_ellipse(img, 5.5, 7.5, 5, 5, *body, spec=C['white'], outline=c('#10142a') if not flash else c('#7a1720'))
    rect(img, 7, 1, 3, 2, c('#10142a'))
    put(img, 9, 0, C['brown']); put(img, 10, 0, C['brown'])
    sx, sy = 11, 0
    spark = [(0, 0), (1, 0), (0, 1)] if frame % 2 == 0 else [(0, 0), (1, 1), (-1, 0)]
    for dx, dy in spark:
        put(img, sx + dx, sy + dy, C['spark'] if (dx or dy) else C['white'])
    return stick(img)


def bomb():
    return strip([bomb_frame(0, False), bomb_frame(1, False), bomb_frame(0, True), bomb_frame(1, True)])


def gumball(kind):
    img = new(10, 10)
    if kind == 'grenade':
        shaded_ellipse(img, 5, 5, 4.6, 4.6, C['coral'], c('#ffc2a8'), c('#d4502f'), spec=C['white'], outline=c('#9c3418'))
        for x in range(2, 8):
            put(img, x, 5, C['cream'])
    else:  # splitter: beach-ball segments
        shaded_ellipse(img, 5, 5, 4.6, 4.6, C['yel'], C['yel_hi'], C['yel_sh'], spec=C['white'], outline=C['yel_dk'])
        for y in range(10):
            for x in range(10):
                px = img.getpixel((x, y))
                if px[3] and px[:3] not in ((255, 255, 255),) and abs(x - y) <= 1:
                    put(img, x, y, C['red'])
                if px[3] and px[:3] not in ((255, 255, 255),) and abs((9 - x) - y) <= 0:
                    put(img, x, y, C['mint'])
    return stick(img)


def shooter():
    img = new(12, 12)
    navy, hi, sh, dk = C['navy'], C['navy_hi'], C['navy_sh'], c('#10142a')
    rect(img, 1, 1, 10, 10, navy)
    rect(img, 1, 1, 10, 1, hi)
    rect(img, 1, 1, 1, 10, hi)
    rect(img, 1, 10, 10, 1, sh)
    rect(img, 10, 1, 1, 10, sh)
    for (x, y) in ((1, 1), (10, 1), (1, 10), (10, 10)):
        put(img, x, y, CLEAR)
    for x in range(2, 10):
        put(img, x, 0, dk); put(img, x, 11, dk)
    for y in range(2, 10):
        put(img, 0, y, dk); put(img, 11, y, dk)
    put(img, 1, 1, dk); put(img, 10, 1, dk); put(img, 1, 10, dk); put(img, 10, 10, dk)
    shaded_ellipse(img, 6, 6, 2.6, 2.6, C['red'], C['red_hi'], C['red_sh'])
    put(img, 5, 5, C['white'])
    return stick(img)


def bullet():
    img = new(5, 5)
    shaded_ellipse(img, 2.5, 2.5, 2.4, 2.4, C['red'], C['red_hi'], C['red_sh'])
    put(img, 1, 1, C['white'])
    return stick(img)


def emitter():
    """Tape dispenser nub that sits at the laser's ends."""
    img = new(8, 8)
    shaded_ellipse(img, 4, 4, 3.6, 3.6, C['navy'], C['navy_hi'], C['navy_sh'], outline=c('#10142a'))
    rect(img, 3, 3, 2, 2, C['red'])
    return stick(img)


def tape_tile():
    """Line2D tile texture (texture_mode tile): diagonal red/cream hazard tape.
    8x8 so WebGL1 can repeat it without Godot resampling it to a power of two."""
    img = new(8, 8)
    for y in range(8):
        for x in range(8):
            stripe = ((x + y) // 2) % 2 == 0
            col = C['red'] if stripe else C['cream']
            if y == 0:
                col = C['red_sh']
            if y == 7:
                col = C['red_sh'] if stripe else c('#c9a98a')
            put(img, x, y, col)
    return img


def pinwheel(silhouette=False):
    """Smash ball, redrawn as a paper pinwheel: four folded blades on a brass pin."""
    img = new(15, 15)
    cx = cy = 7
    blades = [(C['red'], C['red_sh']), (C['yel'], C['yel_sh']), (C['pink'], C['pink_sh']), (C['mint'], C['mint_sh'])]
    for y in range(15):
        for x in range(15):
            dx, dy = x + 0.5 - (cx + 0.5), y + 0.5 - (cy + 0.5)
            r2 = dx * dx + dy * dy
            if r2 > 7.2 * 7.2:
                continue
            ang = (math.atan2(dy, dx) + 2 * math.pi) % (2 * math.pi)
            quad = int(ang // (math.pi / 2))
            a = ang - quad * (math.pi / 2)
            # each blade is a sector that narrows toward the tip
            limit = math.pi / 2 * (0.78 - 0.035 * math.sqrt(r2))
            if a > limit:
                continue
            base, dark = blades[quad]
            col = dark if a < math.pi / 2 * 0.16 or a > limit - 0.2 else base
            put(img, x, y, C['white'] if silhouette else col)
    for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (0, -1)):
        put(img, cx + dx, cy + dy, C['white'] if silhouette else C['yel_dk'])
    put(img, cx, cy, C['white'] if silhouette else C['spark'])
    return stick(img)


def dash_tile(col):
    img = new(4, 1)
    put(img, 0, 0, col); put(img, 1, 0, col)
    return img


def ruler(length=320, h=8):
    """The log, redrawn as a wooden ruler sliding across the desk."""
    img = new(length, h)
    wood, light, dark, edge = c('#f2c46d'), c('#ffe0a0'), c('#d49a3a'), c('#8a5a2b')
    for y in range(h):
        for x in range(length):
            col = wood
            if y == 1:
                col = light
            if y >= h - 2:
                col = dark
            if y == 0 or y == h - 1 or x == 0 or x == length - 1:
                col = edge
            put(img, x, y, col)
    for x in range(4, length - 3, 4):
        th = 3 if x % 16 == 0 else 2 if x % 8 == 0 else 1
        for t in range(th):
            put(img, x, 1 + t, edge)
    for x in range(16, length - 8, 32):
        n = str((x // 32) % 10)
        g = FONT[n]
        for gy in range(0, 7, 2):
            pass
        put(img, x + 2, 5, edge)
    return img


def star_burst():
    img = new(11, 11)
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 5 if i % 2 == 0 else 2.2
        pts.append((5 + r * math.cos(a), 5 + r * math.sin(a)))
    for y in range(11):
        for x in range(11):
            if _in_poly(x + 0.5, y + 0.5, pts):
                put(img, x, y, C['yel'] if y < 6 else C['yel_sh'])
    put(img, 4, 4, C['white'])
    return stick(img)


def _in_poly(x, y, pts):
    inside = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def warn_arrow():
    """Edge warning: red sticker arrow pointing right with a white bang."""
    img = new(13, 13)
    for y in range(13):
        half = 6 - abs(6 - y)
        for x in range(2, 2 + half + 4):
            put(img, x, y, C['red'] if y < 7 else C['red_sh'])
    for y in (3, 4, 5, 6):
        put(img, 6, y, C['white'])
    put(img, 6, 8, C['white'])
    return stick(img)


def shadow_blob(w=10, h=4):
    img = new(w, h)
    for y in range(h):
        for x in range(w):
            nx = (x + 0.5 - w / 2) / (w / 2)
            ny = (y + 0.5 - h / 2) / (h / 2)
            if nx * nx + ny * ny <= 1:
                put(img, x, y, (45, 22, 5, 255))
    return img


def confetti():
    img = new(4, 3)
    rect(img, 0, 0, 4, 2, C['white'])
    rect(img, 0, 2, 4, 1, c('#d8d0c4'))
    return img


def puff():
    img = new(7, 7)
    shaded_ellipse(img, 3.5, 3.5, 3.2, 3.2, C['white'], C['white'], c('#e6dccd'))
    return img


# ------------------------------------------------------------------ new enemies

def snipper(closed):
    img = new(18, 11)
    blade, bhi, bdk = c('#d7dde8'), C['white'], c('#7d8799')
    # blades pointing right from pivot (6,5)
    spread = 0 if closed else 2
    for i in range(10):
        x = 7 + i
        t = 1 if i < 7 else 0
        for s in (-1, 1):
            y = 5 + s * max(0, spread - i // 4) + (0 if s < 0 else 0)
            put(img, x, y + (0 if s < 0 else 0) - (1 if s < 0 else 0) * 0, blade)
            if t:
                put(img, x, y + s, bdk if s > 0 else bhi)
    put(img, 6, 5, c('#4a5266'))
    # handles (loops)
    for (hx, hy) in ((3, 2), (3, 8)):
        shaded_ellipse(img, hx, hy + (0 if closed else (-1 if hy < 5 else 1)), 2.6, 2.1, C['red'], C['red_hi'], C['red_sh'])
        put(img, hx, hy + (0 if closed else (-1 if hy < 5 else 1)), CLEAR)
    return stick(img)


def pushpin(squash):
    img = new(11, 13)
    if squash:
        shaded_ellipse(img, 5.5, 8, 5, 3, C['red'], C['red_hi'], C['red_sh'], spec=C['white'], outline=c('#7a1720'))
        rect(img, 4, 10, 3, 2, c('#5e6a80'))
    else:
        shaded_ellipse(img, 5.5, 4, 4, 3.6, C['red'], C['red_hi'], C['red_sh'], spec=C['white'], outline=c('#7a1720'))
        rect(img, 4, 7, 3, 2, C['red_sh'])
        for y in range(9, 13):
            put(img, 5, y, c('#9aa4b8'))
        put(img, 5, 12, c('#5e6a80'))
    return stick(img)


def gloop(frame):
    img = new(14, 11)
    rx = [6.2, 6.6, 5.8][frame % 3]
    ry = [4.4, 4.0, 4.8][frame % 3]
    shaded_ellipse(img, 7, 10.5 - ry, rx, ry, c('#9be35a'), c('#dcffb0'), c('#5cae2e'), spec=C['white'], outline=c('#3a7a1a'))
    ey = int(10.5 - ry * 1.1)
    for ex in (5, 9):
        rect(img, ex, ey, 1, 2, C['ink'])
    put(img, 7, ey + 3, C['ink'])
    return stick(img)


def glue_puddle():
    img = new(16, 8)
    for y in range(8):
        for x in range(16):
            nx = (x + 0.5 - 8) / 8
            ny = (y + 0.5 - 4) / 4
            d = nx * nx + ny * ny
            if d <= 1:
                put(img, x, y, c('#c8f59a', 170) if d > 0.55 else c('#e6ffd0', 150))
    put(img, 5, 2, c('#ffffff', 200)); put(img, 6, 2, c('#ffffff', 200))
    return img


# ------------------------------------------------------------------ maps

from maps import ARENAS, THEMES, MAP_ORDER, AW, AH  # noqa: E402,F401  (the desks live in maps.py)


def Image_fill(w, h, col):
    from PIL import Image
    return Image.new('RGBA', (w, h), col)


def board(theme, w, h):
    t = THEMES[theme]
    img = Image_fill(w, h, c(t['board']))
    for y in range(2, h, 7):
        for x in range(2 + (y // 7 % 2) * 3, w, 7):
            put(img, x, y, c(t['dot']))
    return img


def arena_sheet(theme):
    """The arena as a sticker sheet: theme floor, 1 px white die-cut edge, soft shadow."""
    a = ARENAS[theme]()
    for (x, y) in ((0, 0), (AW - 1, 0), (0, AH - 1), (AW - 1, AH - 1)):
        put(a, x, y, CLEAR)
    return stickerize(a, border=1, shadow=(2, 3), shadow_col=(45, 22, 5, 70))[0]


def arena_thumb(theme, k=4):
    """A small sticker of the desk (1/k size) for the start screen and feed card."""
    from PIL import Image
    t = ARENAS[theme]().resize((AW // k, AH // k), Image.BOX)
    for (x, y) in ((0, 0), (t.width - 1, 0), (0, t.height - 1), (t.width - 1, t.height - 1)):
        put(t, x, y, CLEAR)
    return stickerize(t, border=1, shadow=(1, 1), shadow_col=SH)[0]


# ------------------------------------------------------------------ decor

def decor_set():
    out = {}
    # paperclip
    img = new(6, 15)
    col = c('#aeb7c6')
    for y in range(1, 14):
        put(img, 0, y, col); put(img, 5, y, col)
    for y in range(3, 12):
        put(img, 2, y, col)
    for x in range(1, 5):
        put(img, x, 0, col); put(img, x, 14, col)
    put(img, 3, 12, col); put(img, 4, 2, col)
    out['paperclip'] = stick(img)
    # eraser
    img = new(14, 7)
    rect(img, 0, 0, 7, 7, c('#ff9ec4')); rect(img, 7, 0, 7, 7, c('#7fb2ff'))
    rect(img, 0, 5, 7, 2, c('#e0709f')); rect(img, 7, 5, 7, 2, c('#5a8ee0'))
    rect(img, 0, 0, 14, 1, C['white'])
    out['eraser'] = stick(img)
    # star sticker
    out['star'] = star_burst()
    # button
    img = new(9, 9)
    shaded_ellipse(img, 4.5, 4.5, 4.2, 4.2, c('#ff7a59'), c('#ffb39e'), c('#d4502f'))
    for (x, y) in ((3, 3), (5, 3), (3, 5), (5, 5)):
        put(img, x, y, c('#9c3418'))
    out['button'] = stick(img)
    # washi strip
    img = new(22, 6)
    for y in range(6):
        for x in range(22):
            put(img, x, y, c('#7ed6c8', 220) if (x // 3) % 2 == 0 else c('#ffffff', 220))
    for y in range(6):
        if y % 2:
            put(img, 0, y, CLEAR); put(img, 21, y, CLEAR)
    out['washi'] = img
    # heart
    img = new(9, 8)
    rows = [" ## ## ", "#######", "#######", " ##### ", "  ###  ", "   #   "]
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == '#':
                put(img, x + 1, y + 1, C['pink'] if y < 3 else C['pink_sh'])
    put(img, 2, 2, C['white'])
    out['heart'] = stick(img)
    # smiley
    img = new(11, 11)
    shaded_ellipse(img, 5.5, 5.5, 5, 5, C['yel'], C['yel_hi'], C['yel_sh'], outline=C['yel_dk'])
    put(img, 4, 4, C['ink']); put(img, 7, 4, C['ink'])
    put(img, 3, 7, C['ink']); put(img, 4, 8, C['ink']); put(img, 5, 8, C['ink']); put(img, 6, 8, C['ink']); put(img, 7, 7, C['ink'])
    out['smiley'] = stick(img)
    # pencil stub
    img = new(16, 5)
    rect(img, 3, 0, 10, 5, c('#ffd35c')); rect(img, 3, 3, 10, 2, c('#e5a92e'))
    rect(img, 13, 0, 3, 5, c('#ff9ec4'))
    for y in range(5):
        for x in range(3):
            if abs(y - 2) <= x:
                put(img, x, y, c('#f3d7a8'))
    put(img, 0, 2, C['ink'])
    out['pencil'] = stick(img)
    # note (sticky)
    img = new(14, 14)
    rect(img, 0, 0, 14, 14, c('#fff07a'))
    rect(img, 0, 12, 14, 2, c('#f2d24a'))
    for y in (4, 7, 10):
        for x in range(2, 11):
            put(img, x, y, c('#e0c84a'))
    shaded_ellipse(img, 7, 1.5, 1.6, 1.6, C['red'], C['red_hi'], C['red_sh'])
    out['note'] = stick(img)
    # coffee ring
    img = new(22, 22)
    for y in range(22):
        for x in range(22):
            d = math.hypot(x + 0.5 - 11, y + 0.5 - 11)
            if 8.2 <= d <= 10 and not (x > 15 and y < 7):
                put(img, x, y, c('#8a5a2b', 90))
    out['coffee'] = img
    return out


# ------------------------------------------------------------------ UI

def hop_button(pressed):
    s = 54
    r = 24
    m = s / 2
    img = new(s, s)
    if pressed:
        shaded_ellipse(img, m, m + 1, r, r - 1, C['yel_sh'], C['yel'], C['yel_dk'], outline=C['yel_dk'])
    else:
        shaded_ellipse(img, m, m, r, r, C['yel'], C['yel_hi'], C['yel_sh'], spec=C['white'], outline=C['yel_dk'])
        # a darker lip along the bottom so it reads as a chunky button
        for y in range(s):
            for x in range(s):
                d = math.hypot(x + 0.5 - m, y + 0.5 - m)
                if r - 2.5 <= d <= r - 0.9 and y > m + 9:
                    put(img, x, y, C['yel_dk'])
    t = text('HOP', C['ink'], k=2)
    paste(img, t, int(m) - t.width // 2, int(m) - t.height // 2 + (1 if pressed else 0))
    return stick(img, shadow=(1, 3) if not pressed else (0, 1))


def joy_base():
    """Fixed stick base: smoky disc, white die-cut ring, four arrow nubs."""
    s = 64
    m = s / 2
    img = new(s, s)
    for y in range(s):
        for x in range(s):
            d = math.hypot(x + 0.5 - m, y + 0.5 - m)
            if 28.5 <= d <= 30.5:
                put(img, x, y, (255, 255, 255, 235))
            elif 27.5 <= d < 28.5:
                put(img, x, y, (42, 29, 14, 120))
            elif d < 27.5:
                put(img, x, y, (42, 29, 14, 70))
    # little arrow nubs just inside the ring, pointing out
    for k in range(3):
        off = 22 + k
        for w in range(-(2 - k), 3 - k):
            for (px, py) in ((m + w, m - off), (m + off, m + w), (m + w, m + off - 1), (m - off - 1, m + w)):
                put(img, int(px), int(py), (255, 255, 255, 210))
    return img


def joy_knob():
    img = new(26, 26)
    shaded_ellipse(img, 13, 13, 11.5, 11.5, C['white'], C['white'], c('#e6dccd'), outline=c('#cbbfae'))
    shaded_ellipse(img, 13, 13, 5, 5, c('#efe6d8'), c('#f7f1e7'), c('#ddd1bf'))
    return stick(img, shadow=(1, 2))


def pill9(fill, edge):
    """9-slice pill (12x12, margins 4)."""
    img = new(12, 12)
    for y in range(12):
        for x in range(12):
            corner = (x in (0, 11) and y in (0, 11))
            if corner:
                continue
            col = fill
            if x in (0, 11) or y in (0, 11):
                col = edge
            if y == 10 and 0 < x < 11:
                col = edge
            put(img, x, y, col)
    for (x, y) in ((1, 1), (10, 1), (1, 10), (10, 10)):
        put(img, x, y, edge)
    return img
