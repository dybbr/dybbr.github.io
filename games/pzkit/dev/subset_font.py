# [D35-02] 퍼즐 3종(숫자야구 추리왕 · 주루 한붓그리기 · 전광판 합 만들기) 글꼴을 화면에 나오는 글자만 담아 작게 만든다.
#   제목: Black Han Sans · 글: Jua (둘 다 OFL — fonts/*-OFL.txt)
# 쓰는 법: python3 games/pzkit/dev/subset_font.py <BlackHanSans-Regular.ttf> <Jua-Regular.ttf>   (화면 글자를 바꾸면 다시 돌리기)
import sys, subprocess, pathlib
kit = pathlib.Path(__file__).resolve().parent.parent
games = kit.parent
files = [kit / 'pzkit.js', kit / 'pzkit.css'] + [games / g / f for g in ('numbase', 'basepath', 'sumball') for f in ('index.html', 'game.js')] + [games / 'basepath' / 'stages.js']
txt = ''.join(f.read_text(encoding='utf-8') for f in files)
chars = sorted(set(c for c in txt if ord(c) > 0x7f)) + [chr(c) for c in range(0x20, 0x7f)]
for src, name in zip(sys.argv[1:3], ('bhs-pz', 'jua-pz')):
    out = kit / 'fonts' / (name + '.woff2')
    subprocess.check_call(['pyftsubset', src, '--text=' + ''.join(chars), '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
    print(name, len(chars), '글자', out.stat().st_size, 'bytes')
