"""Themed border props: small stickers that sit in the margin round each desk.

Every map has a theme (circuit board, picnic, treasure map ...) and gets a few
of these next to the plain stationery from things.decor_set(). Same rules as
the rest of the decor: tiny, flat fills with one shade, a darker rim of the
fill's own colour, then the white die-cut edge and soft shadow.

No prop is thicker than 11 px before the sticker edge, so each fits the 15 px
margin between the floor and the window (long ones lie along it).

    python tools/art/props.py      # writes leapkin/art/decor/<name>.png + a preview
"""

import math
import os

from gen_art import C, CLEAR, new, put, rect, shaded_ellipse, rgba, scale, paper
from things import stick


def c(h, a=255):
    return rgba(h, a)


def A(rows, pal):
    """Pixel art from rows of characters; `pal` maps a character to a colour."""
    img = new(max(len(r) for r in rows), len(rows))
    cols = {k: (c(v) if isinstance(v, str) else v) for k, v in pal.items()}
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in cols:
                put(img, x, y, cols[ch])
    return img


def disc(img, cx, cy, r, col):
    for y in range(img.height):
        for x in range(img.width):
            if math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r:
                put(img, x, y, col)


INK = '#2b2233'
GREY = '#aeb7c6'
GREY_SH = '#8f98aa'
GREY_DK = '#5e6a80'
EDGE = '#b9b0c4'       # rim for white things, so they do not melt into the sticker edge


# ------------------------------------------------------------------ electronics

def resistor():
    return A(["   ooooooooooo   ",
              "  oBBrBBnBByBBo  ",
              "wwoBBrBBnBByBBoww",
              "  obbrbbnbbybbo  ",
              "   ooooooooooo   "],
             {'B': '#ecd3a4', 'b': '#d2b27c', 'o': '#9a7a48', 'r': '#e0655a', 'n': '#6a452a', 'y': '#f2b632', 'w': GREY})


def capacitor():
    return A([" oooooo ",
              "oCCCCsso",
              "oCCCCsso",
              "oChCCsso",
              "oChCCsso",
              "oCCCCsso",
              "oCCCCsso",
              " oooooo ",
              "  w  w  ",
              "  w  w  ",
              "  w  w  "],
             {'C': '#3d6fd0', 'h': '#7fa4ee', 's': '#dfe6f2', 'o': '#27478f', 'w': GREY})


def chip():
    return A([" w w w w w w ",
              " ooooooooooo ",
              " oGGGGGGGGGo ",
              " oGdGGGGGGGo ",
              " oGGGGllllGo ",
              " oGGGGGGGGGo ",
              " oggggggggGo ",
              " ooooooooooo ",
              " w w w w w w "],
             {'G': '#434a5e', 'g': '#383e50', 'o': '#23283a', 'd': '#dfe6f2', 'l': '#6a738a', 'w': GREY})


def led():
    return A(["  ooo  ",
              " oGGGo ",
              "oGhGGgo",
              "oGhGGgo",
              "oGGGGgo",
              "oGGGggo",
              "ooooooo",
              " w   w ",
              " w   w ",
              " w   w ",
              " w     "],
             {'G': '#5fe08a', 'h': '#d5ffe0', 'g': '#2fae5e', 'o': '#1f7a40', 'w': GREY})


# ------------------------------------------------------------------ arcade

def coin():
    img = new(11, 11)
    shaded_ellipse(img, 5.5, 5.5, 5.2, 5.2, C['yel'], C['yel_hi'], C['yel_sh'], outline=C['yel_dk'])
    for (x, y) in ((5, 2), (5, 3), (3, 4), (4, 4), (5, 4), (6, 4), (7, 4), (4, 5), (5, 5), (6, 5), (4, 6), (6, 6), (3, 7), (7, 7)):
        put(img, x, y, C['yel_dk'])
    return img


