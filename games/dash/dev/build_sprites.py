# D11-01 그림 원본(힉스필드) → 게임용 묶음 그림(webp) + 좌표(json)
# 쓰는 법: python3 build_sprites.py <원본 폴더> <게임 assets 폴더>
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def load(name):
    im = Image.open(os.path.join(SRC, name)).convert('RGBA')
    a = np.array(im).astype(np.float32)
    al = a[:, :, 3]
    # 옅은 안개(투명도 1~24)를 지우고 몸통은 완전 불투명으로
    al = np.clip((al - 24) / (232 - 24), 0, 1) * 255
    a[:, :, 3] = al
    return a.astype(np.uint8)


def comps(a, rows, cols, min_frac=0.02):
    """투명도로 덩어리를 찾아 줄·칸 순서로 돌려준다 (작은 조각은 가까운 큰 덩어리에 붙임)."""
    mask = a[:, :, 3] > 40
    mask = ndi.binary_dilation(mask, iterations=6)
    lab, n = ndi.label(mask)
    sl = ndi.find_objects(lab)
    areas = ndi.sum(mask, lab, range(1, n + 1))
    big = [i for i in range(n) if areas[i] > min_frac * areas.max()]
    boxes = []
    for i in big:
        s = sl[i]
        boxes.append([s[1].start, s[0].start, s[1].stop, s[0].stop])
    H, W = mask.shape
    # 줄·칸 배정: 가운데 점이 속한 격자 칸
    out = {}
    for b in boxes:
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        k = (min(rows - 1, int(cy / (H / rows))), min(cols - 1, int(cx / (W / cols))))
        if k in out:
            o = out[k]
            out[k] = [min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3])]
        else:
            out[k] = b
    res = []
    for r in range(rows):
        for c in range(cols):
            b = out[(r, c)]
            sub = a[b[1]:b[3], b[0]:b[2]]
            ys, xs = np.where(sub[:, :, 3] > 40)
            fr = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
            # 칸 가운데에서 본 그림 왼쪽 위 위치
            ox = b[0] + xs.min() - (c + 0.5) * W / cols
            oy = b[1] + ys.min() - (r + 0.5) * H / rows
            res.append((fr, ox, oy))
    return res


def helmet(fr):
    """검은 헬멧 덩어리의 가운데 점과 넓이."""
    r, g, b, al = [fr[:, :, i].astype(int) for i in range(4)]
    m = (al > 200) & (r < 70) & (g < 70) & (b < 80)
    lab, n = ndi.label(m)
    if n == 0:
        return None
    ar = ndi.sum(m, lab, range(1, n + 1))
    k = int(np.argmax(ar)) + 1
    ys, xs = np.where(lab == k)
    return xs.mean(), ys.mean(), float(ar.max())


