# python rgba.py <wall colour as r,g,b> <raw .rgba files>: PNG next to each file, and the same on the flat wall for a look
import sys,re,os
import numpy as np
from PIL import Image
wall=tuple(int(v) for v in sys.argv[1].split(','))
for f in sys.argv[2:]:
    w,h=map(int,re.search(r'(\d+)x(\d+)\.rgba$',f).groups()); a=np.fromfile(f,np.uint8).reshape(h,w,4); im=Image.fromarray(a,'RGBA'); o=re.sub(r'-?\d+x\d+\.rgba$','',f); im.save(o+'.png',optimize=True)
    b=Image.new('RGBA',im.size,wall+(255,)); b.alpha_composite(im); b.convert('RGB').save(o+'-on.png'); print(os.path.basename(o),im.size,os.path.getsize(o+'.png')//1024,'KB corner',a[-10,10],'middle bottom',a[-10,w//2])