def ticket():
    img = new(17, 8)
    T, o = c('#ffe2a8'), c('#c98a3a')
    rect(img, 0, 0, 17, 8, o)
    rect(img, 1, 1, 15, 6, T)
    rect(img, 1, 6, 15, 1, c('#f2c878'))
    for y in (1, 3, 5):
        put(img, 5, y, o)
    for x in range(7, 15):
        put(img, x, 2, o)
    for x in range(7, 12):
        put(img, x, 4, o)
    put(img, 2, 3, c('#e0655a')); put(img, 3, 3, c('#e0655a')); put(img, 2, 4, c('#e0655a')); put(img, 3, 4, c('#e0655a'))
    for (x, y) in ((0, 3), (0, 4), (16, 3), (16, 4)):
        put(img, x, y, CLEAR)
    return img


def joystick():
    img = new(11, 11)
    rect(img, 5, 5, 2, 4, c('#2b3040'))
    shaded_ellipse(img, 5.5, 3.2, 3.2, 3.2, c('#3d8bff'), c('#b8d8ff'), c('#2a66cc'), spec=C['white'], outline=c('#1c3f85'))
    rect(img, 1, 8, 9, 3, c('#2b3040'))
    rect(img, 2, 9, 7, 1, c('#5a6378'))
    put(img, 1, 8, CLEAR); put(img, 9, 8, CLEAR)
    return img


def dpad():
    return A(["   ooooo   ",
              "   ohhho   ",
              "   oGGGo   ",
              "ooooGGGoooo",
              "ohGGGGGGGGo",
              "oGGGGdGGGGo",
              "oGGGGGGGGGo",
              "ooooGGGoooo",
              "   oGGGo   ",
              "   oGGGo   ",
              "   ooooo   "],
             {'G': '#4a5266', 'h': '#6a738a', 'o': '#2b3040', 'd': '#2b3040'})


# ------------------------------------------------------------------ toys

def car():
    return A(["    oooooo     ",
              "   oBwwBwwo    ",
              "  oBBwwBwwBo   ",
              " ooBBBBBBBBBoo ",
              "oBBBBBBBBBBBBBo",
              "oBbbbbbbbbbbbyo",
              "ookkkoooookkkoo",
              "  kgk     kgk  ",
              "  kkk     kkk  "],
             {'B': '#3d8bff', 'b': '#2a66cc', 'o': '#1c3f85', 'w': '#d6eaff', 'k': INK, 'g': GREY, 'y': '#ffd35c'})


def cone():
    return A(["     o     ",
              "    oOo    ",
              "    oOo    ",
              "   oWWWo   ",
              "   oOOOo   ",
              "  oOOOOOo  ",
              "  oWWWWWo  ",
              " oOOOOOOOo ",
              "ooOOOOOOOoo",
              "obbbbbbbbbo",
              "ooooooooooo"],
             {'O': '#ff9a3d', 'o': '#b85a12', 'W': '#fff1de', 'b': '#e07a22'})


def block():
    return A(["ooooooooooo",
              "oBBBBBBBBBo",
              "oBFFFFFFFBo",
              "oBFFFtFFFBo",
              "oBFFtFtFFBo",
              "oBFFtttFFBo",
              "oBFFtFtFFBo",
              "oBFFFFFFFBo",
              "oBBBBBBBBBo",
              "obbbbbbbbbo",
              "ooooooooooo"],
             {'F': '#f8e2b0', 'B': '#6cc0ec', 'b': '#3f8fc0', 'o': '#2f6a94', 't': '#e0655a'})


def dice():
    return A([" ooooooo ",
              "oWWWWWWWo",
              "oWkWWWkWo",
              "oWWWWWWWo",
              "oWWWkWWWo",
              "oWWWWWWWo",
              "oWkWWWkWo",
              "ossssssso",
              " ooooooo "],
             {'W': '#ffffff', 's': '#e2dbea', 'o': EDGE, 'k': INK})


def meeple():
    return A(["   ooo   ",
              "  oMhMo  ",
              "  oMMMo  ",
              " ooMMMoo ",
              "oMMMMMMMo",
              "oMMMMMMmo",
              " ooMMMoo ",
              "  oMMMo  ",
              " oMMoMmo ",
              " ooo ooo "],
             {'M': '#4fc387', 'h': '#b8f0d0', 'm': '#2f9a66', 'o': '#1f7a4c'})


