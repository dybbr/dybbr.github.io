"""귀로 박 맞춤 확인용: 곡 + 노트마다 '틱' → charts/<id>/preview-6k-normal.wav. 실행: python -I tools/preview.py"""
import json, wave
from pathlib import Path
import numpy as np, librosa

ROOT, SR = Path(__file__).resolve().parent.parent, 44100
tick = np.sin(2 * np.pi * 1800 * np.arange(int(.03 * SR)) / SR) * np.exp(-np.arange(int(.03 * SR)) / (.006 * SR))
for sid in json.loads((ROOT / "songs/index.json").read_text(encoding="utf-8")):
    y, _ = librosa.load(ROOT / "songs" / sid / "song.mp3", sr=SR, mono=True)
    y *= .6
    for t in {n["t"] for n in json.loads((ROOT / "charts" / sid / "6k-normal.json").read_text(encoding="utf-8"))["notes"]}:
        i = round(t * SR / 1000)
        y[i:i + len(tick)] += .5 * tick[:len(y) - i]
    out = ROOT / "charts" / sid / "preview-6k-normal.wav"
    with wave.open(str(out), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    print(out)
