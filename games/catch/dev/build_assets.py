# [D14-01] 힉스필드 원본 그림(raw/) → 게임용 그림(assets/) 으로 다듬기
# 쓰는 법: python3 dev/build_assets.py <원본 폴더> <assets 폴더>
import sys, json
from PIL import Image
import numpy as np
from scipy import ndimage

RAW, OUT = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
meta = {}

def trim(im, pad=4, thr=12):
    a = np.array(im)[:, :, 3]
    ys, xs = np.where(a > thr)
    return im.crop((max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + pad + 1, im.width), min(ys.max() + pad + 1, im.height)))

def fit(im, w=None, h=None):
    if w: s = w / im.width
    else: s = h / im.height
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)

def sprite(src, dst, w=None, h=None):
    im = trim(Image.open(f'{RAW}/{src}').convert('RGBA'))
    im = fit(im, w, h)
    im.save(f'{OUT}/{dst}', 'WEBP', quality=88, method=6)
    return im

def split(src, n, names, h):
    im = Image.open(f'{RAW}/{src}').convert('RGBA')
    a = np.array(im)[:, :, 3] > 24
    lab, cnt = ndimage.label(ndimage.binary_dilation(a, iterations=6))
    boxes = []
    for sl in ndimage.find_objects(lab):
        area = (sl[0].stop - sl[0].start) * (sl[1].stop - sl[1].start)
        boxes.append((area, sl))
    boxes = sorted(sorted(boxes, key=lambda b: -b[0])[:n], key=lambda b: b[1][1].start)
    for (area, sl), name in zip(boxes, names):
        part = trim(im.crop((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)))
        fit(part, h=h).save(f'{OUT}/{name}', 'WEBP', quality=88, method=6)

def hole(src, dst, w, key, dark=40):
    """구멍 그림: 다듬고, 어두운 입구(타원)의 위치를 그림 크기 대비 비율로 기록"""
    im = sprite(src, dst, w=w)
    arr = np.array(im).astype(int)
    lum = arr[:, :, :3].max(axis=2)
    m = (lum < dark) & (arr[:, :, 3] > 200)
    lab, cnt = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, cnt + 1))
    big = lab == (int(np.argmax(sizes)) + 1)
    ys, xs = np.where(big)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    meta[key] = dict(w=im.width, h=im.height, cx=round(cx / im.width, 4), cy=round(cy / im.height, 4),
                     rx=round((xs.max() - xs.min()) / 2 / im.width, 4), ry=round((ys.max() - ys.min()) / 2 / im.height, 4))

sprite('ball.png', 'ball.webp', w=256)
sprite('gold.png', 'gold.webp', w=256)
sprite('iron.png', 'iron.webp', w=256)
sprite('bomb.png', 'bomb.webp', h=300)
sprite('clock.png', 'clock.webp', h=280)
sprite('fire.png', 'fire.webp', h=460)
sprite('bk-peek.png', 'bk-peek.webp', h=400)
sprite('bk-ouch.png', 'bk-ouch.webp', h=400)
sprite('bk-catch.png', 'bk-catch.webp', h=460)
split('glove3.png', 3, ['glove0.webp', 'glove1.webp', 'glove2.webp'], 300)
split('mitt.png', 2, ['mitt0.webp', 'mitt1.webp'], 300)
hole('mound.png', 'mound.webp', 520, 'mound', dark=58)
hole('chrome.png', 'chrome.webp', 460, 'chrome', dark=30)
for n in ['a-bg-t', 'a-bg-w', 'b-bg-t', 'b-bg-w', 'c-bg-t', 'c-bg-w', 'title-t', 'title-w']:
    Image.open(f'{RAW}/{n}.jpg').convert('RGB').save(f'{OUT}/{n}.jpg', 'JPEG', quality=84, optimize=True, progressive=True)
Image.open(f'{RAW}/c-panel.jpg').convert('RGB').resize((768, 768), Image.LANCZOS).save(f'{OUT}/c-panel.jpg', 'JPEG', quality=84, optimize=True)
tw = Image.open(f'{RAW}/title-w.jpg').convert('RGB')
x0 = tw.width - round(tw.height * 1.6); tw.crop((x0, 0, tw.width, tw.height)).resize((960, 600), Image.LANCZOS).save(f'{OUT}/thumb.webp', 'WEBP', quality=84)
print(json.dumps(meta))
