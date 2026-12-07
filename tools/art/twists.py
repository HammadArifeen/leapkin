"""Daily twist icons: one 1 px sticker per twist (about 16x16), drawn from grids."""

import math

from gen_art import C, new, put, rgba
from things import stick

PAL = {
    'k': C['ink'], 'w': C['white'],
    'y': C['yel'], 'Y': C['yel_hi'], 'o': C['yel_sh'], 'd': C['yel_dk'],
    'r': C['red'], 'R': C['red_hi'], 's': C['red_sh'],
    'p': C['pink'], 'P': C['pink_hi'], 'q': C['pink_sh'],
    'b': rgba('#8fd3ff'), 'B': rgba('#3f86e0'), 'i': rgba('#e4f6ff'),
    'g': rgba('#c9d0dc'), 'G': rgba('#7d8698'),
    'm': C['mint'], 'M': C['mint_sh'],
    'l': rgba('#b99cff'), 'L': rgba('#7d5fd6'),
    'n': rgba('#8a5a2b'), 'N': rgba('#5c3a17'),
}

GRIDS = {
    'bighops': [
        "......kk......",
        ".....kYyk.....",
        "....kYyyok....",
        "...kYyyyyok...",
        "..kYyyyyyyok..",
        "..kkkkyyokkk..",
        ".....kyyok....",
        ".....kyyok....",
        ".....kyyok....",
        ".....kkkkk....",
        "..............",
        ".g.ww.....ww.g",
        "gGgwww...wwwgG",
        "nnnnnnnnnnnnnn",
    ],
    'gemrain': [
        "....kkkkk.....",
        "..kkwwwwwkk...",
        ".kwwwwwwwwwk..",
        "kwwwwwwwwwwwkk",
        "kwiwwwwwwwwwwk",
        "kgiiiiiiiiiigk",
        ".kkggggggggkk.",
        "...kkkkkkkk...",
        "..............",
        "..kpk....kpk..",
        ".kPpqk..kPpqk.",
        "..kqk.kpk.kqk.",
        "...k.kPpqk.k..",
        "......kqk.....",
    ],
    'magnet': [
        ".kkkk....kkkk.",
        ".kwwk....kwwk.",
        ".kggk....kggk.",
        ".kkkk....kkkk.",
        ".kRrk....kRrk.",
        ".kRrk....kRrk.",
        ".kRrk....krsk.",
        ".kRrk....krsk.",
        ".kRrrk..krrsk.",
        ".kkRrrkkrrssk.",
        "..kkrrrrrssk..",
        "...kksssskk...",
        ".....kkkk.....",
        "..............",
    ],
    'zippy': [
        "........kkkkk.",
        ".......kYyyk..",
        "......kYyyk...",
        ".....kYyyk....",
        "....kYyyyk....",
        "...kYyyyykkkk.",
        "..kkkkkyyyyyk.",
        "......kyyyok..",
        ".....kyyyok...",
        "....kyyook....",
        "...kyyok......",
        "...kyok.......",
        "..kyok........",
        "..kkk.........",
    ],
    'ice': [
        "......B.......",
        "....B.B.B.....",
        ".....BbB......",
        ".B....B....B..",
        "..BB..B..BB...",
        "...BB.B.BB....",
        "BBBBBBiBBBBBB.",
        "...BB.B.BB....",
        "..BB..B..BB...",
        ".B....B....B..",
        ".....BbB......",
        "....B.B.B.....",
        "......B.......",
        "..............",
    ],
    'windy': [
        "..............",
        "........kkk...",
        ".......kbbbk..",
        "..kkkkkkkk.bk.",
        ".kbbbbbbbbbbk.",
        "..kkkkkkkkkk..",
        "..............",
        "kkkkkkkkkkkk..",
        "kbbbbbbbbbbbk.",
        ".kkkkkkkkk.bk.",
        "......kbbbbk..",
        ".......kkkk...",
        "..kkkkkkk.....",
        ".kbbbbbbbk....",
    ],
    'tiny': [
        "...kkkkkk.....",
        "..kiiiiiik....",
        ".kiwiiiiiik...",
        "kiwii.m.iiik..",
        "kiii.kyk.iik..",
        "kiii.yyy.iik..",
        "kiiii.o.iiik..",
        ".kiiiiiiiik...",
        "..kiiiiiikk...",
        "...kkkkkkGGk..",
        "..........kGGk",
        "...........kGG",
        "............kG",
        "..............",
    ],
    'paint': [
        "...........kk.",
        "..........kGGk",
        ".........kGGk.",
        "........kGGk..",
        ".......kook...",
        "......kyook...",
        "....kkkyok....",
        "...kPppkk.....",
        "..kPpppk......",
        "..kpppqk......",
        ".kppqqk.......",
        ".kpqkk........",
        "..kk.....kpk..",
        "........kpqk..",
    ],
    'boing': [
        "..kkkkkkkkkk..",
        "..kRRrrrrrsk..",
        "..kkkkkkkkkk..",
        "....kgggGk....",
        "...kgGGGGGk...",
        "....kgggGk....",
        "...kgGGGGGk...",
        "....kgggGk....",
        "...kgGGGGGk...",
        "....kgggGk....",
        "..kkkkkkkkkk..",
        "..kNnnnnnnNk..",
        "..kkkkkkkkkk..",
        "..............",
    ],
}


def from_grid(rows):
    img = new(len(rows[0]), len(rows))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in PAL:
                put(img, x, y, PAL[ch])
    return img


def moon():
    """Crescent moon with a twinkle."""
    img = new(14, 14)
    inside = set()
    for y in range(14):
        for x in range(14):
            px, py = x + 0.5, y + 0.5
            if math.hypot(px - 6.5, py - 7.5) <= 6.2 and math.hypot(px - 9.6, py - 5.4) > 5.0:
                inside.add((x, y))
    for (x, y) in inside:
        edge = any((x + dx, y + dy) not in inside for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        col = C['yel_dk'] if edge else C['yel']
        if not edge and x <= 3:
            col = C['yel_hi']
        if not edge and y >= 10 and x >= 5:
            col = C['yel_sh']
        put(img, x, y, col)
    for (x, y) in ((11, 9), (10, 10), (11, 10), (12, 10), (11, 11)):
        put(img, x, y, C['yel_hi'])
    put(img, 12, 2, C['white'])
    return img


ORDER = ['moon', 'bighops', 'gemrain', 'magnet', 'zippy', 'ice', 'windy', 'tiny', 'paint', 'boing']


def icon(tid):
    raw = moon() if tid == 'moon' else from_grid(GRIDS[tid])
    return stick(raw, shadow=(1, 1))


def all_icons():
    return {t: icon(t) for t in ORDER}
