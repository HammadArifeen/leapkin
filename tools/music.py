"""Leapkin's two background loops, synthesised from scratch (no samples).

  hop.ogg    96 BPM, C major: a cozy desk-top tune. Plucked arpeggios, a
             round bass and a soft lead from bar 5.
  drift.ogg  128 BPM, A minor: a steady drive. Pulsing bass, 16th-note arps,
             soft drums, and a quiet hook in the second half.

Both are 16 bars and loop seamlessly (the tail of the last bar is folded back
onto the start). They are mixed quiet on purpose: music sits under the sound
effects, never over them.

Usage:  python tools/music.py
Writes leapkin/music/hop.ogg and leapkin/music/drift.ogg (needs ffmpeg).
"""

import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 22050
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'leapkin', 'music')
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12.0)


# ------------------------------------------------------------------ voices

def additive(f, n, harmonics, vib=0.0):
    """A soft (band-limited) wave: sum of sine harmonics [(k, amp), ...]."""
    t = np.arange(n) / SR
    ph = 2 * np.pi * f * t
    if vib:
        ph = ph + vib * np.sin(2 * np.pi * 5.0 * t) * np.clip(t / 0.25, 0, 1)
    out = np.zeros(n)
    for k, a in harmonics:
        if f * k < SR / 2 - 500:
            out += a * np.sin(ph * k)
    return out


SQUARE = [(1, 1.0), (3, 1 / 3), (5, 1 / 5), (7, 1 / 7)]          # soft square
PULSE = [(1, 1.0), (2, 0.45), (3, 0.3), (4, 0.18), (5, 0.12)]     # brighter pluck
TRI = [(1, 1.0), (3, 1 / 9), (5, 1 / 25)]
SINE = [(1, 1.0), (2, 0.08)]


def adsr(n, a=0.005, d=0.1, s=0.6, r=0.05):
    e = np.full(n, s)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = max(1, min(na, n))
    e[:na] = np.linspace(0, 1, na)
    if nd and na < n:
        m = min(nd, n - na)
        e[na:na + m] = np.linspace(1, s, nd)[:m]
    if nr and n > nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def pluck(n, decay=6.0):
    t = np.arange(n) / SR
    e = np.exp(-t * decay)
    a = min(n, int(0.003 * SR))
    e[:a] *= np.linspace(0, 1, a)
    return e


def kick(n):
    t = np.arange(n) / SR
    f = 45 + 75 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 14)


def hat(n):
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.diff(x, prepend=0)          # crude high-pass
    return x * np.exp(-t * 60) * 0.35


def snare(n):
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 25)
    noise = np.diff(rng.standard_normal(n), prepend=0) * np.exp(-t * 18) * 0.4
    return tone * 0.5 + noise


class Track:
    def __init__(self, bpm, bars):
        self.beat = 60.0 / bpm
        self.len = int(round(bars * 4 * self.beat * SR))
        self.buf = np.zeros(self.len + SR * 2)   # room for tails, folded later

    def at(self, beat):
        return int(round(beat * self.beat * SR))

    def add(self, beat, x, gain):
        i = self.at(beat)
        self.buf[i:i + len(x)] += x * gain

    def note(self, beat, midi, beats, voice, gain, env='adsr', vib=0.0, decay=6.0):
        n = max(1, int(beats * self.beat * SR))
        x = additive(hz(midi), n, voice, vib)
        if env == 'pluck':
            x *= pluck(n, decay)
        else:
            x *= adsr(n, s=0.7, r=min(0.08, beats * self.beat * 0.3))
        self.add(beat, x, gain)

    def loop(self):
        out = self.buf[:self.len].copy()
        tail = self.buf[self.len:]
        out[:len(tail)] += tail[:self.len]
        return out


def master(x, target_rms_db=-21.0):
    x = x - np.mean(x)
    rms = np.sqrt(np.mean(x ** 2))
    x = x * (10 ** (target_rms_db / 20.0) / max(rms, 1e-9))
    return np.tanh(x * 1.2) / np.tanh(1.2)      # gentle soft clip, no harsh peaks


def save(name, x):
    os.makedirs(OUT, exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, name + '.wav')
        with wave.open(wav, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        out = os.path.join(OUT, name + '.ogg')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '1', out],
                       check=True)
    print(name, f'{len(x) / SR:.1f}s', os.path.getsize(out) // 1024, 'KB')


# ------------------------------------------------------------------ hop

CHORDS_HOP = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62])]  # C Am F G