def card():
    return A([" ooooooo ",
              "oWWWWWWWo",
              "oWWWWWWWo",
              "oWWWkWWWo",
              "oWWkkkWWo",
              "oWkkkkkWo",
              "oWkkkkkWo",
              "oWWWkWWWo",
              "oWWkkkWWo",
              "oWWWWWWWo",
              " ooooooo "],
             {'W': '#ffffff', 'o': EDGE, 'k': INK})


# ------------------------------------------------------------------ treasure

def compass():
    img = new(11, 11)
    shaded_ellipse(img, 5.5, 5.5, 5.2, 5.2, c('#fff6e6'), C['white'], c('#eadfc8'), outline=c('#b8862e'))
    for y in (2, 3, 4):
        put(img, 5, y, c('#e0655a'))
    for y in (6, 7, 8):
        put(img, 5, y, c('#3d5a9a'))
    put(img, 5, 5, c(INK))
    put(img, 2, 5, c('#b8862e')); put(img, 8, 5, c('#b8862e'))
    return img


def key():
    return A([" oooo          ",
              "oYYYYo         ",
              "oY  Yoooooooo  ",
              "oY  YYYYYYYYYo ",
              "oY  Yooo oYoYo ",
              "oYyyyo   oyoyo ",
              " oooo     o o  "],
             {'Y': '#ffc93c', 'y': '#f2961f', 'o': '#c9650f'})


def skull():
    return A(["  ooooo  ",
              " oWWWWWo ",
              "oWWWWWWWo",
              "oWkkWkkWo",
              "oWkkWkkWo",
              "oWWWkWWWo",
              " oWWWWWo ",
              " oWsWsWo ",
              "  ooooo  "],
             {'W': '#fbf6ec', 's': '#d8ccb8', 'o': '#a39886', 'k': INK})


# ------------------------------------------------------------------ picnic

def cherry():
    return A(["     sGG   ",
              "    ssGGG  ",
              "   s  s    ",
              "  s    s   ",
              " ooo   ooo ",
              "oRhRo oRhRo",
              "oRRRo oRRRo",
              "oRRro oRRro",
              " ooo   ooo "],
             {'R': '#e2475c', 'h': '#ffb0ba', 'r': '#b02a44', 'o': '#8a1c36', 's': '#5a7a2a', 'G': '#6fc04a'})


def fork():
    return A(["          SSSSSS",
              "SSSSS     S     ",
              "SSSSSSSSSSSSSSSS",
              "sssss     S     ",
              "          ssssss"],
             {'S': GREY, 's': GREY_SH})


def sandwich():
    return A(["     oo     ",
              "    oWWo    ",
              "   oWWWWo   ",
              "  oWWWWWWo  ",
              " oWWWWWWWWo ",
              "oBBBBBBBBBBo",
              "oGGpGGGpGGGo",
              "oYYYYYYYYYYo",
              "oBBBBBBBBBBo",
              " oooooooooo "],
             {'W': '#fff1de', 'B': '#e0b068', 'G': '#7fd06a', 'p': '#ff9ec4', 'Y': '#ffd35c', 'o': '#a8742e'})


def melon():
    return A(["ooooooooooooo",
              "gPPPPPPPPPPPg",
              "gwPPkPPPkPPwg",
              " gwPPPkPPPwg ",
              "  gwwPPPwwg  ",
              "   ggwwwgg   ",
              "     ggg     "],
             {'P': '#ff7f8c', 'k': INK, 'w': '#eaffd9', 'g': '#3fa34d', 'o': '#e0566a'})


# ------------------------------------------------------------------ music

def quaver():
    return A(["   kkkkkk",
              "   kkkkkk",
              "   k    k",
              "   k    k",
              "   k    k",
              "   k    k",
              " kkk  kkk",
              "kkkk kkkk",
              "kkk  kkk "],
             {'k': INK})


def plectrum():
    return A([" ooooooo ",
              "oPPhhPPPo",
              "oPhPPPPPo",
              "oPPPPPPPo",
              " oPPPPPo ",
              " oPPPPpo ",
              "  oPPpo  ",
              "  oPppo  ",
              "   opo   ",
              "    o    "],
             {'P': '#3fc7b0', 'h': '#b8f2e6', 'p': '#249a88', 'o': '#167061'})


