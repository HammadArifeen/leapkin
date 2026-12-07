"""Leapkin pixel-sticker art generator.

Every sprite is drawn as plain pixel art, then "stickerized": a white die-cut
border is grown around it and a soft drop shadow is cast down-right.

Usage:  python tools/art/gen_art.py <out_dir>
Writes individual sprites plus a mock gameplay scene and a sprite sheet.
"""

import math
import os
import sys

from PIL import Image

# ---------------------------------------------------------------- palette


def rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


PAL = {
    'white': '#ffffff', 'ink': '#2a1d0e',
    'paper': '#f3e6cf', 'paper_dot': '#e4d1ae', 'paper_dk': '#e8d6b6',
    'mat': '#1f6f66', 'mat_line': '#26796f', 'mat_major': '#2f8a7e', 'mat_tick': '#8fd1c4', 'mat_diag': '#23736a',
    'yel': '#ffc93c', 'yel_hi': '#fff09a', 'yel_sh': '#f2961f', 'yel_dk': '#c9650f',
    'pink': '#ff5fa2', 'pink_hi': '#ffd1e6', 'pink_sh': '#c42f78',
    'red': '#f2473f', 'red_hi': '#ff8a7a', 'red_sh': '#a8232b', 'cream': '#fff1de',
    'navy': '#26304f', 'navy_hi': '#4a5a8a', 'navy_sh': '#161c33',
    'mint': '#7ef0b0', 'mint_sh': '#3fbf86', 'coral': '#ff7a59', 'brown': '#8a5a2b',
    'spark': '#fff6a8', 'orange': '#ff9a3d',
}
C = {k: rgba(v) for k, v in PAL.items()}
SHADOW = (45, 22, 5, 105)
CLEAR = (0, 0, 0, 0)

# ---------------------------------------------------------------- helpers


def new(w, h):
    return Image.new('RGBA', (w, h), CLEAR)


def put(img, x, y, col):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((int(x), int(y)), col)


def rect(img, x, y, w, h, col):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            put(img, xx, yy, col)


def in_ellipse(x, y, cx, cy, rx, ry):
    nx = (x + 0.5 - cx) / rx
    ny = (y + 0.5 - cy) / ry
    return nx * nx + ny * ny <= 1.0, nx, ny