# (beat in bar, midi, beats)
PHRASE_A = [
    [(0, 76, 1), (1, 79, 1), (2, 76, .5), (2.5, 74, .5), (3, 72, 1)],
    [(0, 69, 1), (1, 72, 1), (2, 76, 2)],
    [(0, 77, 1), (1, 76, .5), (1.5, 74, .5), (2, 72, 1), (3, 69, 1)],
    [(0, 71, 1), (1, 74, 1), (2, 67, 2)],
]
PHRASE_B = [
    [(0, 79, 1), (1, 76, 1), (2, 72, 1), (3, 76, 1)],
    [(0, 81, 2), (2, 79, 1), (3, 76, 1)],
    [(0, 77, 1), (1, 81, 1), (2, 79, .5), (2.5, 77, .5), (3, 76, 1)],
    [(0, 74, 1), (1, 71, 1), (2, 72, 2)],
]


def hop():
    t = Track(96, 16)
    for bar in range(16):
        root, tones = CHORDS_HOP[bar % 4]
        b0 = bar * 4
        # round bass: root, root, fifth, root
        for i, m in enumerate((root, root, root + 7, root + 12 if bar % 2 else root)):
            t.note(b0 + i, m, 0.9, TRI, 0.30, env='pluck', decay=4.0)
        # plucked arpeggio in eighths
        arp = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1], tones[0], tones[1]]
        for i, m in enumerate(arp):
            t.note(b0 + i * 0.5, m, 0.5, PULSE, 0.075, env='pluck', decay=9.0)
        # soft drums: kick on 1 and 3, a hat tick on the offbeats
        if bar >= 2:
            for k in (0, 2):
                t.add(b0 + k, kick(int(0.25 * SR)), 0.28)
            for i in range(4):
                t.add(b0 + i + 0.5, hat(int(0.05 * SR)), 0.10)
        # lead from bar 5: phrase A, B, A
        if bar >= 4:
            phrase = PHRASE_B if 8 <= bar < 12 else PHRASE_A
            for (bt, m, ln) in phrase[bar % 4]:
                t.note(b0 + bt, m, ln * 0.95, SINE, 0.12, vib=0.25)
    return master(t.loop(), -22.0)


# ------------------------------------------------------------------ drift

CHORDS_DRIFT = [(45, [57, 60, 64]), (41, [53, 57, 60]), (48, [55, 60, 64]), (43, [55, 59, 62])]  # Am F C G

HOOK = [
    [(0, 69, .5), (.5, 72, .5), (1, 76, 1), (2, 74, .5), (2.5, 72, .5), (3, 69, 1)],
    [(0, 72, 1), (1, 69, 1), (2, 72, .5), (2.5, 74, .5), (3, 76, 1)],
    [(0, 76, 1), (1, 79, 1), (2, 76, .5), (2.5, 74, .5), (3, 72, 1)],
    [(0, 74, 2), (2, 71, 1), (3, 67, 1)],
]
HOOK_END = [(0, 74, 1), (1, 76, 1), (2, 71, 2)]


def drift():
    t = Track(128, 16)
    for bar in range(16):
        root, tones = CHORDS_DRIFT[bar % 4]
        b0 = bar * 4
        # pulsing eighth-note bass with an octave hop
        for i in range(8):
            m = root + (12 if i in (3, 6) else 0)
            t.note(b0 + i * 0.5, m, 0.45, SQUARE, 0.16, env='pluck', decay=7.0)
            t.note(b0 + i * 0.5, m - 12, 0.45, TRI, 0.16, env='pluck', decay=5.0)
        # 16th arps, up and back
        arp = [tones[0], tones[1], tones[2], tones[0] + 12]
        arp = arp + arp[::-1]
        for i in range(16):
            t.note(b0 + i * 0.25, arp[i % 8] + 12, 0.25, PULSE, 0.045, env='pluck', decay=14.0)
        # drums
        for k in (0, 2, 3.5) if bar % 4 == 3 else (0, 2):
            t.add(b0 + k, kick(int(0.25 * SR)), 0.32)
        for k in (1, 3):
            t.add(b0 + k, snare(int(0.18 * SR)), 0.11)
        for i in range(8):
            t.add(b0 + i * 0.5, hat(int(0.04 * SR)), 0.07 if i % 2 else 0.04)
        # a quiet hook in the second half
        if bar >= 8:
            phrase = HOOK[bar % 4] if bar != 15 else HOOK_END
            for (bt, m, ln) in phrase:
                t.note(b0 + bt, m, ln * 0.9, SQUARE, 0.06, vib=0.2)
                t.note(b0 + bt, m + 12, ln * 0.9, SINE, 0.03)
    return master(t.loop(), -22.0)


if __name__ == '__main__':
    save('hop', hop())
    save('drift', drift())
