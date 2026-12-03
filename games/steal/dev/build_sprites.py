# D15-01 그림 원본(힉스필드) → 게임용 묶음 그림(webp) + 좌표(atlas.json)
# 쓰는 법: python3 dev/build_sprites.py <원본 폴더> <베이스 대시 assets 폴더>   (games/steal 폴더에서)
# 부캉이 달리기·슬라이딩 그림은 베이스 대시(games/dash)에서 이미 만든 것을 그대로 가져와 쓴다.
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC, DASH = sys.argv[1], sys.argv[2]
OUT = 'assets'


def load(name):
    a = np.array(Image.open(os.path.join(SRC, name)).convert('RGBA')).astype(np.float32)
    a[:, :, 3] = np.clip((a[:, :, 3] - 24) / (232 - 24), 0, 1) * 255   # 옅은 안개 지우기
    return a.astype(np.uint8)


def cells(a, rows, cols):
    """칸마다 가장 큰 덩어리들을 묶어 (그림, 칸 가운데에서 본 왼쪽 위 위치) 로 돌려준다."""
    mask = ndi.binary_dilation(a[:, :, 3] > 40, iterations=6)
    lab, n = ndi.label(mask)
    sl = ndi.find_objects(lab)
    areas = ndi.sum(mask, lab, range(1, n + 1))
    H, W = mask.shape
    out = {}
    for i in range(n):
        if areas[i] < 0.004 * areas.max():
            continue
        s = sl[i]
        b = [s[1].start, s[0].start, s[1].stop, s[0].stop]
        k = (min(rows - 1, int((b[1] + b[3]) / 2 / (H / rows))), min(cols - 1, int((b[0] + b[2]) / 2 / (W / cols))))
        o = out.get(k)
        out[k] = b if o is None else [min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3])]
    res = []
    for r in range(rows):
        for c in range(cols):
            b = out[(r, c)]
            sub = a[b[1]:b[3], b[0]:b[2]]
            ys, xs = np.where(sub[:, :, 3] > 40)
            fr = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
            res.append((fr, b[0] + xs.min() - (c + 0.5) * W / cols, b[1] + ys.min() - (r + 0.5) * H / rows))
    return res


def scale_img(fr, s):
    im = Image.fromarray(fr)
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    return np.array(im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA'))


def helmet_area(fr):
    r, g, b, al = [fr[:, :, i].astype(int) for i in range(4)]
    m = (al > 200) & (r < 70) & (g < 70) & (b < 80)
    lab, n = ndi.label(m)
    return float(ndi.sum(m, lab, range(1, n + 1)).max()) if n else 0.0


def pack(frames, maxw=2048, pad=4):
    x = y = rowh = 0
    pos = []
    for name, g, ax, ay in frames:
        h, w = g.shape[:2]
        if x + w > maxw:
            x, y, rowh = 0, y + rowh + pad, 0
        pos.append((x, y)); x += w + pad; rowh = max(rowh, h)
    sheet = Image.new('RGBA', (maxw, y + rowh), (0, 0, 0, 0))
    meta = {}
    for (name, g, ax, ay), (px, py) in zip(frames, pos):
        sheet.paste(Image.fromarray(g), (px, py))
        meta[name] = [px, py, g.shape[1], g.shape[0], round(float(ax), 1), round(float(ay), 1)]
    bbox = sheet.getbbox()
    return sheet.crop((0, 0, bbox[2], bbox[3])), meta


atlas = {}

# ---------- 부캉이: 베이스 대시 묶음에서 달리기 6장 + 슬라이딩 2장 ----------
dj = json.load(open(os.path.join(DASH, 'atlas.json')))['mascot']
dm = np.array(Image.open(os.path.join(DASH, 'mascot.webp')).convert('RGBA'))
bk = []
for k in ['run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'dive', 'slide']:
    x, y, w, h, ax, ay = dj[k]
    bk.append((k, dm[y:y + h, x:x + w].copy(), ax, ay))
run_hel = np.median([helmet_area(f[1]) for f in bk[:6]])
# 새 자세 3장 (준비·세이프·아웃): 헬멧 크기를 달리기 그림과 같게 맞춤
for name, (fr, ox, oy), k in zip(['ready', 'safe', 'out'], cells(load('bk_poses.png'), 1, 3), [0.9, 0.68, 0.95]):
    s = (run_hel / helmet_area(fr)) ** 0.5 * k
    g = scale_img(fr, s)
    bk.append((name, g, g.shape[1] / 2, g.shape[0] - 6))
sheet, atlas['bk'] = pack(bk)
sheet.save(os.path.join(OUT, 'bk.webp'), quality=88, method=6)
print('bk', sheet.size)

# ---------- 상대 팀 3마리 달리기 + 강아지 수비 3장 ----------
rv = []
for who in ['puppy', 'cat', 'rabbit']:
    run = cells(load(f'run_{who}.png'), 2, 3)
    S = 400 / np.median([f[0].shape[0] for f in run])
    if who == 'rabbit':
        S *= 1.08   # 귀가 길어서 몸이 작아 보이지 않게
    ground = max(oy + f.shape[0] for f, ox, oy in run)
    for i, (f, ox, oy) in enumerate(run):
        rv.append((f'{who}{i}', scale_img(f, S), -ox * S, (ground - oy) * S))
for name, (fr, ox, oy), hgt in zip(['catcher', 'field', 'tag'], cells(load('puppy_field.png'), 1, 3), [430, 390, 330]):
    g = scale_img(fr, hgt / fr.shape[0])
    rv.append((name, g, g.shape[1] / 2, g.shape[0] - 6))
sheet, atlas['rv'] = pack(rv)
sheet.save(os.path.join(OUT, 'rivals.webp'), quality=86, method=6)
print('rivals', sheet.size)

# ---------- 소품: 베이스 · 공 (베이스 대시 것) ----------
pj = json.load(open(os.path.join(DASH, 'atlas.json')))['props']
pm = np.array(Image.open(os.path.join(DASH, 'props.webp')).convert('RGBA'))
pr = []
for k in ['base', 'ball', 'gold']:
    x, y, w, h, ax, ay = pj[k]
    pr.append((k, pm[y:y + h, x:x + w].copy(), ax, ay))
sheet, atlas['pr'] = pack(pr, 512)
sheet.save(os.path.join(OUT, 'props.webp'), quality=88, method=6)

# ---------- 배경 ----------
Image.open(os.path.join(SRC, 'bg_stands.png')).convert('RGB').resize((2048, 878), Image.LANCZOS).save(os.path.join(OUT, 'bg-stands.webp'), quality=82, method=6)
Image.open(os.path.join(SRC, 'bg_ground.png')).convert('RGB').resize((2048, 878), Image.LANCZOS).save(os.path.join(OUT, 'bg-ground.webp'), quality=80, method=6)
for src, dst, size in [('title_w.png', 'title-w.webp', (1920, 1080)), ('title_t.png', 'title-t.webp', (1080, 1920))]:
    p = os.path.join(SRC, src)
    if os.path.exists(p):
        Image.open(p).convert('RGB').resize(size, Image.LANCZOS).save(os.path.join(OUT, dst), quality=80, method=6)
p = os.path.join(SRC, 'title_w.png')
if os.path.exists(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; s = min(w, h)
    im.crop((int((w - s) * 0.62), 0, int((w - s) * 0.62) + s, s)).resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'thumb.webp'), quality=82)

json.dump(atlas, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
print('ok')
