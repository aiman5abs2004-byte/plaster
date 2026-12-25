import sys,json,numpy as np
from cover import *
from cover_lib import search
least,free,sec=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3]); fixed=[tuple(float(v) for v in a.split(',')) for a in sys.argv[4:]]
M,bestS,bestP=table(least,free); A=nearest_view(1.34,5,-70,0); F=[nearest_view(*f) for f in fixed]; seen=M[A].copy(); print('A',M[A].sum())
for f,v in zip(fixed,F): new=M[v]&~seen; print(f,'->',at[v].tolist(),'all',M[v].sum(),'new',new.sum(),(np.flatnonzero(new)+1).tolist() if new.sum()<14 else ''); seen|=M[v]
rest=M.any(0)&~seen; print('missing',rest.sum(),[(int(k)+1,names[k]) for k in np.flatnonzero(rest)])
r,M,left=search(least,free,sec,F)
for v in sorted(r,key=lambda v:-(M[v]&left).sum()): new=M[v]&left; left&=~M[v]; print('+',at[v].tolist(),'all',M[v].sum(),'new',(np.flatnonzero(new)+1).tolist())
