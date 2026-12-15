# 웹 배포 폴더 만들기 (MP3 제외): python make_web.py <출력폴더>  → <출력폴더>/basetalk-runner/
import os, sys, json, shutil
B = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(sys.argv[1], 'basetalk-runner')
shutil.rmtree(OUT, ignore_errors=True)
shutil.copytree(f'{B}/game', f'{OUT}/game', ignore=shutil.ignore_patterns('tests', 'test-chart.json'))
import re, datetime  # 배포마다 빌드번호 자동 갱신 (서비스워커 옛 JS 방지)
vp = f'{OUT}/game/version.js'; build = datetime.datetime.now().strftime('%Y%m%d-%H%M')
src = open(vp, encoding='utf-8').read()  # 먼저 읽기 (쓰기로 열면 비워짐)
assert "BR_BUILD = '" in src
open(vp, 'w', encoding='utf-8').write(re.sub(r"BR_BUILD = '[^']*'", f"BR_BUILD = '{build}'", src))

# 🔒 대연초 앱 v2.217.0 개인정보 A안: 웹에 올리는 meta.json · lyrics.lrc 에서 선수 이름을 빼고 표시로 바꿈
#   {N} 이름 전체 · {G} 성 뺀 이름 · {F} 성(띄어 쓴 이름) · player → nk(이름 확인 글자 2개)
#   게임(game/names.js)이 이 기기의 대연초 앱 명단으로 이름을 채움 (로그인한 적 없으면 「3번」)
#   계산은 저장소 tools/strip-names.py 와 같음 (바꾸면 같이)
TWO_SURNAMES = {'남궁', '제갈', '선우', '황보', '독고', '사공', '서문', '동방', '어금', '망절', '강전', '소봉'}
def name_key(name):
    s = re.sub(r'\s+', '', str(name or '')); h = 5381; b = s.encode('utf-16-le')
    for k in range(0, len(b), 2): h = ((h * 33) ^ (b[k] | (b[k + 1] << 8))) & 0xFFFFFFFF
    n = h % 1296; d = '0123456789abcdefghijklmnopqrstuvwxyz'
    return d[n // 36] + d[n % 36]
def name_aliases(name):
    name = str(name or '').strip()
    if ' ' in name:
        p = name.split(); out = [(name, '{N}'), (name.replace(' ', ''), '{N}'), (p[0], '{F}'), (p[-1], '{G}')]
    else:
        out = [(name, '{N}')] + ([(name[2:], '{G}')] if len(name) >= 4 and name[:2] in TWO_SURNAMES else [(name[1:], '{G}')] if len(name) >= 3 else [])
    return sorted([a for a in out if len(a[0]) >= 2], key=lambda a: -len(a[0]))
def _tok(s, al):
    for a, k in al: s = s.replace(a, k)
    return s
def strip_names(d):
    mp, lp = f'{d}/meta.json', f'{d}/lyrics.lrc'
    if not os.path.exists(mp): return
    t = open(mp, encoding='utf-8').read()
    m = re.search(r'^( *)"no": (\d+),\n\1"player": "([^"]*)",\n', t, re.M)
    if not m:
        assert '"player"' not in t, f'{mp}: player 칸 모양이 달라 이름을 못 뺌'
        return
    al = name_aliases(m.group(3))
    tok = lambda s: ''.join(line if re.match(r'\s*"(src|key|use|id)":', line) else _tok(line, al) for line in s.splitlines(True))
    t = tok(t[:m.start()]) + f'{m.group(1)}"no": {m.group(2)},\n{m.group(1)}"nk": "{name_key(m.group(3))}",\n' + tok(t[m.end():])
    open(mp, 'w', encoding='utf-8', newline='').write(t)
    lt = ''
    if os.path.exists(lp):
        lt = _tok(open(lp, encoding='utf-8').read(), al)
        open(lp, 'w', encoding='utf-8', newline='').write(lt)
    assert not [a for a, _ in al if a in t or a in lt], f'{d}: 이름이 남음'

ids = json.load(open(f'{B}/songs/index.json', encoding='utf-8'))
os.makedirs(f'{OUT}/songs'); shutil.copy(f'{B}/songs/index.json', f'{OUT}/songs/')
n = 0
for i in ids:
    os.makedirs(f'{OUT}/songs/{i}')
    for f in ('meta.json', 'lyrics.lrc'):
        if os.path.exists(f'{B}/songs/{i}/{f}'): shutil.copy(f'{B}/songs/{i}/{f}', f'{OUT}/songs/{i}/')
    strip_names(f'{OUT}/songs/{i}')  # 🔒 공개 폴더에는 아이 이름을 넣지 않음 (위 함수)
    if os.path.isdir(f'{B}/charts/{i}'):
        os.makedirs(f'{OUT}/charts/{i}')
        for f in os.listdir(f'{B}/charts/{i}'):
            if f[0].isdigit() and f.endswith('.json'): shutil.copy(f'{B}/charts/{i}/{f}', f'{OUT}/charts/{i}/'); n += 1
# ⚡ 대연초 앱 v2.233.0: 곡 정보를 all.json 한 파일로도 묶음 (게임이 417번 대신 1번 받음 · 저장소 tools/bundle-songs.py 와 같은 모양)
_all = [json.load(open(f'{OUT}/songs/{i}/meta.json', encoding='utf-8')) for i in ids if os.path.exists(f'{OUT}/songs/{i}/meta.json')]
open(f'{OUT}/songs/all.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(_all, ensure_ascii=False, separators=(',', ':')) + '\n')
# 게임 첫 주소: /basetalk-runner/ → game/
open(f'{OUT}/index.html', 'w', encoding='utf-8').write('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=game/"><a href="game/">베이스톡 러너</a>\n')
# 스마트폰 4키 전용 주소: /basetalk-runner/m/ → game/?m
os.makedirs(f'{OUT}/m')
open(f'{OUT}/m/index.html', 'w', encoding='utf-8').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0; url=../game/?m"><a href="../game/?m">베이스톡 러너 (스마트폰)</a>\n')
mp3 = [os.path.join(r, f) for r, _, fs in os.walk(OUT) for f in fs if f.lower().endswith(('.mp3', '.wav', '.mp4'))]
assert not mp3, mp3  # 음원은 절대 올리지 않음
size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
print(f'{OUT}\n곡 {len(ids)} · 채보 파일 {n} · {size / 2**20:.1f}MB · mp3 0')
