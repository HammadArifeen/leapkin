"""Build every Leapkin asset into the Godot project and the Devvit client.

Usage:  python tools/art/build_assets.py
Writes:
  leapkin/art/...                       (Godot)
  reddit/leapkin/public/art/...         (web)
  leapkin/font/leapkin.ttf, reddit/leapkin/public/fonts/leapkin.ttf
  design/pixel/assets_preview.png       (contact sheet, 3x)
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))

from PIL import Image  # noqa: E402

import chars  # noqa: E402
import things as T  # noqa: E402
import twists as TW  # noqa: E402
import props as P  # noqa: E402
import drift  # noqa: E402
from gen_art import logo, scale, paper, FONT, text, C  # noqa: E402

GODOT = os.path.join(ROOT, 'leapkin', 'art')
WEB = os.path.join(ROOT, 'reddit', 'leapkin', 'public', 'art')


def save(img, rel, web=False):
    for base in ([GODOT, WEB] if web else [GODOT]):
        p = os.path.join(base, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        img.save(p)


# ------------------------------------------------------------------ font

EXTRA = {
    ':': ["     ", "  #  ", "  #  ", "     ", "  #  ", "  #  ", "     "],
    '-': ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
    '/': ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
    '?': [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
    ',': ["     ", "     ", "     ", "     ", "     ", "  #  ", " #   "],
    "'": ["  #  ", "  #  ", "     ", "     ", "     ", "     ", "     "],
    '"': [" # # ", " # # ", "     ", "     ", "     ", "     ", "     "],
    '%': ["##  #", "##  #", "   # ", "  #  ", " #   ", "#  ##", "#  ##"],
    '(': ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
    ')': [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
    '_': ["     ", "     ", "     ", "     ", "     ", "     ", "#####"],
    '<': ["   # ", "  #  ", " #   ", "#    ", " #   ", "  #  ", "   # "],
    '>': [" #   ", "  #  ", "   # ", "    #", "   # ", "  #  ", " #   "],
    '=': ["     ", "     ", "#####", "     ", "#####", "     ", "     "],
    '&': [" ##  ", "#  # ", "#  # ", " ##  ", "# # #", "#  # ", " ## #"],
    '*': ["     ", "# # #", " ### ", "#####", " ### ", "# # #", "     "],
    ';': ["     ", "  #  ", "  #  ", "     ", "  #  ", "  #  ", " #   "],
    '@': [" ### ", "#   #", "# ###", "# # #", "# ###", "#    ", " ####"],
    '$': ["  #  ", " ####", "# #  ", " ### ", "  # #", "#### ", "  #  "],
    '★': ["  #  ", "  #  ", "#####", " ### ", " ### ", "## ##", "#   #"],  # star
    '♥': ["     ", "## ##", "#####", "#####", " ### ", "  #  ", "     "],  # heart
    '▲': ["     ", "  #  ", " ### ", "#####", "     ", "     ", "     "],  # up
    '▼': ["     ", "     ", "#####", " ### ", "  #  ", "     ", "     "],  # down
    '×': ["     ", "     ", "#   #", " # # ", "  #  ", " # # ", "#   #"],  # times
    '•': ["     ", "     ", " ### ", " ### ", " ### ", "     ", "     "],  # bullet
}


def build_font(paths):
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen

    glyphs = dict(FONT)
    glyphs.update(EXTRA)
    U = 100  # units per font pixel
    order = ['.notdef', 'space']
    cmap = {}
    names = {}
    for ch in glyphs:
        if ch == ' ':
            continue
        n = 'g%04x' % ord(ch)
        names[ch] = n
        order.append(n)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    cmap[32] = 'space'
    for ch, n in names.items():
        cmap[ord(ch)] = n
        if ch.isalpha() and ch.upper() == ch and ch.lower() != ch:
            cmap[ord(ch.lower())] = n
    fb.setupCharacterMap(cmap)
    gl = {}
    pen = TTGlyphPen(None)
    gl['.notdef'] = pen.glyph()
    gl['space'] = TTGlyphPen(None).glyph()
    for ch, n in names.items():
        pen = TTGlyphPen(None)
        rows = glyphs[ch]
        for y, row in enumerate(rows):
            for x, cc in enumerate(row):
                if cc == '#':
                    x0, x1 = x * U, (x + 1) * U
                    y1 = (7 - y) * U - U  # baseline at bottom row (row 6 sits on baseline)
                    y0, y1 = y1, y1 + U
                    y0 -= 0
                    pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
        gl[n] = pen.glyph()
    fb.setupGlyf(gl)
    adv = 600
    fb.setupHorizontalMetrics({n: (adv, 0) for n in order})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable({'familyName': 'Leapkin', 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    for p in paths:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        fb.save(p)


# ------------------------------------------------------------------ build

def main():
    previews = []

    # characters
    for cid in chars.ORDER:
        sh = chars.sheet(cid)
        save(sh, f'chars/{cid}.png', web=True)
        save(chars.silhouette(sh), f'chars/{cid}_locked.png', web=True)
        previews.append(sh)

    # pickups / hazards / fx
    items = {
        'hazards/gem.png': T.gem(),
        'hazards/bomb.png': T.bomb(),
        'hazards/grenade.png': T.gumball('grenade'),
        'hazards/splitter.png': T.gumball('splitter'),
        'hazards/shooter.png': T.shooter(),
        'hazards/bullet.png': T.bullet(),
        'hazards/emitter.png': T.emitter(),
        'hazards/tape.png': T.tape_tile(),
        'hazards/dash_white.png': T.dash_tile((255, 255, 255, 255)),
        'hazards/dash_red.png': T.dash_tile(C['red']),
        'hazards/ruler.png': T.ruler(),
        'hazards/warn.png': T.warn_arrow(),
        'hazards/snipper.png': T.strip([T.snipper(False), T.snipper(True)]),
        'hazards/pushpin.png': T.strip([T.pushpin(False), T.pushpin(True)]),
        'hazards/gloop.png': T.strip([T.gloop(i) for i in range(3)]),
        'hazards/glue.png': T.glue_puddle(),
        'hazards/pinwheel.png': T.strip([T.pinwheel(False), T.pinwheel(True)]),
        'fx/star.png': T.star_burst(),
        'fx/shadow.png': T.shadow_blob(),
        'fx/confetti.png': T.confetti(),
        'fx/puff.png': T.puff(),
    }
    web_too = {'hazards/gem.png', 'hazards/bomb.png', 'hazards/grenade.png', 'hazards/splitter.png', 'hazards/shooter.png',
               'hazards/snipper.png', 'hazards/pushpin.png', 'hazards/gloop.png', 'hazards/warn.png', 'hazards/ruler.png',
               'hazards/tape.png', 'fx/star.png', 'fx/confetti.png'}
    for rel, img in items.items():
        save(img, rel, web=rel in web_too)

    # maps
    for m in T.MAP_ORDER:
        save(T.arena_sheet(m), f'maps/{m}.png', web=True)
        thumb = os.path.join(WEB, 'maps', f'{m}_thumb.png')  # web only
        T.arena_thumb(m).save(thumb)
    for name, img in T.decor_set().items():
        save(img, f'decor/{name}.png')
    for name, img in P.prop_set().items():          # themed border props
        save(img, f'decor/{name}.png')
    for tid, img in TW.all_icons().items():
        save(img, f'twists/{tid}.png', web=True)

    # ui
    save(T.hop_button(False), 'ui/hop.png')
    save(T.hop_button(True), 'ui/hop_down.png')
    save(T.joy_base(), 'ui/joy_base.png')
    save(T.joy_knob(), 'ui/joy_knob.png')
    save(T.pill9(C['white'], C['ink']), 'ui/pill_white.png')
    save(T.pill9(C['red'], (122, 23, 32, 255)), 'ui/pill_red.png')
    save(T.pill9(C['yel'], C['yel_dk']), 'ui/pill_yellow.png')
    save(T.pill9(C['ink'], C['ink']), 'ui/pill_ink.png')
    lg = logo()
    save(lg, 'ui/logo.png', web=True)
    save(paper(64, 64), 'ui/paper.png', web=True)
    for m in T.MAP_ORDER:
        save(T.board(m, 64, 64), f'maps/{m}_board.png', web=True)

    # font
    build_font([os.path.join(ROOT, 'leapkin', 'font', 'leapkin.ttf'),
                os.path.join(ROOT, 'reddit', 'leapkin', 'public', 'fonts', 'leapkin.ttf')])

    # contact sheet
    W = 300
    rowsimgs = previews + [T.strip([items[k] for k in ('hazards/gem.png', 'hazards/bomb.png', 'hazards/grenade.png',
                                                       'hazards/splitter.png', 'hazards/shooter.png', 'hazards/bullet.png',
                                                       'hazards/emitter.png', 'hazards/warn.png', 'fx/star.png')]),
                           T.strip([items['hazards/snipper.png'], items['hazards/pushpin.png'], items['hazards/gloop.png'],
                                    items['hazards/glue.png'], items['hazards/pinwheel.png']]),
                           T.strip(list(T.decor_set().values())),
                           T.strip([T.hop_button(False), T.hop_button(True), T.joy_base(), T.joy_knob()]),
                           items['hazards/ruler.png']]
    H = sum(r.height + 4 for r in rowsimgs) + 4
    sheet = paper(max(W, max(r.width for r in rowsimgs) + 8), H)
    y = 4
    for r in rowsimgs:
        sheet.alpha_composite(r, (4, y))
        y += r.height + 4
    os.makedirs(os.path.join(ROOT, 'design', 'pixel'), exist_ok=True)
    scale(sheet, 3).save(os.path.join(ROOT, 'design', 'pixel', 'assets_preview.png'))
    maps = paper(len(T.MAP_ORDER) * 170 + 10, 228)
    for i, m in enumerate(T.MAP_ORDER):
        b = T.board(m, 168, 224)
        maps.alpha_composite(b, (4 + i * 170, 2))
        maps.alpha_composite(T.arena_sheet(m), (6 + i * 170, 6))
    scale(maps, 2).save(os.path.join(ROOT, 'design', 'pixel', 'maps_preview.png'))
    drift.main()   # Leapkin Drift: karts, bugs, shots, pickups, upgrade icons
    print('assets built')


if __name__ == '__main__':
    main()
