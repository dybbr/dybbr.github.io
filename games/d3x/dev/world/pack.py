# 만든 그림을 게임용으로 줄여 저장 (색 1024 webp · 법선 512 webp)
from PIL import Image, ImageFilter
import numpy as np, sys
O = '../../assets/tex/'
for k in sys.argv[1:] or ['grass', 'dirt']:
    c = Image.open(f'/tmp/qa/{k}_c.png').convert('RGB'); n = Image.open(f'/tmp/qa/{k}_n.png').convert('RGB'); c.save(O + k + '.webp', quality=82, method=6)
    a = np.asarray(n, 'f') / 127.5 - 1; a[..., 2] = np.maximum(a[..., 2], .25); 
    if k == 'grass': a[..., :2] *= .8
    a /= np.linalg.norm(a, axis=-1)[..., None]; Image.fromarray(((a * .5 + .5) * 255).round().astype('u1')).resize((512, 512), Image.BOX).save(O + k + '_n.webp', quality=88, method=6)
import os
print({f: os.path.getsize(O + f) // 1024 for f in os.listdir(O)})