def shaded_ellipse(img, cx, cy, rx, ry, base, hi, sh, spec=None, outline=None):
    """Pixel ellipse lit from the top-left with crescent shading.

    The shadow is the crescent left over when the ellipse is nudged toward the
    light; the highlight is the matching crescent on the lit side. `outline`
    colours every edge pixel (a selective outline inside the sticker border).
    """
    pts = set()
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            if in_ellipse(x, y, cx, cy, rx, ry)[0]:
                pts.add((x, y))
    for (x, y) in pts:
        _, nx, ny = in_ellipse(x, y, cx, cy, rx, ry)
        col = base
        if not in_ellipse(x, y, cx - max(1.0, rx * 0.25), cy - max(1.0, ry * 0.3), rx, ry)[0]:
            col = sh
        elif (not in_ellipse(x, y, cx + max(0.8, rx * 0.2), cy + max(0.8, ry * 0.24), rx, ry)[0]
              and nx + ny < -0.2):
            col = hi
        if outline is not None and any((x + dx, y + dy) not in pts for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            col = outline
        put(img, x, y, col)
    if spec is not None:
        sx, sy = round(cx - rx * 0.45), round(cy - ry * 0.5)
        put(img, sx, sy, spec)
        put(img, sx + 1, sy, spec)
        put(img, sx, sy + 1, spec)


def disk_offsets(r):
    if r <= 0:
        return [(0, 0)]
    if r == 1:
        return [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]
    lim = r * r + 1
    return [(dx, dy) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= lim]


def stickerize(img, border=2, shadow=(1, 2), shadow_col=SHADOW, border_col=None):
    """Grow a die-cut white border and cast a drop shadow. Returns (image, offset)."""
    border_col = border_col or C['white']
    sx, sy = shadow
    pad = border
    w, h = img.width + pad * 2 + abs(sx), img.height + pad * 2 + abs(sy)
    alpha = img.getchannel('A').load()
    solid = set((x, y) for y in range(img.height) for x in range(img.width) if alpha[x, y] > 0)
    grown = set()
    for (x, y) in solid:
        for dx, dy in disk_offsets(border):
            grown.add((x + dx + pad, y + dy + pad))
    out = new(w, h)
    for (x, y) in grown:
        put(out, x + sx, y + sy, shadow_col)
    for (x, y) in grown:
        put(out, x, y, border_col)
    out.alpha_composite(img, (pad, pad))
    return out, (pad, pad)


def paste(dst, src, x, y):
    """Alpha-composite with clipping (PIL refuses negative/overflowing dest)."""
    x, y = int(x), int(y)
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(src.width, dst.width - x), min(src.height, dst.height - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    dst.alpha_composite(src.crop((sx0, sy0, sx1, sy1)), (x + sx0, y + sy0))


def paste_centered(dst, src, cx, cy):
    paste(dst, src, round(cx - src.width / 2), round(cy - src.height / 2))


def scale(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)


# ---------------------------------------------------------------- font (5x7)

FONT = {
    'A': [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    'B': ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
    'C': [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"],
    'D': ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
    'E': ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
    'F': ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
    'G': [" ####", "#    ", "#    ", "#  ##", "#   #", "#   #", " ####"],
    'H': ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
    'I': ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
    'J': ["  ###", "   # ", "   # ", "   # ", "#  # ", "#  # ", " ##  "],
    'K': ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
    'L': ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
    'M': ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
    'N': ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
    'O': [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    'P': ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
    'Q': [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
    'R': ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
    'S': [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
    'T': ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
    'U': ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
    'V': ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
    'W': ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
    'X': ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
    'Y': ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
    'Z': ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
    '0': [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
    '1': ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
    '2': [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
    '3': [" ### ", "#   #", "    #", "  ## ", "    #", "#   #", " ### "],
    '4': ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
    '5': ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
    '6': [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
    '7': ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
    '8': [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
    '9': [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
    '#': [" # # ", " # # ", "#####", " # # ", "#####", " # # ", " # # "],
    '.': ["     ", "     ", "     ", "     ", "     ", "     ", "  #  "],
    '!': ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
    '+': ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
    ' ': ["     "] * 7,
}


def text(s, col, k=1, spacing=1):
    """Render text with 5x7 glyphs; k scales each font pixel to k x k."""
    w = len(s) * (5 + spacing) * k - spacing * k
    img = new(max(w, 1), 7 * k)
    for i, ch in enumerate(s.upper()):
        g = FONT.get(ch, FONT[' '])
        ox = i * (5 + spacing) * k
        for y, row in enumerate(g):
            for x, c in enumerate(row):
                if c == '#':
                    rect(img, ox + x * k, y * k, k, k, col)
    return img


# ---------------------------------------------------------------- sprites


def leapkin(rx=7.5, ry=8.5, eyes='open', look=(0, 1), mouth='smile', lean=0):
    """The hero. rx/ry stretch the body for squash and stretch."""
    W, H = 26, 34
    img = new(W, H)
    cx = 13
    ground = 31
    cy = ground - 2 - ry
    # body
    shaded_ellipse(img, cx, cy, rx, ry, C['yel'], C['yel_hi'], C['yel_sh'], spec=C['white'], outline=C['yel_dk'])
    # feet, in front of the body
    spread = 4 if rx < 8.5 else 5
    for fx in (cx - spread, cx + spread):
        rect(img, fx - 2, ground - 2, 4, 2, C['yel_sh'])
        rect(img, fx - 2, ground - 1, 4, 1, C['yel_dk'])
        put(img, fx - 2, ground - 2, C['yel_dk']); put(img, fx + 1, ground - 2, C['yel_dk'])
    # antenna + bulb
    top = int(cy - ry)
    ax, ay = cx, top
    for i in range(4):
        ax2 = cx + round(lean * i / 3)
        put(img, ax2, ay - i, C['ink'])
    bx, by = cx + lean, ay - 5
    shaded_ellipse(img, bx, by, 2.2, 2.2, C['mint'], C['white'], C['mint_sh'])
    # eyes
    ey = round(cy - ry * 0.15)
    for ex in (cx - 3, cx + 3):
        if eyes == 'open':
            rect(img, ex - 1, ey - 2, 3, 4, C['white'])
            px_ = ex - 1 + (1 if look[0] > 0 else 0)
            py_ = ey - 2 + (2 if look[1] > 0 else (0 if look[1] < 0 else 1))
            rect(img, px_, py_, 2, 2, C['ink'])
        elif eyes == 'blink':
            rect(img, ex - 1, ey, 3, 1, C['ink'])
        elif eyes == 'x':
            for d in (-1, 0, 1):
                put(img, ex + d, ey - 1 + d + 1, C['ink'])
                put(img, ex + d, ey + 1 - d, C['ink'])
        elif eyes == 'happy':
            put(img, ex - 1, ey, C['ink']); put(img, ex, ey - 1, C['ink']); put(img, ex + 1, ey, C['ink'])
    # cheeks
    put(img, cx - 6, ey + 2, C['coral']); put(img, cx - 5, ey + 2, C['coral'])
    put(img, cx + 5, ey + 2, C['coral']); put(img, cx + 6, ey + 2, C['coral'])
    # mouth
    my = ey + 3
    if mouth == 'smile':
        put(img, cx - 1, my, C['ink']); put(img, cx, my, C['ink'])
    elif mouth == 'open':
        rect(img, cx - 1, my, 2, 2, C['ink'])
    elif mouth == 'grin':
        put(img, cx - 2, my, C['ink']); rect(img, cx - 1, my + 1, 2, 1, C['ink']); put(img, cx + 1, my, C['ink'])
    return img


def gem(frame=0):
    """Collectible orb: a faceted pink gem with a travelling glint."""
    rows = [3, 5, 7, 9, 9, 7, 5, 3, 1]
    img = new(9, len(rows))
    for y, w in enumerate(rows):
        x0 = (9 - w) // 2
        for x in range(x0, x0 + w):
            col = C['pink']
            if y <= 3 and x < 4:
                col = C['pink_hi']
            elif x >= 5 or y >= 6:
                col = C['pink_sh']
            put(img, x, y, col)
    glint = [(2, 2), (3, 1), (4, 3), (6, 4)][frame % 4]
    put(img, glint[0], glint[1], C['white'])
    return img


def bomb(frame=0, flash=False):
    img = new(20, 20)
    cx, cy = 8.5, 11.5
    if flash:
        shaded_ellipse(img, cx, cy, 7, 7, C['red'], C['red_hi'], C['red_sh'], spec=C['white'])
    else:
        shaded_ellipse(img, cx, cy, 7, 7, C['navy'], C['navy_hi'], C['navy_sh'], spec=C['white'])
    # cap
    rect(img, 11, 4, 3, 2, C['navy_sh'])
    # fuse
    for (x, y) in [(13, 3), (14, 2), (15, 2), (16, 1)]:
        put(img, x, y, C['brown'])
    # spark
    sx, sy = 17, 1
    if frame % 2 == 0:
        for (dx, dy) in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]:
            put(img, sx + dx, sy + dy, C['spark'] if (dx or dy) else C['white'])
    else:
        for (dx, dy) in [(0, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)]:
            put(img, sx + dx, sy + dy, C['orange'] if (dx or dy) else C['white'])
    return img


def tape(length, height=8):
    """Laser beam, drawn as hazard tape."""
    img = new(length, height)
    for y in range(height):
        for x in range(length):
            stripe = ((x + y) // 4) % 2 == 0
            col = C['red'] if stripe else C['cream']
            if y == height - 1:
                col = C['red_sh'] if stripe else C['paper_dk']
            put(img, x, y, col)
    return img


def arrow_right():
    img = new(6, 9)
    for y in range(9):
        w = 5 - abs(4 - y) + 1
        for x in range(min(w, 6)):
            put(img, x, y, C['red'] if y < 5 else C['red_sh'])
    put(img, 0, 2, C['red_hi']); put(img, 0, 3, C['red_hi']); put(img, 1, 3, C['red_hi'])
    return img


def circle(r, base, hi, sh, spec=None):
    d = int(r * 2 + 2)
    img = new(d, d)
    shaded_ellipse(img, d / 2, d / 2, r, r, base, hi, sh, spec=spec)
    return img


def ring_arc(img, cx, cy, r, frac, col, thick=2):
    """Countdown ring: draws the first `frac` of a circle, clockwise from 12 o'clock."""
    for y in range(int(cy - r - thick), int(cy + r + thick) + 1):
        for x in range(int(cx - r - thick), int(cx + r + thick) + 1):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            d = math.hypot(dx, dy)
            if r - thick / 2 <= d <= r + thick / 2:
                ang = (math.atan2(dx, -dy) / (2 * math.pi)) % 1.0
                if ang <= frac:
                    put(img, x, y, col)


def pill(label, bg, fg, w=None):
    t = text(label, fg)
    w = w or t.width + 8
    h = 11
    img = new(w, h)
    for y in range(h):
        for x in range(w):
            if (x in (0, w - 1) and y in (0, h - 1)):
                continue
            put(img, x, y, bg)
    paste(img, t, (w - t.width) // 2, 2)
    return img


def mat(w=220, h=160):
    img = new(w, h)
    for y in range(h):
        for x in range(w):
            col = C['mat']
            if (x - y) % 40 == 0:
                col = C['mat_diag']
            if x % 10 == 0 or y % 10 == 0:
                col = C['mat_line']
            if x % 50 == 0 or y % 50 == 0:
                col = C['mat_major']
            put(img, x, y, col)
    for x in range(0, w, 5):
        tick = 4 if x % 10 == 0 else 2
        for t in range(tick):
            put(img, x, t, C['mat_tick'])
    for y in range(0, h, 5):
        tick = 4 if y % 10 == 0 else 2
        for t in range(tick):
            put(img, t, y, C['mat_tick'])
    # rounded corners
    for (x, y) in [(0, 0), (1, 0), (0, 1), (w - 1, 0), (w - 2, 0), (w - 1, 1),
                   (0, h - 1), (1, h - 1), (0, h - 2), (w - 1, h - 1), (w - 2, h - 1), (w - 1, h - 2)]:
        put(img, x, y, CLEAR)
    return img


def paper(w, h):
    img = Image.new('RGBA', (w, h), C['paper'])
    for y in range(2, h, 7):
        for x in range(2 + (y // 7 % 2) * 3, w, 7):
            put(img, x, y, C['paper_dot'])
    return img


def logo():
    word = 'LEAPKIN'
    cols = [('yel', 'yel_sh'), ('pink', 'pink_sh'), ('mint', 'mint_sh'), ('red', 'red_sh'),
            ('yel', 'yel_sh'), ('pink', 'pink_sh'), ('mint', 'mint_sh')]
    bob = [0, -2, 1, -1, 2, -1, 0]
    letters = []
    for ch, (c1, c2), b in zip(word, cols, bob):
        g = text(ch, C[c1], k=2)
        # bottom shade band on each letter
        px = g.load()
        for y in range(g.height - 4, g.height):
            for x in range(g.width):
                if px[x, y][3]:
                    px[x, y] = C[c2]
        inked, _ = stickerize(g, border=1, shadow=(0, 0), border_col=C['ink'])
        s, _ = stickerize(inked, border=2, shadow=(1, 2))
        letters.append((s, b))
    w = sum(s.width for s, _ in letters) - 3 * (len(letters) - 1)
    img = new(w + 2, 26)
    x = 0
    for s, b in letters:
        paste(img, s, x, 6 + b)
        x += s.width - 3
    return img


# ---------------------------------------------------------------- scene


def scene():
    W, H = 240, 426
    img = paper(W, H)
    # HUD
    s, _ = stickerize(pill('DAILY #1', C['navy'], C['white']), border=1, shadow=(1, 1))
    paste(img, s, 8, 10)
    s, _ = stickerize(pill('STREAK 3', C['yel'], C['ink']), border=1, shadow=(1, 1))
    paste(img, s, W - s.width - 8, 10)
    score = text('12', C['navy'], k=3)
    s, _ = stickerize(score, border=3, shadow=(2, 3))
    paste_centered(img, s, W / 2, 52)

    # arena
    ax, ay = 10, 96
    m = mat()
    ms, off = stickerize(m, border=2, shadow=(2, 3))
    paste(img, ms, ax - off[0], ay - off[1])

    def world(x, y):  # hop floor coords: arena spans -110..110, -80..80
        return ax + 110 + x, ay + 80 + y

    # beam (hazard tape) across arena with warning arrows outside
    bx, by = world(-108, 42)
    t, toff = stickerize(tape(216, 8), border=1, shadow=(1, 2))
    paste(img, t, bx - toff[0], by - toff[1])
    a, _ = stickerize(arrow_right(), border=1, shadow=(1, 1))
    paste(img, a, ax - 9, by - 2)
    a2, _ = stickerize(arrow_right().transpose(Image.FLIP_LEFT_RIGHT), border=1, shadow=(1, 1))
    paste(img, a2, ax + 220 + 1, by - 2)

    # bomb with countdown ring
    bxc, byc = world(-70, -42)
    shadow_el = new(18, 5)
    shaded_ellipse(shadow_el, 9, 2.5, 8, 2, SHADOW, SHADOW, SHADOW)
    paste_centered(img, shadow_el, bxc, byc + 9)
    b, _ = stickerize(bomb(0), border=2, shadow=(1, 2))
    paste_centered(img, b, bxc + 1, byc - 1)
    ring_arc(img, bxc, byc + 2, 13, 0.62, C['red'], thick=2)

    # gems
    for (gx, gy, f) in [(55, -55, 0), (-80, 18, 2)]:
        g, _ = stickerize(gem(f), border=1, shadow=(1, 2))
        paste_centered(img, g, *world(gx, gy))

    # Leapkin mid-hop: small shadow on the mat, body high above it
    lx, ly = world(22, 46)
    sh = new(12, 4)
    shaded_ellipse(sh, 6, 2, 5, 1.6, SHADOW, SHADOW, SHADOW)
    paste_centered(img, sh, lx, ly)
    k, _ = stickerize(leapkin(rx=6.5, ry=9.5, look=(1, 1), mouth='open', lean=-1), border=2, shadow=(1, 2))
    paste_centered(img, k, lx, ly - 30)
    # speed ticks + dust puffs
    for (dx, dy) in [(-4, -10), (4, -12)]:
        for i in range(3):
            put(img, lx + dx, ly + dy + i, C['white'])
    for (dx, dy, r) in [(-9, 1, 2), (9, 0, 1.5), (-13, -2, 1)]:
        d = circle(r, C['white'], C['white'], C['paper_dk'])
        paste_centered(img, d, lx + dx, ly + dy)

    # controls
    js = circle(26, C['paper_dk'], C['paper_dk'], C['paper_dot'])
    shaded_ellipse(js, js.width / 2, js.height / 2, 15, 15, C['paper_dot'], C['paper_dot'], C['paper_dot'])
    shaded_ellipse(js, js.width / 2, js.height / 2, 14, 14, C['paper_dk'], C['paper_dk'], C['paper_dk'])
    js, _ = stickerize(js, border=2, shadow=(1, 2))
    paste_centered(img, js, 64, 340)
    knob, _ = stickerize(circle(11, C['navy'], C['navy_hi'], C['navy_sh'], spec=C['white']), border=2, shadow=(1, 2))
    paste_centered(img, knob, 71, 334)
    hop = circle(22, C['yel'], C['yel_hi'], C['yel_sh'], spec=C['white'])
    t = text('HOP', C['ink'])
    paste_centered(hop, t, hop.width / 2, hop.height / 2 + 1)
    hop, _ = stickerize(hop, border=2, shadow=(1, 2))
    paste_centered(img, hop, 180, 340)

    lg = logo()
    paste_centered(img, lg, W / 2, 400)
    return img


def sheet():
    frames = [
        ('idle', leapkin()),
        ('blink', leapkin(eyes='blink')),
        ('hop', leapkin(rx=6.5, ry=9.5, mouth='open', lean=-1)),
        ('land', leapkin(rx=9, ry=6.5, eyes='happy', mouth='grin', lean=1)),
        ('look', leapkin(look=(-1, -1))),
        ('hit', leapkin(rx=8.5, ry=7.5, eyes='x', mouth='open')),
    ]
    items = [(n, stickerize(f, 2, (1, 2))[0]) for n, f in frames]
    items += [('gem', stickerize(gem(i), 1, (1, 2))[0]) for i in range(3)]
    items += [('bomb', stickerize(bomb(0), 2, (1, 2))[0]), ('fuse', stickerize(bomb(1), 2, (1, 2))[0]),
              ('flash', stickerize(bomb(0, flash=True), 2, (1, 2))[0]),
              ('warn', stickerize(arrow_right(), 1, (1, 1))[0])]
    cell = 40
    img = Image.new('RGBA', (cell * len(items), cell), C['mat'])
    for i, (_, s) in enumerate(items):
        paste_centered(img, s, i * cell + cell / 2, cell / 2)
    return img, [n for n, _ in items]


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'design/pixel'
    os.makedirs(out, exist_ok=True)
    sc = scene()
    sc.save(os.path.join(out, 'scene.png'))
    scale(sc, 3).save(os.path.join(out, 'scene_3x.png'))
    sh, names = sheet()
    scale(sh, 4).save(os.path.join(out, 'sheet_4x.png'))
    lg = logo()
    scale(lg, 4).save(os.path.join(out, 'logo_4x.png'))
    print('wrote', out, names)
