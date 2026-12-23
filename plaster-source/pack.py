# python pack.py <raw files> <out folder> <quality>: raw layers -> grey JPEG, four tiles below one another
import sys,glob,os,re
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src,dst,q=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(dst,exist_ok=True)
def one(f):
    n=os.path.basename(f)[:-4]; m=re.search(r'(\d+)x(\d+)$',n); w,h=int(m[1]),int(m[2])
    a=np.fromfile(f,np.uint8).reshape(h,w,4); im=Image.fromarray(np.concatenate([a[:,:,k] for k in range(4)],0),'L')
    o=os.path.join(dst,re.sub(r'-?\d+x\d+$','',n)+'.jpg'); im.save(o,quality=q,optimize=True); return o,os.path.getsize(o)//1024
with ThreadPoolExecutor(6) as p:
    for o,k in p.map(one,sorted(glob.glob(src))): print(o,k,'KB')
