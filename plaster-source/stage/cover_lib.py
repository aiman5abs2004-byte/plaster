import sys,time,numpy as np
from cover import *
def search(least,free,seconds,fixed=[],high=1.0,seed=0):
    M,bestS,bestP=table(least,free); A=nearest_view(1.34,5,-70,0); base=M[A].copy()
    for f in fixed: base|=M[f]
    left=M.any(0)&~base; cols=np.flatnonzero(left); F=M[:,cols].astype('f4'); every=M.sum(1); COST=np.interp(at[:,1],[3,7,18,45],[0,.4,1.5,3])*high
    # keep only views that add something, and of equal ones the best
    keep=np.flatnonzero(F.sum(1)>0); F=F[keep]; score=(.02*every-COST)[keep]; rng=np.random.default_rng(seed); n=len(cols); best=None; end=time.time()+seconds
    def fill(rest,noise):
        picks=[]
        while rest.any():
            new=F@rest.astype('f4'); v=int(np.where(new>0,new*(1+noise*rng.random(len(new)))+score*.3,-99).argmax()); picks.append(v); rest=rest&(F[v]==0)
        return picks
    cur=fill(np.ones(n,bool),0); best=cur
    while time.time()<end:
        k=rng.integers(1,max(2,len(cur)//2+1)); stay=[cur[i] for i in rng.permutation(len(cur))[k:]]; rest=np.ones(n,bool)
        for v in stay: rest&=F[v]==0
        new=stay+fill(rest,.25)
        if len(new)<=len(cur): cur=new
        if (len(cur),-score[cur].sum())<(len(best),-score[best].sum()): best=cur
    return [int(keep[v]) for v in best],M,left
