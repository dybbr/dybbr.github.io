# [D58-02] 찍은 그림을 게임용으로 묶기: python3 pack.py <찍은 폴더> <저장할 폴더(assets)> [back = 구장 · 첫 화면 그림만]
#   캐릭터마다 한 장(동작 9칸) + atlas.js(칸 자리 · 발 자리 · 손 자리, 단위 1 = 캐릭터 키)
import glob, json, sys
from PIL import Image
RAW, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
def pic(src, dst, size=None, box=None, q=80):
    im = Image.open(RAW + src + '.png').convert('RGB'); im = im.crop(box) if box else im; im = im.resize(size, Image.LANCZOS) if size else im; im.save(OUT + dst + '.webp', quality=q, method=6)
pic('field', 'bg'); pic('wide', 'wide', q=74); pic('key', 'key', (1280, 720), q=82); pic('key', 'thumb', (960, 600), (327, 0, 2327, 1250), q=82)      # 목록 그림은 첫 화면 그림을 당겨서 자름
if sys.argv[3:] == ['back']: sys.exit()
meta = {}
for f in sorted(glob.glob(RAW + 'meta-*.json')): meta.update(json.load(open(f)))
FR = [0, 1, 2, 3, 4, 5, 6, 8]      # 7(응원 높이 뛴 자세)은 6 을 위로 띄워 쓰므로 뺌
SETS = [(v + '-' + k, 8, 300 if v != 'b' else 420) for k in ['bukang', 'dog', 'cat', 'rabbit', 'otter'] for v in (['f', 'r', 'b'] if k == 'bukang' else ['f', 'b'])] + [('f-raccoon', 5, 300)]
atlas = {}
for name, n, unit in SETS:      # unit = 저장할 그림에서 캐릭터 키(px)
    cells = []
    for i in range(n):
        i = FR[i] if n == 8 else i; m = meta[f'{name}-{i}']; im = Image.open(f'{RAW}{name}-{i}.png'); u0 = m['unit'] * m['z'] * m['pr']; k = unit / u0
        bb = im.getchannel('A').point(lambda a: 255 if a > 6 else 0).getbbox(); bb = (max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2))
        fx = (m['foot'][0] - m['cx']) * m['z'] * m['pr'] + m['w'] / 2; fy = (m['foot'][1] - m['cy']) * m['z'] * m['pr'] + m['h'] / 2
        c = im.crop(bb); w, h = max(1, round(c.width * k)), max(1, round(c.height * k))
        # 반투명 가장자리에 검은 테가 끼지 않게 색을 미리 곱해서 줄임
        c = c.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
        cells.append((c, (bb[0] - fx) / u0, (bb[1] - fy) / u0, m['ball'], m['glove']))
    W = 0; rows = []; x = y = rh = 0; pos = []; LIM = 1500 if unit < 400 else 1700
    for c, *_ in cells:
        if x + c.width > LIM: x = 0; y += rh + 2; rh = 0
        pos.append((x, y)); x += c.width + 2; rh = max(rh, c.height); W = max(W, x)
    sh = Image.new('RGBA', (W, y + rh), (0, 0, 0, 0))
    for (c, *_), q in zip(cells, pos): sh.paste(c, q)
    sh.save(f'{OUT}{name}.webp', quality=70, alpha_quality=80, method=6)
    atlas[name] = {'u': unit, 'f': [[q[0], q[1], c.width, c.height, round(ox, 3), round(oy, 3), *b, *g] for (c, ox, oy, b, g), q in zip(cells, pos)]}
open(OUT + 'atlas.js', 'w').write('// dev/pack.py 가 만든 파일: 칸 [x, y, w, h, 발 자리에서 왼쪽 위까지 x, y, 공 쥔 손 x, y, 글러브 x, y] (뒤 여섯은 키 = 1)\nwindow.RLATLAS = ' + json.dumps(atlas, separators=(',', ':')) + ';\n')
