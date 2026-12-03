# [D13-01] 게임에 쓰는 한글 글자만 뽑아 Black Han Sans(OFL) 작은 글꼴 만들기. 글자가 바뀌면 다시 실행.
# 준비: pip install fonttools brotli, ~/.fonts/BlackHanSans.ttf (구글 폰트에서 받기)
import re, subprocess, os
base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
txt = ''.join(open(base + f, encoding='utf-8').read() for f in ['index.html', 'game.js', 'config.js'])
chars = sorted(set(re.findall(r'[가-힣]', txt)))
extra = '0123456789+-!?.,·:×↻▶ ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz회초말점승패무연속타자투수포수감독우리팀최고기록신도전성공실패다시처음으로계속하기이닝종료게임오버순위이름별명등급'
text = ''.join(chars) + extra
src = os.path.expanduser('~/.fonts/BlackHanSans.ttf')
subprocess.run(['pyftsubset', src, '--text=' + text, '--flavor=woff2', '--output-file=' + base + 'assets/bhs-sub.woff2', '--layout-features=*'], check=True)
print(len(set(text)), '글자', os.path.getsize(base + 'assets/bhs-sub.woff2'), 'bytes')
