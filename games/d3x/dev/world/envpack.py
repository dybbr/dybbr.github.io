# 하늘 · 반사용 하늘 · 배경을 게임용으로 줄이기
import numpy as np, os, sys
from PIL import Image
O = '../../assets/tex/'; T = '/tmp/qa/'
for m in ('night', 'dusk', 'day'):
    p = T + f'sky_{m}.png'
    if os.path.exists(p): im = Image.open(p).convert('RGB'); w, h = im.size; im.crop((0, 0, w, h // 2)).save(O + f'sky_{m}.webp', quality=80, method=6)
    p = T + f'env_{m}.exr'
    if os.path.exists(p):
        import bpy; b = bpy.data.images.load(p); w, h = b.size; a = np.array(b.pixels[:], 'f').reshape(h, w, 4)[::-1, :, :3]; a = a.reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)); up = a[:h // 4]; k = .42 / max(1e-3, np.median(up.mean(-1)[up.mean(-1) > 0]) * .5 + up.mean() * .5) if m != 'day' else .55 / up.mean(); a = np.clip(a * k, 0, 60); s = (a / (1 + a)) ** (1 / 2.2); Image.fromarray((s * 255).round().astype('u1')).save(O + f'env_{m}.webp', quality=96, method=6); print(m, 'env', a.shape, 'k', round(float(k), 3), 'max', a.max())
    p = T + f'bg_{m}.png'
    if os.path.exists(p) and Image.open(p).size[0] >= 1600: Image.open(p).convert('RGB').save(O + f'bg_{m}.webp', quality=84, method=6)
print({f: os.path.getsize(O + f) // 1024 for f in sorted(os.listdir(O))})
