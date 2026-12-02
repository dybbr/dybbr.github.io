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
ids = json.load(open(f'{B}/songs/index.json', encoding='utf-8'))
os.makedirs(f'{OUT}/songs'); shutil.copy(f'{B}/songs/index.json', f'{OUT}/songs/')
n = 0
for i in ids:
    os.makedirs(f'{OUT}/songs/{i}')
    for f in ('meta.json', 'lyrics.lrc'):
        if os.path.exists(f'{B}/songs/{i}/{f}'): shutil.copy(f'{B}/songs/{i}/{f}', f'{OUT}/songs/{i}/')
    if os.path.isdir(f'{B}/charts/{i}'):
        os.makedirs(f'{OUT}/charts/{i}')
        for f in os.listdir(f'{B}/charts/{i}'):
            if f[0].isdigit() and f.endswith('.json'): shutil.copy(f'{B}/charts/{i}/{f}', f'{OUT}/charts/{i}/'); n += 1
# 게임 첫 주소: /basetalk-runner/ → game/
open(f'{OUT}/index.html', 'w', encoding='utf-8').write('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=game/"><a href="game/">베이스톡 러너</a>\n')
# 스마트폰 4키 전용 주소: /basetalk-runner/m/ → game/?m
os.makedirs(f'{OUT}/m')
open(f'{OUT}/m/index.html', 'w', encoding='utf-8').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0; url=../game/?m"><a href="../game/?m">베이스톡 러너 (스마트폰)</a>\n')
mp3 = [os.path.join(r, f) for r, _, fs in os.walk(OUT) for f in fs if f.lower().endswith(('.mp3', '.wav', '.mp4'))]
assert not mp3, mp3  # 음원은 절대 올리지 않음
size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
print(f'{OUT}\n곡 {len(ids)} · 채보 파일 {n} · {size / 2**20:.1f}MB · mp3 0')
