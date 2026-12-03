# [D13-01] 게임 그림 준비: 힉스필드 원본(RAW) → games/brick/assets (웹용 크기·압축)
# 원본 보관: /mnt/project-files/games/brick/힉스필드_원본/
import sys, os, shutil
from PIL import Image
import numpy as np
from scipy import ndimage
RAW = sys.argv[1] if len(sys.argv) > 1 else '/home/user/art/raw'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'assets')
BUB = os.path.join(HERE, '..', '..', 'bubble', 'assets')

def trim(im, thr=24):
    bb = im.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()
    return im.crop(bb)

# 1) 배경 (세로 9:16)
for src, dst in [('bg_night', 'bg-night'), ('bg_sunset', 'bg-sunset'), ('bg_wall', 'bg-wall')]:
    im = Image.open(f'{RAW}/{src}.png').convert('RGB')
    im.save(f'{OUT}/{dst}.jpg', quality=82, optimize=True, progressive=True)

# 2) 벽돌: 내용만 잘라 192x100
for src, dst in [('brick_white', 'brick-white'), ('brick_hard', 'brick-hard'), ('brick_gold', 'brick-gold'), ('brick_bomb', 'brick-bomb'), ('brick_steel', 'brick-steel')]:
    im = trim(Image.open(f'{RAW}/{src}.png').convert('RGBA')).resize((192, 100), Image.LANCZOS)
    im.save(f'{OUT}/{dst}.webp', quality=90, method=6)

# 3) 배트: 내용만 잘라 가로 480
im = trim(Image.open(f'{RAW}/bat.png').convert('RGBA'))
im = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS); im.save(f'{OUT}/bat.webp', quality=90, method=6); print('bat', im.size)

# 4) 아이템 배지 6개: 떨어진 덩어리로 나눠 128x128 (윗줄 왼쪽부터 글러브·공3개·불꽃공 / 큰배트·느린공·하트)
im = Image.open(f'{RAW}/items.png').convert('RGBA'); a = np.array(im)[:, :, 3] > 40
lab, n = ndimage.label(a); objs = ndimage.find_objects(lab)
boxes = [(s[1].start, s[0].start, s[1].stop, s[0].stop) for s in objs if (s[1].stop - s[1].start) > 120]
boxes.sort(key=lambda b: (round(b[1] / 200), b[0]))
for b, name in zip(boxes, ['glove', 'multi', 'fire', 'big', 'slow', 'life']):
    c = im.crop(b); s = max(c.size); sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(c, ((s - c.width) // 2, (s - c.height) // 2))
    sq.resize((128, 128), Image.LANCZOS).save(f'{OUT}/item-{name}.webp', quality=90, method=6)
print('items', len(boxes))

# 5) 부캉이: 내용만 잘라 높이 맞춤
for src, dst, h in [('bk_hold', 'bk-hold', 360), ('bk_swing_cut', 'bk-swing', 520)]:
    c = trim(Image.open(f'{RAW}/{src}.png').convert('RGBA')); w = round(c.width * h / c.height)
    c.resize((w, h), Image.LANCZOS).save(f'{OUT}/{dst}.webp', quality=88, method=6); print(dst, (w, h))

# 6) 다른 게임에서 같이 쓰는 그림 복사 (공, 부캉이 투구·기쁨·슬픔)
shutil.copy(f'{BUB}/balls/white.webp', f'{OUT}/ball.webp')
for n in ['windup', 'throw', 'win', 'sad', 'cheer']:
    shutil.copy(f'{BUB}/bk/{n}.webp', f'{OUT}/bk-{n}.webp')
shutil.copy(f'{BUB}/fonts/russo-one-latin.woff2', f'{OUT}/russo-one-latin.woff2'); shutil.copy(f'{BUB}/fonts/russo-one-OFL.txt', f'{OUT}/russo-one-OFL.txt')
os.system(f'du -sh {OUT}; ls -la {OUT}')
