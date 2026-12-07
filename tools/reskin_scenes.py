"""One-shot reskin of the hop scenes to the Leapkin look.

Swaps hazard textures for the generated sticker art, remaps the old palette
to the Leapkin palette, and sets frame counts. Safe to re-run: it checks
before adding resources.
"""

import glob
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(ROOT)

PALETTE = {
    'Color( 0.964706, 0.458824, 0.478431, 1 )': 'Color( 0.94902, 0.278431, 0.247059, 1 )',      # danger red
    'Color( 0.909804, 0.717647, 0.588235, 1 )': 'Color( 1, 1, 1, 1 )',                            # hazard beige -> textured
    'Color( 0, 0, 0, 0.490196 )': 'Color( 0.176471, 0.0862745, 0.0196078, 0.3 )',                 # warm shadow
    'Color( 0.996078, 0.905882, 0.380392, 1 )': 'Color( 1, 0.372549, 0.635294, 1 )',              # orb yellow -> gem pink
    'Color( 0.968627, 0.462745, 0.133333, 1 )': 'Color( 1, 0.788235, 0.235294, 1 )',              # orange -> leapkin yellow
    'Color( 0.968627, 0.462745, 0.133333, 0 )': 'Color( 1, 1, 1, 0 )',
    'Color( 1, 0, 0.266667, 1 )': 'Color( 1, 1, 1, 1 )',                                          # bomb blink -> red frame
    'Color( 0.0941176, 0.0784314, 0.145098, 0.588235 )': 'Color( 0.164706, 0.113725, 0.054902, 0.35 )',
    'Color( 0.0941176, 0.0784314, 0.145098, 1 )': 'Color( 0.164706, 0.113725, 0.054902, 1 )',
    'Color( 1, 1, 1, 0.443137 )': 'Color( 0.94902, 0.278431, 0.247059, 0.7 )',                    # aim lines
    'Color( 0.894118, 0.231373, 0.266667, 1 )': 'Color( 0.94902, 0.278431, 0.247059, 1 )',
    'Color( 0.917647, 0.831373, 0.666667, 1 )': 'Color( 0.164706, 0.113725, 0.054902, 1 )',
}


def read(p):
    return open(p, encoding='utf-8').read()


def write(p, s):
    open(p, 'w', encoding='utf-8', newline='\n').write(s)


def ext(s, path, typ):
    """Ensure an ext_resource exists; return (text, id)."""
    m = re.search(r'\[ext_resource path="%s" type="%s" id=(\d+)\]' % (re.escape(path), typ), s)
    if m:
        return s, int(m.group(1))
    ids = [int(x) for x in re.findall(r'\[ext_resource [^\]]*id=(\d+)\]', s)]
    nid = max(ids + [0]) + 1
    line = '[ext_resource path="%s" type="%s" id=%d]\n' % (path, typ, nid)
    exts = list(re.finditer(r'\[ext_resource [^\]]*\]\n', s))
    pos = exts[-1].end() if exts else s.index('\n\n') + 1
    s = s[:pos] + line + s[pos:]
    s = re.sub(r'load_steps=(\d+)', lambda mm: 'load_steps=%d' % (int(mm.group(1)) + 1), s, count=1)
    return s, nid


def section(s, name, parent):
    if parent is None:
        pat = r'\[node name="%s" type="[^"]+"\]' % re.escape(name)
        m = re.search(pat, s)
    else:
        pat = r'\[node name="%s"[^\]]*parent="%s"[^\]]*\]' % (re.escape(name), re.escape(parent))
        m = re.search(pat, s)
    if not m:
        raise KeyError('%s/%s' % (parent, name))
    start = m.end()
    nxt = s.find('\n[', start)
    end = nxt if nxt != -1 else len(s)
    return m.start(), start, end


def setp(s, name, parent, prop, value):
    _, a, b = section(s, name, parent)
    body = s[a:b]
    pat = re.compile(r'^%s = .*$' % re.escape(prop), re.M)
    if pat.search(body):
        body = pat.sub('%s = %s' % (prop, value), body, count=1)
    else:
        body = '\n%s = %s' % (prop, value) + body
    return s[:a] + body + s[b:]


