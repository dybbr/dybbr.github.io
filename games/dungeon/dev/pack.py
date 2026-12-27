# [D58-02] 주루 던전 그림 묶기: tiles.py · icons.py 가 찍은 그림 + 다른 게임의 캐릭터 그림(steal · crossing · numbase) → assets/*.webp, atlas.js
#   python3 pack.py   (Pillow · numpy 필요)
import json, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); G = HERE + '/../../'; A = HERE + '/../assets/'; T = '/tmp/dg/'; atlas = {}
def shelf(items, W, pad=3):                                           # [(이름, 그림, 발 자리 x, y)] → 선반 채우기
    items = sorted(items, key=lambda i: -i[1].height); x = y = h = 0; pos = []
    for n, im, ax, ay in items:
        if x + im.width > W: x = 0; y += h + pad; h = 0
        pos.append((n, im, x, y, ax, ay)); x += im.width + pad; h = max(h, im.height)
    out = Image.new('RGBA', (W, y + h)); m = {}
    for n, im, x, y, ax, ay in pos: out.paste(im, (x, y)); m[n] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]
    return out, m
def fit(im, ax, ay, s): w, h = round(im.width * s), round(im.height * s); return im.resize((w, h), Image.LANCZOS), ax * s, ay * s
def trim(im, ax, ay): b = im.getbbox(); return im.crop(b), ax - b[0], ay - b[1]
# ---------- 캐릭터 ----------
J = json.load(open(G + 'steal/assets/atlas.json')); I = []
for sheet, key, names, s in (('bk', 'bk', ['run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'dive', 'slide', 'ready', 'safe', 'out'], .44), ('rivals', 'rv', ['field', 'tag', 'catcher', 'cat0', 'cat1', 'cat2', 'cat3', 'rabbit0', 'rabbit1', 'rabbit2', 'rabbit3'], .43)):
    src = Image.open(G + f'steal/assets/{sheet}.webp').convert('RGBA')
    for n in names: x, y, w, h, ax, ay = J[key][n]; im, ax, ay = fit(src.crop((x, y, x + w, y + h)), ax, ay, s); I.append((('b_' if key == 'bk' else '') + n, *trim(im, ax, ay)))
for f, n, h in (('crossing/assets/bk-back', 'b_back', 184), ('crossing/assets/bk-idle', 'b_idle', 184), ('crossing/assets/bk-cheer', 'b_cheer', 190), ('crossing/assets/bk-win', 'b_win', 184)):
    im = Image.open(G + f + '.webp').convert('RGBA'); im, ax, ay = fit(im, im.width / 2, im.height * .985, h / im.height); I.append((n, *trim(im, ax, ay)))
# 너구리는 원래 투수판(흙더미) 위에 서 있는 그림 → 던전을 돌아다니므로 신발만 남기고 흙더미를 오려 냄
SHOE = {'rac': ('idle', 366, [(121.6, 360), (122, 368), (123.6, 375.5), (128, 378), (140, 378.9), (154, 379.3), (166, 379), (175, 377.6), (178.4, 371), (178.8, 360)]), 'racL': ('laugh', 366, [(123.6, 360), (124, 369), (125.6, 377), (130, 379.4), (145, 380), (157, 380.2), (170, 379.7), (178.6, 378.6), (181, 372), (181.4, 360)]),
        'racS': ('shock', 364, [(154, 360), (157.6, 368), (158.4, 377), (161, 381.4), (167, 383.8), (180, 386.8), (190, 387.6), (205, 387.4), (211, 384), (212.8, 376), (211, 367), (204, 360)])}
# 결승 상대 「너구리 감독」은 같은 그림의 남색을 빨강, 주황을 노랑으로 바꾼 것 (3D 감독과 같은 색). KEEP = 색을 그대로 둘 자리(눈 · 글러브 · 땀방울 · 공)
KEEP = {'idle': [[(84, 88), (140, 88), (146, 136), (86, 136)], [(160, 132), (200, 128), (238, 150), (236, 206), (186, 216), (152, 186)]], 'laugh': [[(214, 104), (292, 104), (292, 190), (240, 190), (214, 160)]],
        'shock': [[(66, 108), (166, 108), (170, 172), (66, 172)], [(0, 132), (40, 132), (40, 184), (0, 184)], [(166, 80), (292, 80), (292, 212), (214, 212), (188, 170), (166, 130)], [(238, 200), (292, 200), (292, 290), (238, 290)]]}
def boss(im, f):
    sm = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1); a = np.asarray(im).astype(np.float32); c = a[..., :3] / 255; r, g, b = c[..., 0], c[..., 1], c[..., 2]; mx = c.max(-1); d = mx - c.min(-1) + 1e-6; s = d / (mx + 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; m = Image.new('L', im.size, 255); dr = ImageDraw.Draw(m); [dr.polygon(p, fill=0) for p in KEEP[f]]; k = np.asarray(m) / 255
    navy = sm(h, 196, 212) * (1 - sm(h, 250, 264)) * sm(s, .16, .36) * k; soft = np.asarray(Image.fromarray((navy * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))) / 255; dark = (1 - sm(mx, .15, .3)) * k; navy = navy * (1 - dark) + soft * dark   # 모자챙 밑처럼 아주 어두운 곳은 얼룩지지 않게 부드럽게
    hi = sm(mx, .42, .9); v = np.clip(mx * 1.62 + .13 * sm(mx, .1, .25), 0, 1); red = np.stack([v, v * (.1 + .52 * hi), v * (.13 + .52 * hi)], -1); org = sm(h, 8, 16) * (1 - sm(h, 38, 46)) * sm(s, .62, .8) * sm(mx, .55, .75) * k
    yel = np.stack([mx, mx * (.66 + .2 * (1 - s) + .22 * sm(g / (r + 1e-6), .25, .62)), mx * (.06 + .75 * (1 - s))], -1); c = c + (red - c) * navy[..., None]; c = c + (yel - c) * org[..., None]; a[..., :3] = np.clip(c, 0, 1) * 255; return Image.fromarray(a.round().astype(np.uint8), 'RGBA')
for n, (f, y0, pg), re in [(n, v, 0) for n, v in SHOE.items()] + [(n.replace('rac', 'bos'), v, 1) for n, v in SHOE.items()]:
    im = Image.open(G + f'numbase/assets/rac-{f}.webp').convert('RGBA'); im = boss(im, f) if re else im; w, h = im.size; m = Image.new('L', (w * 4, h * 4), 0); d = ImageDraw.Draw(m); d.rectangle([0, 0, w * 4, y0 * 4], fill=255); d.polygon([(x * 4, y * 4) for x, y in pg], fill=255)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m.resize((w, h), Image.LANCZOS))); fx = sum(x for x, _ in pg) / len(pg); im, ax, ay = fit(im, (w / 2 + fx) / 2, max(y for _, y in pg) - 3, 214 / h); I.append((n, *trim(im, ax, ay)))
im = Image.open(G + 'catch/assets/gold.webp').convert('RGBA'); im = im.crop(im.getbbox()); I.append(('gold', *fit(im, im.width / 2, im.height / 2, 104 / im.height))); im = Image.open(G + 'crossing/assets/glove.webp').convert('RGBA'); I.append(('glove', *fit(im, im.width / 2, im.height / 2, 120 / im.height)))
im = Image.open(G + 'crossing/assets/ball.webp').convert('RGBA'); I.append(('ball', *fit(im, im.width / 2, im.height / 2, 60 / im.height)))
out, atlas['ch'] = shelf(I, 1240); out.save(A + 'chars.webp', quality=86, method=6); print('chars', out.size, os.path.getsize(A + 'chars.webp'))
# ---------- 벽 덩어리 · 바닥 조각 (한 칸 = 135px, 자리 = 칸 왼쪽 위) ----------
K = 135; I = []
for t in ('grass', 'rain', 'brick', 'dome'):
    im = Image.open(T + f'blocks_{t}.png'); ox, oy = .25 * K, .6 * K
    for v in range(3): a, b = ox + v * 2 * K - 20, ox + (v * 2 + 1) * K + 20; c = im.crop((round(a), 0, round(b), im.height)); I.append((f'{t}{v}', *trim(c, 20, oy)))
im = Image.open(T + 'parts.png'); ox, oy = .25 * K, .35 * K
for i, n in enumerate(('wet', 'door', 'base', 'home', 'ice')): a = ox + i * 2 * K; c = im.crop((round(a), round(oy), round(a + K), round(oy + K))); I.append((n, c, 0, 0))
out, atlas['ti'] = shelf(I, 1000); out.save(A + 'tiles.webp', quality=88, method=6); print('tiles', out.size, os.path.getsize(A + 'tiles.webp'))
# ---------- 아이콘 ----------
im = Image.open(T + 'icons.png'); n = 14; w = im.height; S = 128; out = Image.new('RGBA', (S * 7, S * 2)); m = {}
for i, k in enumerate(['shoe', 'ice', 'helm', 'mag', 'gbat', 'clock', 'vault', 'heart', 'moon', 'fire', 'bino', 'hour', 'trophy', 'star']): out.paste(im.crop((i * w, 0, i * w + w, w)).resize((S, S), Image.LANCZOS), (i % 7 * S, i // 7 * S)); m[k] = [i % 7, i // 7]
g = Image.open(G + 'crossing/assets/glove.webp').convert('RGBA'); g.thumbnail((112, 112)); out2 = Image.new('RGBA', (S * 8, S * 2)); out2.paste(out, (0, 0)); out2.paste(g, (S * 7 + (S - g.width) // 2, (S - g.height) // 2)); m['glove'] = [7, 0]; g = Image.open(G + 'catch/assets/gold.webp').convert('RGBA'); g.thumbnail((112, 112)); out2.paste(g, (S * 7 + (S - g.width) // 2, S + (S - g.height) // 2)); m['gold'] = [7, 1]
out2.save(A + 'icons.webp', quality=88, method=6); atlas['ic'] = m; print('icons', out2.size, os.path.getsize(A + 'icons.webp'))
# ---------- 경기장 판 ----------
for t in ('grass', 'rain', 'brick', 'dome'):
    if not os.path.exists(T + f'plate_{t}.png'): continue
    im = Image.open(T + f'plate_{t}.png'); im.save(A + f'plate-{t}.webp', quality=80, method=6); print('plate', t, im.size, os.path.getsize(A + f'plate-{t}.webp'))
open(HERE + '/../atlas.js', 'w').write('// dev/pack.py 가 만든 그림 자리표 (직접 고치지 말 것). ch = 캐릭터 [x, y, w, h, 발x, 발y] · ti = 벽/바닥(한 칸 135px) · ic = 아이콘 칸\nwindow.DG_ATLAS = ' + json.dumps(atlas, separators=(',', ':')) + ';\n'); print('atlas.js', os.path.getsize(HERE + '/../atlas.js'))
