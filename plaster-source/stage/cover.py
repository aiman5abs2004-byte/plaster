# cover.py [least points] [least share] [views] : which few views show every board of the square? Reads out/survey_*.bin (survey.cpp) and out/boards.json.
# A board counts in a view when so many points of a wide window show it and so much of it is free and inside; one that is nowhere seen that well
# counts from four fifths of the best there is.
import json, math, sys, glob, numpy as np
b=json.load(open('out/boards.json')); N=len(b); names=[x['name'] for x in b]
raw=np.concatenate([np.fromfile(f,'u1').reshape(-1,16+2*N) for f in sorted(glob.glob('out/survey_*.bin'))]); at=raw[:,:16].copy().view('<f4'); share=raw[:,16::2]/255.; points=raw[:,17::2].astype('f4')**2
def table(least=400,free=.35):
    s=np.where(points>=60,share,0); bestS=s.max(0); need=np.minimum(free,bestS*.8); p=np.where((s>=need)&(s>0),points,0); bestP=p.max(0); wants=np.minimum(least,bestP*.6); return (p>=wants)&(p>0),bestS,bestP
def nearest_view(x,y,d,yaw): return int((((at[:,:3]-[x,y,d])**2*[1,4,1]).sum(1)+((at[:,3]-yaw+180)%360-180)**2*50).argmin())
if __name__=='__main__':
    least=float(sys.argv[1]) if len(sys.argv)>1 else 400; free=float(sys.argv[2]) if len(sys.argv)>2 else .35
    M,bestS,bestP=table(least,free); print(len(M),'views,',N,'boards'); print('nowhere well seen:',[(k+1,names[k],round(float(bestS[k]),2),int(bestP[k])) for k in range(N) if bestS[k]<free or bestP[k]<least])
    A=nearest_view(1.34,5,-70,0); left=M.any(0)&~M[A]; print('A',at[A].tolist(),M[A].sum(),'left',left.sum(),'never',[names[k] for k in np.flatnonzero(~M.any(0))])
    F=M.astype('f4'); every=F.sum(1); COST=np.interp(at[:,1],[3,7,18,45],[0,.4,1.5,3])
    def run(first):
        rest=left.copy(); picks=[]
        while rest.any():
            new=F@rest.astype('f4'); v=first if first is not None and not picks else int(np.where(new>0,new+.02*every-COST,-99).argmax()); picks.append(v); rest&=~M[v]
        return picks
    order=np.argsort(-(F@left.astype('f4')-COST)); tries=[run(s) for s in [None]+list(order[:3000:200])]; best=min(tries,key=lambda r:(len(r),sum(COST[r]))); print([len(t) for t in tries])
    rest=left.copy()
    for v in best: new=M[v]&rest; rest&=~M[v]; print(at[v].tolist(),'all',M[v].sum(),'new',new.sum(),(np.flatnonzero(new)+1).tolist() if new.sum()<22 else '')
