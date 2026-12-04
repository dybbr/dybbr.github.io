# [D25-01] 한글 글꼴(Jua · Black Han Sans, 둘 다 OFL 무료)을 게임에 나오는 글자만 담아 작게 만든다.
# 쓰는 법: python3 dev/subset_font.py <Jua-Regular.ttf> <BlackHanSans-Regular.ttf> <GothicA1-Black.ttf>   (문제 · 문구를 바꾸면 다시 돌리기)
#   Jua 에는 × ÷ − 같은 연산 기호가 없어서, 기호만 Gothic A1 에서 따로 담는다 (sym-quiz.woff2)
import sys, re, subprocess, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
files = [f for f in ['proto.html', 'proto.js', 'quiz-data.js', 'index.html', 'game.js', 'config.js'] if (root / f).exists()]
txt = ''.join((root / f).read_text(encoding='utf-8') for f in files)
chars = ''.join(sorted(set(re.findall(r'[가-힣ㄱ-ㅎ]', txt))))
extra = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+-=!?.,·%/ ~()×÷−□→「」:'
for src, name in [(sys.argv[1], 'jua-quiz.woff2'), (sys.argv[2], 'bhs-quiz.woff2')]:
    out = root / 'assets' / name
    subprocess.check_call(['pyftsubset', src, '--text=' + chars + extra, '--flavor=woff2', '--output-file=' + str(out), '--layout-features=*'])
    print(name, len(chars), '글자', out.stat().st_size, 'bytes')
sym = '+=×÷−□→←·「」▶'
out = root / 'assets' / 'sym-quiz.woff2'
subprocess.check_call(['pyftsubset', sys.argv[3], '--text=' + sym, '--flavor=woff2', '--output-file=' + str(out)])
print('sym-quiz.woff2', out.stat().st_size, 'bytes')