def metronome():
    return A(["    oo    ",
              "   oBBo   ",
              "   oBko   ",
              "  oCCkCo  ",
              "  oCkCCo  ",
              "  oCkCCo  ",
              " oCCyCCCo ",
              " oCCkCCCo ",
              "oBBBBBBBBo",
              "obbbbbbbbo",
              "oooooooooo"],
             {'B': '#c98a4a', 'b': '#a86a30', 'C': '#f6e3b8', 'k': INK, 'y': '#ffc93c', 'o': '#7a4a1e'})


def adapter45():
    img = new(11, 11)
    for y in range(11):
        for x in range(11):
            d = math.hypot(x + 0.5 - 5.5, y + 0.5 - 5.5)
            if d <= 5.3:
                put(img, x, y, C['yel_dk'] if d > 4.3 else C['yel'])
    for k in range(3):
        a = -math.pi / 2 + k * math.tau / 3
        disc(img, 5.5 + math.cos(a) * 2.9, 5.5 + math.sin(a) * 2.9, 1.3, C['yel_sh'])
    disc(img, 5.5, 5.5, 1.2, c('#fff6e0'))
    return img


def cassette():
    return A([" ooooooooooooo ",
              "oKKKKKKKKKKKKKo",
              "oKLLLLLLLLLLLKo",
              "oKpppppppppppKo",
              "oKLLwwLLLwwLLKo",
              "oKLLwwLLLwwLLKo",
              "oKLLLLLLLLLLLKo",
              "oKKKKKKKKKKKKKo",
              "oKKsssssssssKKo",
              " ooooooooooooo "],
             {'K': '#434a5e', 'L': '#fff1de', 'p': '#7ed6c8', 'w': '#434a5e', 's': '#6a738a', 'o': '#23283a'})


def headphones():
    return A(["   kkkkkk   ",
              "  kKKKKKKk  ",
              " kKkkkkkkKk ",
              " kKk    kKk ",
              " kKk    kKk ",
              "ooKk    kKoo",
              "oPho    oPho",
              "oPPo    oPPo",
              "oPPo    oPPo",
              "oPpo    oPpo",
              " oo      oo "],
             {'K': '#5a6378', 'k': '#2b3040', 'P': '#3fc7b0', 'h': '#b8f2e6', 'p': '#249a88', 'o': '#167061'})


# ------------------------------------------------------------------ comics and paint

def bubble():
    return A(["  kkkkkkkkkkk  ",
              " kWWWWWWWWWWWk ",
              "kWWWWWWWWWWWWWk",
              "kWWkkWWkkWWkkWk",
              "kWWkkWWkkWWkkWk",
              "kWWWWWWWWWWWWWk",
              " kWWWWWWWWWWWk ",
              "  kkkkWWkkkkk  ",
              "     kWk       ",
              "     kk        "],
             {'W': '#ffffff', 'k': INK})