def scale_img(fr, s):
    im = Image.fromarray(fr)
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    # 미리 곱한 알파로 줄여서 가장자리 색 번짐을 막는다
    return np.array(im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA'))


frames = []  # (이름, 그림, 기준점 x, 기준점 y)

# ---------- 달리기 6장: 칸 안 위치를 그대로 살려서 맞춤 ----------
run = comps(load('run6.png'), 2, 3)
hm = [helmet(f[0]) for f in run]
RUN_HEL = np.median([h[2] for h in hm])
run_h = np.median([f[0].shape[0] for f in run])
S = 400 / run_h  # 서 있는 키 약 400px
ground = max(oy + f.shape[0] for f, ox, oy in run)  # 칸 가운데에서 가장 낮은 발끝
for i, (f, ox, oy) in enumerate(run):
    g = scale_img(f, S)
    frames.append((f'run{i}', g, -ox * S, (ground - oy) * S))
# 헬멧 가운데가 기준점에서 얼마나 떨어져 있나 (다른 그림 맞출 때 씀)
hx = np.median([ox + h[0] for (f, ox, oy), h in zip(run, hm)]) * S
hy = np.median([oy + h[1] - ground for (f, ox, oy), h in zip(run, hm)]) * S
print('helmet offset', hx, hy, 'S', S)


def by_helmet(name, fr, s, dx=0.0, dy=0.0):
    g = scale_img(fr, s)
    h = helmet(g)
    frames.append((name, g, h[0] - hx + dx, h[1] - hy + dy))
    print(name, 'scale', round(s, 3), g.shape)


def sheet_scale(fs, extra=1.0):
    return S * (RUN_HEL / np.median([helmet(f)[2] for f in fs])) ** 0.5 * extra


# ---------- 점프 4장 ----------
jump = [f[0] for f in comps(load('jump4.png'), 2, 2)]
js = sheet_scale(jump)
for i, f in enumerate(jump):
    by_helmet(f'jump{i}', f, js)


def single(fn):
    return comps(load(fn), 1, 1)[0][0]


def by_bottom(name, fr, s, lift=0):
    g = scale_img(fr, s)
    frames.append((name, g, g.shape[1] * 0.5, g.shape[0] + lift))
    print(name, 'scale', round(s, 3), g.shape)


sl = single('slide.png'); by_bottom('slide', sl, sheet_scale([sl], 0.86))
dv = single('dive.png'); by_bottom('dive', dv, sheet_scale([dv], 0.96), lift=30)
ht = single('hit.png'); by_helmet('hit', ht, sheet_scale([ht]))
wn = single('win.png'); by_bottom('win', wn, 410 / wn.shape[0])
idl = single('idle.png'); by_bottom('idle', idl, 400 / idl.shape[0])

# ---------- 묶음 그림으로 깔기 ----------
PAD = 4


def pack(items, maxw=2048):
    x = y = rowh = 0
    pos = []
    for name, fr, ax, ay in items:
        h, w = fr.shape[:2]
        if x + w + PAD > maxw:
            x, y, rowh = 0, y + rowh + PAD, 0
        pos.append((x, y))
        x += w + PAD
        rowh = max(rowh, h)
    W = max(p[0] + it[1].shape[1] for p, it in zip(pos, items))
    Hh = y + rowh
    sheet = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
    meta = {}
    for (name, fr, ax, ay), (px, py) in zip(items, pos):
        sheet.paste(Image.fromarray(fr), (px, py))
        meta[name] = [px, py, fr.shape[1], fr.shape[0], round(float(ax), 1), round(float(ay), 1)]
    return sheet, meta


sheet, meta = pack(frames)
sheet.save(os.path.join(OUT, 'mascot.webp'), quality=88, method=6, alpha_quality=100)
print('mascot sheet', sheet.size, os.path.getsize(os.path.join(OUT, 'mascot.webp')) // 1024, 'KB')

# ---------- 장애물·아이템 ----------
p1 = [f[0] for f in comps(load('props1.png'), 2, 3)]
p2 = [f[0] for f in comps(load('props2.png'), 2, 3)]
names1 = ['glove', 'bucket', 'cooler', 'hurdle', 'batrack', 'bag']
names2 = ['ball', 'gold', 'base', 'magnet', 'bolt', 'machine']
# 묶음 그림 안에서의 높이(px). 게임 안 크기는 game.js 에서 따로 정함
ph = {'glove': 260, 'bucket': 260, 'cooler': 280, 'hurdle': 180, 'batrack': 380, 'bag': 250,
      'ball': 128, 'gold': 128, 'base': 130, 'magnet': 150, 'bolt': 170, 'machine': 320}
items = []
for n, f in list(zip(names1, p1)) + list(zip(names2, p2)):
    f = scale_img(f, ph[n] / f.shape[0])
    items.append((n, f, f.shape[1] / 2, f.shape[0]))
psheet, pmeta = pack(items, maxw=1500)
psheet.save(os.path.join(OUT, 'props.webp'), quality=88, method=6, alpha_quality=100)
print('props sheet', psheet.size, os.path.getsize(os.path.join(OUT, 'props.webp')) // 1024, 'KB')

json.dump({'mascot': meta, 'props': pmeta}, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
print(json.dumps(meta))
