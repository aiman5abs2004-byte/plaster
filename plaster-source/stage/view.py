# view.py <raw> <png> [day|sum|group name ...] [width] : a quick look at a picture
import sys,numpy as np; from PIL import Image
N=['sky','sun','screens','lower','arches','arches2','faces','heads','terrace','booth','veins','ledmask','nx','ny','nz','depth','tone','gone','skin']
def load(f):
    d=np.memmap(f,dtype=np.float32,mode='r'); w,h,c=np.frombuffer(d[:3].tobytes(),dtype=np.int32); return {N[i]:np.array(d[3+i*w*h:3+(i+1)*w*h]).reshape(h,w) for i in range(c)}
def film(x): x=np.maximum(x,0); x=x*.9; return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)**(1/2.2)
if __name__=='__main__':
    c=load(sys.argv[1]); what=sys.argv[3] if len(sys.argv)>3 else 'day'
    if what=='day': v=c['sky']*.30+c['sun']*.75+c['gone']*.35+c['ledmask']*.05
    elif what in c: v=c[what]*(float(sys.argv[5]) if len(sys.argv)>5 else 1)
    im=Image.fromarray((film(v)*255).astype('uint8')); W=int(sys.argv[4]) if len(sys.argv)>4 else im.width
    if W!=im.width: im=im.resize((W,im.height*W//im.width),Image.LANCZOS)
    im.save(sys.argv[2])
