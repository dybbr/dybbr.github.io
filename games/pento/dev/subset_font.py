# [D31-01] 한글 글꼴(Black Han Sans · Jua, 둘 다 OFL 무료)을 게임에 나오는 글자만 담아 작게 만든다.
# 쓰는 법: python3 dev/subset_font.py <BlackHanSans-Regular.ttf> <Jua-Regular.ttf>   (문구를 바꾸면 다시 돌리고 css 의 글꼴 ?v= 올리기)
import sys, re, subprocess, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
txt = ''.join((root / f).read_text(encoding='utf-8') for f in ['index.html', 'game.js', 'config.js', 'sfx.js'] if (root / f).exists())
chars = ''.join(sorted(set(re.findall(r'[가-힣ㄱ-ㅎ]', txt))))
extra = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+-=!?.,·%/ ~()×:'
for src, name in [(sys.argv[1], 'pt-title.woff2'), (sys.argv[2], 'pt-round.woff2')]:
    out = root / 'assets' / name
    subprocess.check_call(['pyftsubset', src, '--text=' + chars + extra, '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
    print(name, len(chars), '글자', out.stat().st_size, 'bytes')
