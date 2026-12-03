# D15-01 한글 제목 글꼴(Black Han Sans, OFL)에서 게임에 나오는 글자만 뽑아 작은 파일로 만든다
# 쓰는 법: python3 dev/build_font.py <BlackHanSans-Regular.ttf>   (games/steal 폴더에서)
import sys, re, subprocess
txt = ''
for f in ['game.js', 'index.html', 'config.js']:
    txt += open(f, encoding='utf-8').read()
chars = sorted(set(re.findall(r'[가-힣ㄱ-ㆎ]', txt)))
# 숫자·기호, 다른 팀 이름에 자주 쓰일 글자도 넣어 둠
extra = '0123456789회루득점아웃공개번째등위명초중고대학교야구부팀승패·!?+-×∞~%…「」:.,/()★▼'
text = ''.join(chars) + extra
subprocess.check_call(['pyftsubset', sys.argv[1], '--text=' + text, '--flavor=woff2', '--output-file=assets/fonts/steal-ko.woff2', '--layout-features=*', '--no-hinting'])
print(len(set(text)), '글자')
