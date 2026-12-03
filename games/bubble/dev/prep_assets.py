# 게임 그림 준비: 힉스필드 원본 → games/bubble/assets (웹용 크기·압축)
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, os, sys
RAW='/home/user/art/raw'; OUT='/home/user/dybbr.github.io/games/bubble/assets'
BK='/mnt/project-files/bukang-cap/배포_v2.171.0/고해상도_AI원본/'
RUN='/home/user/dybbr.github.io/basetalk-runner/game/assets/bg/'
# 1) 공: 원에 딱 맞게 잘라 192px
for f in ['white','red','blue','yellow','green','purple','orange']:
    im=Image.open(f'{RAW}/ball_{f}.png').convert('RGBA'); a=np.array(im)[:,:,3]
    ys,xs=np.where(a>128); cx,cy=xs.mean(),ys.mean(); r=np.sqrt((a>128).sum()/np.pi)+1.5
    box=(int(round(cx-r)),int(round(cy-r)),int(round(cx+r)),int(round(cy+r)))
    c=im.crop(box).resize((384,384),Image.LANCZOS)
    m=Image.new('L',(384*2,384*2),0); ImageDraw.Draw(m).ellipse((3,3,384*2-4,384*2-4),fill=255); m=m.resize((384,384),Image.LANCZOS)
    al=np.minimum(np.array(c.getchannel('A')),np.array(m)); c.putalpha(Image.fromarray(al))
    c=c.resize((192,192),Image.LANCZOS); c.save(f'{OUT}/balls/{f}.webp',quality=92,method=6)
# 2) 부캉이: 내용만 잘라 높이 400
for src,dst in [('bk-img','idle'),('bk-windup','windup'),('bk-throw','throw'),('bk-win','win'),('bk-sad','sad'),('bk-cheer','cheer'),('surprise','surprise')]:
    im=Image.open(BK+src+'.png').convert('RGBA'); bb=im.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
    c=im.crop(bb); h=400; w=round(c.width*h/c.height); c=c.resize((w,h),Image.LANCZOS); c.save(f'{OUT}/bk/{dst}.webp',quality=88,method=6); print(dst,c.size)
# 3) 배경
def bg(src,dst,size=(1080,1920),q=80):
    im=Image.open(src).convert('RGB'); im=im.resize(size,Image.LANCZOS); im.save(f'{OUT}/bg/{dst}.jpg',quality=q,optimize=True,progressive=True)
bg(RUN+'title_night_t.jpg','night'); bg(RUN+'result_t.jpg','fireworks'); bg(RAW+'/bg_sunset.png','sunset'); bg(RAW+'/bg_day.png','day')
bg(RAW+'/keyart2.png','keyart',q=84); bg(RAW+'/arcade_room.png','arcade',size=(810,1440),q=70)
im=Image.open(RUN+'title_night_w.jpg').convert('RGB').resize((1600,905),Image.LANCZOS); im.save(f'{OUT}/bg/night_w.jpg',quality=72,optimize=True,progressive=True)
im=Image.open(RAW+'/keyart_w.png').convert('RGB').resize((1600,905),Image.LANCZOS); im.save(f'{OUT}/bg/keyart_w.jpg',quality=80,optimize=True,progressive=True)
os.system(f'du -sh {OUT}/*; ls -la {OUT}/bg {OUT}/balls')