def tex(s, name, parent, path, **props):
    s, i = ext(s, path, 'Texture')
    s = setp(s, name, parent, 'texture', 'ExtResource( %d )' % i)
    for k, v in props.items():
        s = setp(s, name, parent, k, v)
    return s


A = 'res://leapkin/art/'


def main():
    # palette everywhere in gameplay scenes
    scenes = glob.glob('game/*.tscn') + glob.glob('framework/node_modules/**/*.tscn', recursive=True)
    for p in scenes:
        s = read(p)
        t = s
        for k, v in PALETTE.items():
            t = t.replace(k, v)
        if t != s:
            write(p, t)

    p = 'game/Orb.tscn'
    s = read(p)
    s = tex(s, 'Sprite', 'Visuals', A + 'hazards/gem.png', hframes='4', modulate='Color( 1, 1, 1, 1 )')
    s = tex(s, 'Blink', 'Visuals', A + 'hazards/gem.png', hframes='4', modulate='Color( 1, 1, 1, 0 )')
    s = tex(s, 'Shadow', '.', A + 'fx/shadow.png', position='Vector2( 0, 6 )')
    s = tex(s, 'Particles', '.', A + 'fx/confetti.png')
    s = tex(s, 'ExtraParticles', '.', A + 'fx/confetti.png')
    write(p, s)

    p = 'game/Bomb.tscn'
    s = read(p)
    s = tex(s, 'Sprite', '.', A + 'hazards/bomb.png', hframes='4')
    s = tex(s, 'Blink', '.', A + 'hazards/bomb.png', hframes='4', frame='2')
    s = tex(s, 'Shadow', '.', A + 'fx/shadow.png', position='Vector2( 0, 6 )')
    write(p, s)

    for p, kind in (('game/Grenade.tscn', 'grenade'), ('game/SplittingGrenade.tscn', 'splitter')):
        s = read(p)
        par = 'Visuals' if 'Grenade.tscn' == os.path.basename(p) else '.'
        s = tex(s, 'Sprite', par, A + 'hazards/%s.png' % kind)
        shpar = 'Visuals/ShadowContainer' if par == 'Visuals' else 'ShadowContainer'
        s = tex(s, 'Shadow', shpar, A + 'fx/shadow.png')
        write(p, s)

    p = 'game/Log.tscn'
    s = read(p)
    s = tex(s, 'Sprite', 'Node2D', A + 'hazards/ruler.png', modulate='Color( 1, 1, 1, 1 )',
            position='Vector2( 0, 0 )', scale='Vector2( 0.03125, 1 )')
    s = setp(s, 'Sprite2', 'Node2D', 'visible', 'false')
    s = setp(s, 'DropShadow2', 'Node2D', 'visible', 'false')
    write(p, s)

    p = 'game/Shooter.tscn'
    s = read(p)
    s = tex(s, 'Sprite', '.', A + 'hazards/shooter.png')
    write(p, s)

    p = 'game/Bullet.tscn'
    s = read(p)
    s = tex(s, 'Sprite', '.', A + 'hazards/bullet.png', modulate='Color( 1, 1, 1, 1 )')
    write(p, s)

    p = 'game/Laser.tscn'
    s = read(p)
    s = tex(s, 'Sprite', '.', A + 'hazards/emitter.png')
    s = tex(s, 'Sprite2', '.', A + 'hazards/emitter.png')
    s = tex(s, 'LaserLine', '.', A + 'hazards/tape.png', texture_mode='1', default_color='Color( 1, 1, 1, 1 )', width='5.0')
    s = tex(s, 'TargetLine', '.', A + 'hazards/dash_red.png')
    write(p, s)

    p = 'game/Level.tscn'
    s = read(p)
    s = s.replace('path="res://game/indicator.png"', 'path="res://leapkin/art/hazards/warn.png"')
    write(p, s)
    print('reskinned')


if __name__ == '__main__':
    main()
