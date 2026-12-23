"""Synthesize mono foley and musical cues, with a short diffuse cave response."""
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io.wavfile import write

out = Path(__file__).resolve().parents[2] / "mine/audio"
out.mkdir(exist_ok=True)
rate = 24000
rng = np.random.default_rng(1138)


def time(length):
    return np.arange(int(rate*length)) / rate


def noise(t, low, high):
    filt = butter(3, [low, high], btype="bandpass", fs=rate, output="sos")
    band = sosfilt(filt, rng.normal(size=t.shape))
    return band / np.std(band)


def tone(t, f, decay):
    return np.sin(2*np.pi*f*t)*np.exp(-t*decay)


def delay(a, offset):
    return np.roll(a, int(offset*rate))


def save(name, a, peak=0.75):
    t = time(0.39)
    response = noise(t, 240, 5400)*np.exp(-10*t)*0.009
    response[:480] = 0
    response[0] = 1
    wet = fftconvolve(a, response)
    write(out / (name+".wav"), rate, np.int16(peak*32766*wet/np.max(abs(wet))))


t = time(1)
save("swing", noise(t, 260, 1300) * np.exp(-((t-0.224)/0.058)**2), 0.34)
save("hit", noise(t, 320, 7100)*np.exp(-63*t) + tone(t, 139, 24)*1.6 +
     0.54*tone(t, 1852, 13) + 0.31*tone(t, 2870, 17) + 0.33*tone(t, 650, 26))
for name, count, span, pitch in [("break", 23, 0.23, 0.6), ("gravel", 37, 0.61, 1.25)]:
    rock = np.zeros_like(t)
    for _ in range(count):
        start = rng.random()**2*span
        freq = rng.uniform(168, 1320)*pitch
        piece = tone(t, freq, 67) + noise(t, freq, freq*4)*np.exp(-t*96)
        rock += delay(piece, start) * (1-start/span)
    save(name, rock + noise(t, 55*pitch, 330*pitch)*np.exp(-13*t), 0.69 if name == "break" else 0.33)
for name, notes in {
    "start": [330, 494], "gold": [1047, 1568], "diamond": [784, 1175, 1568],
    "emerald": [659, 988, 1319], "aether": [740, 988, 1480, 1976],
    "warning": [185, 156], "collect": [523, 659, 784, 1047, 1568]
}.items():
    notes_mix = 0
    for i, hz in enumerate(notes):
        bell = tone(t, hz, 8) + tone(t, hz*2.006, 13)*0.38 + tone(t, hz*3.13, 20)*0.16
        notes_mix += delay(bell * (1-np.exp(-850*t)), i*0.083)
    save(name, notes_mix, 0.31)
t = time(1.5)
save("blast", noise(t, 42, 160)*np.exp(-4.6*t) + noise(t, 240, 6400)*np.exp(-17*t)
     + 1.7*tone(t, 48+64*np.exp(-10*t), 5), 0.95)
t = time(12)
cave = noise(t, 48, 96) + 0.24*noise(t, 240, 365)*(1+np.cos(2*np.pi*t/6))
for start in [1.3, 1.57, 5.8, 9.21]:
    cave += delay(tone(t, 510+1260*t, 14), start)
cave *= np.clip(np.minimum(t, 12-t)*3, 0, 1)
write(out/"cave.wav", rate, np.int16(5500*cave/np.max(abs(cave))))
