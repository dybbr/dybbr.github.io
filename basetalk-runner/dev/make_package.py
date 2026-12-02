# 배포용 zip 만들기: 게임 + 곡(mp3·meta·lrc) + 채보 + 실행 파일. python make_package.py
import os, json, zipfile, datetime
B = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(B), '배포')
os.makedirs(OUT, exist_ok=True)
zp = os.path.join(OUT, f'BASETALK_RUNNER_{datetime.date.today():%Y%m%d}.zip')
ids = json.load(open(f'{B}/songs/index.json', encoding='utf-8'))
files = [('package/START_GAME.bat', 'START_GAME.bat'), ('package/server.ps1', 'server.ps1'), ('package/읽어주세요.txt', '읽어주세요.txt'),
         ('songs/index.json', 'songs/index.json')]
for root, _, fs in os.walk(f'{B}/game'):
    if 'tests' in root.replace('\\', '/').split('/'): continue
    files += [(os.path.relpath(os.path.join(root, f), B),) * 2 for f in fs]
playable = 0
for i in ids:
    files += [(f'songs/{i}/{f}',) * 2 for f in ('song.mp3', 'meta.json', 'lyrics.lrc') if os.path.exists(f'{B}/songs/{i}/{f}')]
    ch = [f for f in os.listdir(f'{B}/charts/{i}') if f[0].isdigit() and f.endswith('.json')] if os.path.isdir(f'{B}/charts/{i}') else []
    files += [(f'charts/{i}/{f}',) * 2 for f in ch]
    playable += bool(ch)
with zipfile.ZipFile(zp, 'w') as z:
    for src, arc in files:
        z.write(os.path.join(B, src), 'BASETALK_RUNNER/' + arc.replace('\\', '/'),
                zipfile.ZIP_STORED if src.endswith('.mp3') else zipfile.ZIP_DEFLATED)
print(f'{zp}\n파일 {len(files)}개 · {os.path.getsize(zp) / 2**20:.0f}MB · 곡 {len(ids)} 중 채보 있는 곡 {playable}')
