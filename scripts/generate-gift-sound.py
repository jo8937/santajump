"""Regenerate the tiny, original SantaJump gift chime (no third-party audio)."""
import math
import struct
import wave
from pathlib import Path

rate = 16000
frames = bytearray()
for i in range(round(rate * .24)):
    t = i / rate
    sample = 0.
    for start, note in [(0, 783.99), (.047, 1046.50), (.093, 1318.51)]:
        time = t - start
        if 0 <= time < .14:
            amp = min(1, time / .008) * math.exp(-time * 29) * min(1, (.14 - time) / .018)
            sample += amp * (.82 * math.sin(2 * math.pi * note * time)
                             + .18 * math.sin(4 * math.pi * note * time))
    frames += struct.pack('<h', round(sample * .23 * 32767))
with wave.open(str(Path(__file__).resolve().parents[1] / 'assets' / 'gift-chime.wav'), 'wb') as wav:
    wav.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
    wav.writeframes(frames)
