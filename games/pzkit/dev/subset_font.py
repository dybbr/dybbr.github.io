# [D35-02] 퍼즐 · 두뇌 게임 글꼴을 화면에 나오는 글자만 담아 작게 만든다.
#   제목: Black Han Sans · 글: Jua (둘 다 OFL — fonts/*-OFL.txt)
#   [D39-01] 시안 2탄(retro/brain2) 글자도 함께. 새 게임을 pzkit 로 만들면 GAMES 에 폴더 이름을 더하기
# 쓰는 법: python3 games/pzkit/dev/subset_font.py <BlackHanSans-Regular.ttf> <Jua-Regular.ttf>   (화면 글자를 바꾸면 다시 돌리기)
import sys, subprocess, pathlib
kit = pathlib.Path(__file__).resolve().parent.parent
games = kit.parent
GAMES = ('numbase', 'basepath', 'sumball', 'count', 'defense', 'pixel', 'basket', 'kids')
files = [kit / 'pzkit.js', kit / 'pzkit.css'] + [games / g / f for g in GAMES for f in ('index.html', 'game.js')] + [games / 'basepath' / 'stages.js']
files += [games / 'retro' / f for f in ('brain2.html', 'brain2.js', 'kids.html', 'kids.js')]   # [D40-01] 유아 시안
files = [f for f in files if f.exists()]
txt = ''.join(f.read_text(encoding='utf-8') for f in files)
chars = sorted(set(c for c in txt if ord(c) > 0x7f)) + [chr(c) for c in range(0x20, 0x7f)]
for src, name in zip(sys.argv[1:3], ('bhs-pz', 'jua-pz')):
    out = kit / 'fonts' / (name + '.woff2')
    subprocess.check_call(['pyftsubset', src, '--text=' + ''.join(chars), '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
    print(name, len(chars), '글자', out.stat().st_size, 'bytes')
