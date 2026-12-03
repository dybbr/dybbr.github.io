# [D14-01] 제목·안내 글씨용 한글 글꼴(Jua, OFL)을 게임에 나오는 글자만 담아 작게 만든다.
# 쓰는 법: python3 dev/subset_font.py <Jua 원본 ttf>   (글자를 바꾸면 다시 돌리기)
import sys, re, subprocess, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
txt = ''.join((root / f).read_text(encoding='utf-8') for f in ['index.html', 'game.js', 'config.js'])
chars = sorted(set(re.findall(r'[가-힣]', txt)))
extra = '0123456789+-!?.,·%/ ~()'
out = root / 'assets' / 'jua-subset.woff2'
subprocess.check_call(['pyftsubset', sys.argv[1], '--text=' + ''.join(chars) + extra, '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
print(len(chars), '글자', out.stat().st_size, 'bytes')
