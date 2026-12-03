# 게임에 쓰는 한글 글자만 뽑아 Black Han Sans(OFL) 작은 글꼴 만들기. 글자가 바뀌면 다시 실행.
import re, subprocess, glob
base='/home/user/dybbr.github.io/games/bubble/'
txt=''.join(open(f,encoding='utf-8').read() for f in [base+'index.html',base+'game.js',base+'config.js'])
chars=sorted(set(re.findall(r'[가-힣]',txt)))
extra='0123456789+-!?.,·: ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz회초말점승패무연속타자투수포수감독우리팀최고기록신도전성공실패다시처음으로계속하기이닝종료게임오버'
text=''.join(chars)+extra
subprocess.run(['pyftsubset','/root/.fonts/BlackHanSans.ttf','--text='+text,'--flavor=woff2','--output-file='+base+'assets/fonts/black-han-sans-sub.woff2','--layout-features=*'],check=True)
import os; print(len(set(text)),'글자', os.path.getsize(base+'assets/fonts/black-han-sans-sub.woff2'),'bytes')
