"""The office video's background music, made from scratch (no licences).

Calm and steady: warm chords, a soft plucked pattern, bass and a light beat
that comes in when the team starts producing. 24 bars at 96 bpm = 60 s, and
the tails wrap around so it loops without a cut.

    python music.py <out.wav>
"""
import sys
import wave

import numpy as np

SR = 48_000
BEAT = 60 / 96
N = 60 * SR
rng = np.random.default_rng(7)
left, right, wet = np.zeros(N), np.zeros(N), np.zeros(N)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def put(sound, at, gain, pan=0.0, send=0.0):
    i = (int(at * SR) + np.arange(len(sound))) % N
    np.add.at(left, i, sound * gain * np.sqrt((1 - pan) / 2))
    np.add.at(right, i, sound * gain * np.sqrt((1 + pan) / 2))
    np.add.at(wet, i, sound * gain * send)


def pad(note, length):
    t = np.arange(int((length + 1.6) * SR)) / SR
    f = hz(note)
    tone = sum(np.sin(2 * np.pi * f * d * t + p) + 0.28 * np.sin(4 * np.pi * f * d * t) + 0.09 * np.sin(6 * np.pi * f * d * t) for d, p in ((0.998, 0), (1.002, 1.7)))
    return tone * np.minimum(1, t / 0.7) * np.clip((length + 1.6 - t) / 1.6, 0, 1) ** 1.5


def pluck(note, decay=0.42):
    t = np.arange(int(1.6 * SR)) / SR
    f = hz(note)
    tone = np.sin(2 * np.pi * f * t + 1.1 * np.exp(-t / 0.05) * np.sin(4 * np.pi * f * t)) + 0.18 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.12)
    return tone * np.minimum(1, t / 0.004) * np.exp(-t / decay)


def bass(note, length):
    t = np.arange(int(length * SR)) / SR
    f = hz(note)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.minimum(1, t / 0.012) * np.exp(-t / 0.7) * np.clip((length - t) / 0.05, 0, 1)


def kick():
    t = np.arange(int(0.32 * SR)) / SR
    return np.sin(2 * np.pi * (48 * t + 3.2 * (1 - np.exp(-t / 0.028)))) * np.exp(-t / 0.1)


def noise(length, decay, low):
    n = rng.standard_normal(int(length * SR))
    spectrum = np.fft.rfft(n)
    spectrum[np.fft.rfftfreq(len(n), 1 / SR) < low] = 0
    return np.fft.irfft(spectrum, len(n)) * np.exp(-np.arange(len(n)) / SR / decay)


# F – G – Em7 – Am7: open and forward-looking, never quite closing.
CHORDS = [(41, [57, 60, 64, 67]), (43, [59, 62, 67, 69]), (40, [55, 59, 62, 67]), (45, [57, 60, 64, 71])]
STEPS = [0, 2, 1, 3, 2, 1, 3, 2]
MELODY = {8: [(0, 76), (1.5, 79), (3, 77)], 9: [(0, 74), (2, 71)], 10: [(0, 74), (1.5, 79), (3, 76)], 11: [(0, 72)],
          14: [(0, 76), (1.5, 79), (3, 81)], 15: [(0, 79), (2, 76)], 16: [(0, 77), (1.5, 76), (3, 72)], 17: [(0, 74), (2, 79)],
          20: [(0, 76), (1.5, 79), (3, 84)], 21: [(0, 83), (2, 79)], 22: [(0, 79), (2, 76)], 23: [(0, 76)]}
for bar in range(24):
    start = bar * 4 * BEAT
    root, notes = CHORDS[bar % 4]
    for k, n in enumerate(notes):
        put(pad(n, 4 * BEAT), start, 0.03, (k - 1.5) * 0.4, 0.35)
    for s, step in enumerate(STEPS):
        loud = 0.075 if s % 4 == 0 else 0.052
        put(pluck(notes[step] + 12), start + s * BEAT / 2, loud * (0.65 if bar < 2 or bar > 21 else 1), 0.35 if s % 2 else -0.35, 0.5)
    if bar >= 2:
        for b, n in ((0, root), (1.5, root), (2, root), (3.5, root + 7)):
            put(bass(n, 1.2 * BEAT), start + b * BEAT, 0.14)
    beat = 4 <= bar < 8 or 10 <= bar < 22  # it rests while the work is approved
    if beat:
        for b in (0, 2):
            put(kick(), start + b * BEAT, 0.24)
        for b in (1, 3):
            put(noise(0.16, 0.045, 1800), start + b * BEAT, 0.022, 0.1, 0.4)
        for b in range(8):
            put(noise(0.05, 0.014, 7000), start + b * BEAT / 2, 0.014 if b % 2 else 0.007, -0.2)
    for b, n in MELODY.get(bar, []):
        put(pluck(n, 0.8), start + b * BEAT, 0.07, 0.05, 0.7)

# A soft room, added in a circle so the end rings into the beginning.
for channel, seed in ((left, 1), (right, 2)):
    r = np.random.default_rng(seed)
    n = int(1.9 * SR)
    room = np.zeros(N)
    room[:n] = r.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.5)
    spectrum = np.fft.rfft(room)
    spectrum *= 1 / (1 + (np.fft.rfftfreq(N, 1 / SR) / 3500) ** 2)
    room = np.fft.irfft(spectrum, N)
    channel += np.fft.irfft(np.fft.rfft(wet) * np.fft.rfft(room / np.sqrt((room**2).sum())), N) * 0.5

mix = np.tanh(np.stack([left, right], 1) * 1.6)
mix *= 0.7 / np.abs(mix).max()
with wave.open(sys.argv[1], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((mix * 32767).astype("<i2").tobytes())
