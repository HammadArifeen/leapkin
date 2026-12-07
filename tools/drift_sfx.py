"""Leapkin Drift's tyre screech, made from scratch (the other drift sounds are
sfxr blips in leapkin/drift/sfx/).

    python tools/drift_sfx.py
"""
import math
import os
import random
import struct
import wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "leapkin", "drift", "sfx", "screech.wav")


def screech(seconds=0.42, seed=7):
    # a rubbery squeal: a wobbling tone with a scratchy band of noise under it,
    # quick attack, long tail
    rnd = random.Random(seed)
    n = int(RATE * seconds)
    out = []
    phase = 0.0
    lp = 0.0
    for i in range(n):
        t = i / RATE
        f = 1250 + 160 * math.sin(t * 2 * math.pi * 23) - 300 * t
        phase += 2 * math.pi * f / RATE
        tone = math.sin(phase) * 0.55 + math.sin(phase * 2.01) * 0.18
        lp += (rnd.uniform(-1, 1) - lp) * 0.35
        env = min(1.0, t / 0.02) * (1.0 - t / seconds) ** 1.6
        v = (tone + lp * 0.5) * env * 0.6
        out.append(max(0, min(255, int(128 + v * 127))))
    return bytes(out)


def main():
    with wave.open(OUT, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(1)
        w.setframerate(RATE)
        w.writeframes(screech())
    print("wrote", os.path.normpath(OUT))


if __name__ == "__main__":
    main()