def pow_burst():
    w, h = 13, 11
    img = new(w, h)
    inside = set()
    for y in range(h):
        for x in range(w):
            dx, dy = (x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2)
            d = math.hypot(dx, dy)
            if d <= 0.62 + 0.38 * abs(math.cos(4 * math.atan2(dy, dx))) ** 1.6:
                inside.add((x, y))
    for (x, y) in inside:
        edge = any((x + ax, y + ay) not in inside for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        put(img, x, y, C['yel_dk'] if edge else C['yel'])
    for (x, y) in ((6, 3), (6, 4), (6, 5), (6, 7)):
        put(img, x, y, c(INK))
    return img


def inkpot():
    return A(["  ooooo  ",
              "  oCCCo  ",
              "  ooooo  ",
              "  oGGGo  ",
              " ooooooo ",
              "oKKKKKKKo",
              "oKWWWWWKo",
              "oKWnnnWKo",
              "oKWWWWWKo",
              "oKkkkkkKo",
              " ooooooo "],
             {'K': '#4a4f86', 'k': '#3a3f6a', 'o': '#1f2340', 'W': '#f7f1e7', 'n': '#b9b0c4', 'C': '#c98a4a', 'G': '#8fa0c8'})


def brush():
    return A(["          SSooo   ",
              "HHHHHHHHHHSSPPPPo ",
              "HHHHHHHHHHSSPPPPPo",
              "hhhhhhhhhhssPPPPo ",
              "          ssooo   "],
             {'H': '#f0c070', 'h': '#c9943e', 'S': '#c8d0dc', 's': '#9aa4b8', 'P': '#4fb3e8', 'o': '#2a7ab0'})


def crayon():
    img = new(16, 5)
    rect(img, 3, 0, 13, 5, c('#6fc04a')); rect(img, 3, 3, 13, 2, c('#4f9a30'))
    rect(img, 6, 0, 7, 5, c('#b8e89a')); rect(img, 6, 3, 7, 2, c('#93cf72'))
    for y in range(5):
        put(img, 6, y, c('#4f9a30')); put(img, 12, y, c('#4f9a30'))
        for x in range(3):
            put(img, x, y, c('#6fc04a') if abs(y - 2) <= x else CLEAR)
    return img


# ------------------------------------------------------------------ jigsaw

def jigsaw(fill, edge, hi):
    rows = ["   ###    ",
            "  #####   ",
            "   ###    ",
            "########  ",
            "######### ",
            "##########",
            "######### ",
            "########  ",
            "###  ###  ",
            "###  ###  "]
    solid = set((x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch == '#')
    img = new(10, 10)
    for (x, y) in solid:
        rim = any((x + ax, y + ay) not in solid for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        put(img, x, y, c(edge) if rim else c(fill))
    put(img, 2, 5, c(hi)); put(img, 3, 5, c(hi)); put(img, 2, 6, c(hi))
    return img


# ------------------------------------------------------------------ space

def planet():
    img = new(15, 9)
    ring_col = c('#b9a8ee')
    for i in range(60):                                   # the far half of the ring
        a = math.pi + i / 60 * math.pi
        put(img, int(7.5 + math.cos(a) * 7.2), int(4.5 + math.sin(a) * 2.0 + 0.5), ring_col)
    shaded_ellipse(img, 7.5, 4.5, 4.0, 4.0, c('#ffb37a'), c('#ffe0c4'), c('#e0844a'), outline=c('#b85f2a'))
    for i in range(60):                                   # the near half crosses the planet
        a = i / 60 * math.pi
        put(img, int(7.5 + math.cos(a) * 7.2), int(4.5 + math.sin(a) * 2.0 + 0.5), ring_col)
    return img


def comet():
    return A(["    tttttt ooo ",
              "          oHHCo",
              " ttttttttToHCCo",
              "          oCCco",
              "    tttttt ooo "],
             {'C': '#8fd0ff', 'H': '#e6f6ff', 'c': '#5aa8e0', 'o': '#2f6fb0', 't': '#ffd35c', 'T': '#ffe9a0'})


# ------------------------------------------------------------------ chalk

def chalk(body, shade, edge):
    img = new(13, 5)
    rect(img, 0, 0, 13, 5, c(edge))
    rect(img, 1, 1, 11, 3, c(body))
    rect(img, 1, 3, 11, 1, c(shade))
    for (x, y) in ((0, 0), (12, 0), (0, 4), (12, 4)):
        put(img, x, y, CLEAR)
    return img


def duster():
    return A([" ooooooooooooo ",
              "oBBBBBBBBBBBBBo",
              "oBbbbbbbbbbbbBo",
              "oBBBBBBBBBBBBBo",
              "ooooooooooooooo",
              "oFFFFFFFFFFFFFo",
              "oFfFfFfFfFfFfFo",
              " ooooooooooooo "],
             {'B': '#d09a58', 'b': '#a86a30', 'o': '#6a4420', 'F': '#6a738a', 'f': '#525a70'})


def sponge():
    return A([" ooooooooo ",
              "oYYYYYYYYYo",
              "oYYdYYYYdYo",
              "oYYYYYdYYYo",
              "oYdYYYYYYYo",
              "oYYYYdYYdYo",
              "oGGGGGGGGGo",
              "oggggggggGo",
              " ooooooooo "],
             {'Y': '#ffe07a', 'd': '#e0b040', 'o': '#b88a2a', 'G': '#6fc08a', 'g': '#4f9a6a'})


# ------------------------------------------------------------------ drafting

def setsquare():
    img = new(12, 11)
    solid = set()
    for y in range(11):
        for x in range(12):
            if x <= y + 1 and not (3 <= x <= y - 3 and y <= 8):
                solid.add((x, y))
    for (x, y) in solid:
        rim = any((x + ax, y + ay) not in solid for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        put(img, x, y, c('#3fa898') if rim else c('#9fe6da'))
    return img


def divider():
    return A(["    k    ",
              "   kSk   ",
              "   kSk   ",
              "   SSS   ",
              "  SS SS  ",
              "  S   S  ",
              " SS   SS ",
              " S     S ",
              "SS     YY",
              "S       Y",
              "s       k"],
             {'S': GREY, 's': GREY_DK, 'Y': '#ffd35c', 'k': GREY_DK})


def ruler():
    img = new(26, 7)
    rect(img, 0, 0, 26, 7, c('#d9a53a'))
    rect(img, 1, 1, 24, 5, c('#ffe69a'))
    rect(img, 1, 5, 24, 1, c('#f6cf6a'))
    for x in range(2, 24, 2):
        put(img, x, 1, c('#b8862e'))
        if (x - 2) % 6 == 0:
            put(img, x, 2, c('#b8862e')); put(img, x, 3, c('#b8862e'))
    return img


def cutter():
    img = new(18, 5)
    rect(img, 0, 0, 13, 5, c('#ffc93c')); rect(img, 0, 4, 13, 1, c('#f2961f')); rect(img, 0, 0, 13, 1, c('#ffe08a'))
    rect(img, 3, 2, 4, 1, c('#8a5a1a'))
    put(img, 0, 0, CLEAR); put(img, 0, 4, CLEAR)
    rect(img, 13, 1, 5, 1, c(GREY)); rect(img, 13, 2, 4, 1, c(GREY)); rect(img, 13, 3, 3, 1, c(GREY_SH))
    return img


def sharpener():
    return A([" oooooooo ",
              "oBBBBBBBBo",
              "oBhSSSSBBo",
              "oBBSksSBBo",
              "oBBSSSSBBo",
              "oBBBBBBBBo",
              "obbbbbbbbo",
              " oooooooo "],
             {'B': '#6cc0ec', 'h': '#c8ecff', 'b': '#3f8fc0', 'o': '#2a6a96', 'S': '#dfe6f2', 's': GREY, 'k': GREY_DK})


# ------------------------------------------------------------------ desk and post

def mug():
    img = new(11, 10)
    for (x, y) in ((9, 2), (10, 3), (10, 4), (10, 5), (10, 6), (9, 7)):
        put(img, x, y, c('#c9503a'))
    shaded_ellipse(img, 4.7, 5, 4.7, 4.7, c('#ff8a6a'), c('#ffc4b0'), c('#e0654a'), outline=c('#c9503a'))
    disc(img, 4.7, 5, 3.0, c('#7a4a22'))
    disc(img, 4.7, 5, 2.2, c('#9a6634'))
    put(img, 3, 3, c('#d9b48a')); put(img, 4, 3, c('#d9b48a'))
    return img


def mouse():
    return A(["    k    ",
              "  ooooo  ",
              " oWWoWWo ",
              "oWWWoWWWo",
              "oWWWpWWWo",
              "oWWWoWWWo",
              "ooooooooo",
              "oWWWWWWWo",
              "oWWWWWWWo",
              "oWWWWWWso",
              " oWWWsso ",
              "  ooooo  "],
             {'W': '#f2f3f8', 's': '#d6d9e6', 'o': GREY_SH, 'p': '#8f7cff', 'k': GREY_DK})


def keycap():
    return A([" oooooooo ",
              "oTTTTTTTTo",
              "oTFFFFFFTo",
              "oTFFkkFFTo",
              "oTFkkkkFTo",
              "oTFFFFFFTo",
              "oTTTTTTTTo",
              "obbbbbbbbo",
              "obbbbbbbbo",
              " oooooooo "],
             {'T': '#dcd6ea', 'F': '#f6f3fc', 'b': '#b0a8c4', 'o': '#7a7290', 'k': '#8f7cff'})


def pushpin():
    img = new(8, 8)
    shaded_ellipse(img, 4, 4, 3.7, 3.7, c('#3d8bff'), c('#b8d8ff'), c('#2a66cc'), outline=c('#1c3f85'))
    rect(img, 3, 3, 2, 2, c('#8fc0ff'))
    put(img, 3, 3, C['white'])
    return img


def photo():
    return A(["ooooooooooo",
              "oWWWWWWWWWo",
              "oWSSSSyySWo",
              "oWSSSSyySWo",
              "oWSGGSSSSWo",
              "oWGGGGGSSWo",
              "oWGGGGGGGWo",
              "oWWWWWWWWWo",
              "oWWWWWWWWWo",
              "oWWWWWWWWWo",
              "ooooooooooo"],
             {'W': '#ffffff', 'o': EDGE, 'S': '#9fd0f0', 'G': '#8fd08a', 'y': '#ffd35c'})


def taperoll():
    img = new(11, 11)
    for y in range(11):
        for x in range(11):
            d = math.hypot(x + 0.5 - 5.5, y + 0.5 - 5.5)
            if d <= 5.3:
                col = c('#3fa898') if d > 4.3 else c('#7ed6c8')
                if d <= 3.1:
                    col = c('#e6d3ac')
                if d <= 2.1:
                    col = c('#b89a68')
                if d <= 1.3:
                    col = CLEAR
                put(img, x, y, col)
    put(img, 3, 2, c('#c8f2ea')); put(img, 2, 3, c('#c8f2ea'))
    return img


def stamp():
    img = new(10, 11)
    for y in range(11):
        for x in range(10):
            rim = x in (0, 9) or y in (0, 10)
            put(img, x, y, (c(EDGE) if (x + y) % 2 == 0 else CLEAR) if rim else C['white'])
    rect(img, 2, 2, 6, 7, c('#ffb37a'))
    rect(img, 2, 6, 6, 3, c('#8fd08a'))
    rect(img, 5, 3, 2, 2, c('#fff09a'))
    return img


def tag():
    return A(["  ooooooooooooo",
              " oTTTTTTTTTTTTo",
              "oTTTTtttttttTTo",
              "oTWTTTTTTTTTTTo",
              "oTWTTtttttTTTTo",
              "oTTTTTTTTTTTTTo",
              " oTTTTTTTTTTTTo",
              "  ooooooooooooo"],
             {'T': '#ecc488', 't': '#b07a3a', 'o': '#9a6a2e', 'W': '#ffffff'})


# ------------------------------------------------------------------ cloth and skate

def safetypin():
    return A(["  SSSSSSSSSSCC ",
              " S          CCC",
              "SsS         CCC",
              " S          ccc",
              "  ssssssssssCC "],
             {'S': GREY, 's': GREY_SH, 'C': '#7fb2ff', 'c': '#5a8ee0'})


def patch():
    img = new(11, 11)
    for y in range(11):
        for x in range(11):
            d = math.hypot(x + 0.5 - 5.5, y + 0.5 - 5.5)
            if d <= 5.3:
                put(img, x, y, c('#26304f') if d > 4.4 else c('#3d5a9a'))
    for k in range(12):
        a = k / 12 * math.tau
        put(img, int(5.5 + math.cos(a) * 3.8), int(5.5 + math.sin(a) * 3.8), c('#aebfe8'))
    for (x, y) in ((5, 3), (4, 4), (5, 4), (6, 4), (3, 5), (4, 5), (5, 5), (6, 5), (7, 5), (4, 6), (5, 6), (6, 6), (5, 7)):
        put(img, x, y, C['yel'])
    return img


def zip_pull():
    return A([" oooo ",
              "oSSSSo",
              "oS  So",
              "oS  So",
              "oSSSSo",
              " oSSo ",
              " oSSo ",
              "oSSSSo",
              "oShsSo",
              "oShsSo",
              "oSssSo",
              "oSSSSo",
              " oooo "],
             {'S': '#e6c05a', 'h': '#fff0b0', 's': '#b8862e', 'o': '#8a5f1a'})


def wheel():
    img = new(10, 10)
    shaded_ellipse(img, 5, 5, 4.8, 4.8, C['mint'], c('#d0ffe6'), C['mint_sh'], outline=c('#2f9a66'))
    disc(img, 5, 5, 2.2, c('#f7f1e7'))
    rect(img, 4, 4, 2, 2, c(GREY_DK))
    return img


def bolt():
    img = new(7, 7)
    shaded_ellipse(img, 3.5, 3.5, 3.4, 3.4, c(GREY), c('#dfe6f2'), c(GREY_SH), outline=c(GREY_DK))
    for i in range(2, 5):
        put(img, 3, i, c(GREY_DK)); put(img, i, 3, c(GREY_DK))
    return img


# ------------------------------------------------------------------ the set

def prop_set():
    """name -> sticker (art plus the white die-cut edge and shadow)."""
    raw = {
        'resistor': resistor(), 'capacitor': capacitor(), 'chip': chip(), 'led': led(),
        'coin': coin(), 'ticket': ticket(), 'joystick': joystick(), 'dpad': dpad(),
        'car': car(), 'cone': cone(), 'block': block(),
        'dice': dice(), 'meeple': meeple(), 'card': card(),
        'compass': compass(), 'key': key(), 'skull': skull(),
        'cherry': cherry(), 'fork': fork(), 'sandwich': sandwich(), 'melon': melon(),
        'quaver': quaver(), 'plectrum': plectrum(), 'metronome': metronome(),
        'adapter45': adapter45(), 'cassette': cassette(), 'headphones': headphones(),
        'bubble': bubble(), 'pow': pow_burst(), 'inkpot': inkpot(), 'brush': brush(), 'crayon': crayon(),
        'jigsaw_a': jigsaw('#a8d4f2', '#5a94c0', '#d6ecfa'), 'jigsaw_b': jigsaw('#a8d890', '#5f9a4a', '#d2efc2'),
        'planet': planet(), 'comet': comet(),
        'chalk': chalk('#fbf8ee', '#ddd6c4', '#b0a894'), 'chalk2': chalk('#ffc0d8', '#ec94b6', '#c0608a'),
        'duster': duster(), 'sponge': sponge(),
        'setsquare': setsquare(), 'divider': divider(), 'ruler': ruler(), 'cutter': cutter(), 'sharpener': sharpener(),
        'mug': mug(), 'mouse': mouse(), 'keycap': keycap(),
        'pushpin': pushpin(), 'photo': photo(), 'taperoll': taperoll(), 'stamp': stamp(), 'tag': tag(),
        'safetypin': safetypin(), 'patch': patch(), 'zip': zip_pull(), 'wheel': wheel(), 'bolt': bolt(),
    }
    return {name: stick(img) for name, img in raw.items()}


def main():
    root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    out = os.path.join(root, 'leapkin', 'art', 'decor')
    os.makedirs(out, exist_ok=True)
    props = prop_set()
    for name, img in props.items():
        assert min(img.size) <= 14, (name, img.size)
        img.save(os.path.join(out, f'{name}.png'))
    per_row = 12
    names = list(props)
    rows = (len(names) + per_row - 1) // per_row
    sheet = paper(per_row * 32 + 4, rows * 22 + 4)
    for i, name in enumerate(names):
        im = props[name]
        sheet.alpha_composite(im, (4 + (i % per_row) * 32 + (28 - im.width) // 2, 4 + (i // per_row) * 22 + (18 - im.height) // 2))
    os.makedirs(os.path.join(root, 'design', 'pixel'), exist_ok=True)
    scale(sheet, 4).save(os.path.join(root, 'design', 'pixel', 'props_preview.png'))
    print('props:', ' '.join(names))


if __name__ == '__main__':
    main()
