# ways.py : who walks where in the square, and who stands there. Reads out/free.raw (where the ground is free, from the model) and writes out/ways.json.
# A way is found by the shortest path that keeps clear of things and of the ways found before it, so that nobody walks through a table.
import os, sys, json, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy import ndimage as nd
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from routes import ROUTES, WATCH, WATCH_NORTH, CROWDS
h = np.fromfile('out/free.raw', 'int32', 2); X0, D0, CELL = np.fromfile('out/free.raw', 'float32', 3, offset=8); free = np.fromfile('out/free.raw', 'uint8', offset=20).reshape(h[1], h[0])
# The street is only free where it is crossed: along the ladders over the side streets, and on the stripes over the avenue.
from routes import OVER, ALONG
jj, ii = np.mgrid[0:h[1], 0:h[0]]; px, pd = X0+(ii+.5)*CELL, D0+(jj+.5)*CELL; allowed = np.zeros(free.shape, bool)
for (n, s, spans) in OVER:      # a side street from its line n to its line s (d at x = 0, all fall by .11 for each metre), and from which x to which
    band = (pd > n-.11*px-.3) & (pd < s-.11*px+.3)
    for a, b in spans: allowed |= band & (px > a) & (px < b)
for (d, lo, hi) in ALONG: allowed |= (pd > d-.11*px+lo) & (pd < d-.11*px+hi)
free = np.where((free == 2) & ~allowed, 0, free)
clear = nd.distance_transform_edt(free > 0)*CELL
def cell(x, d): return int((d-D0)/CELL), int((x-X0)/CELL)
def nearest_free(j, i, least=.45):
    if clear[j, i] >= least: return j, i
    a, b = max(0, j-24), max(0, i-24); w = clear[a:j+25, b:i+25] >= least; y, x = np.nonzero(w); k = np.argmin((y+a-j)**2+(x+b-i)**2); return y[k]+a, x[k]+b
def path(cost, a, b):      # the cheapest way over a window of the ground
    pad = 60; j0, j1 = max(0, min(a[0], b[0])-pad), min(cost.shape[0], max(a[0], b[0])+pad); i0, i1 = max(0, min(a[1], b[1])-pad), min(cost.shape[1], max(a[1], b[1])+pad); c = cost[j0:j1, i0:i1]; H, W = c.shape; n = np.arange(H*W).reshape(H, W); rows, cols, vals = [], [], []
    for dj, di, l in ((0,1,1), (1,0,1), (1,1,2**.5), (1,-1,2**.5), (1,2,5**.5), (2,1,5**.5), (1,-2,5**.5), (2,-1,5**.5)):
        s = (slice(0, H-dj), slice(max(0, -di), W-max(0, di))); t = (slice(dj, H), slice(max(0, di), W+min(0, di))); v = (c[s]+c[t])/2*l; ok = np.isfinite(v); rows.append(n[s][ok]); cols.append(n[t][ok]); vals.append(v[ok])
    g = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), (H*W, H*W)); s, t = n[a[0]-j0, a[1]-i0], n[b[0]-j0, b[1]-i0]; dist, before = dijkstra(g, directed=False, indices=s, return_predecessors=True)
    if not np.isfinite(dist[t]): return None
    out = [t]
    while out[-1] != s: out.append(before[out[-1]])
    return [(k//W+j0, k%W+i0) for k in out[::-1]]
def family(job):      # all ways of one route, one after the other
    index, (points, count, spread) = job; rng = np.random.RandomState(100+index); taken = np.zeros(free.shape, 'f'); out = []
    for k in range(count):
        wander = nd.gaussian_filter(rng.standard_normal((free.shape[0]//16+1, free.shape[1]//16+1)), 1.2); wander = nd.zoom(wander, 16, order=1)[:free.shape[0], :free.shape[1]]; wander = wander/np.abs(wander).max()
        cost = np.where(clear >= .40, 1+2.2*np.clip(.95-clear, 0, 1)+taken+.55*wander+.55, np.inf); off = (k-(count-1)/2)/max(count-1, 1)*spread if count > 1 else 0; at = []
        for q, (x, d) in enumerate(points):
            a = points[max(q-1, 0)]; b = points[min(q+1, len(points)-1)]; v = np.array([b[0]-a[0], b[1]-a[1]], float); v /= np.hypot(*v); at.append(nearest_free(*cell(x+v[1]*off+rng.uniform(-.3, .3), d-v[0]*off)))
        line = []
        for a, b in zip(at, at[1:]):
            p = path(cost, a, b)
            if p is None: line = None; print('no way', index, points); break
            line += p[bool(line):]
        if not line: continue
        p = np.array(line, float); p = np.stack([X0+(p[:, 1]+.5)*CELL, D0+(p[:, 0]+.5)*CELL], 1); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); n = max(2, int(s[-1]/.5)); t = np.linspace(0, s[-1], n); q = np.stack([np.interp(t, s, p[:, i]) for i in (0, 1)], 1)
        for _ in range(24):      # round, as long as it stays clear
            r = q.copy(); r[1:-1] = q[1:-1]*.5+(q[:-2]+q[2:])*.25; j = ((r[:, 1]-D0)/CELL).astype(int); i = ((r[:, 0]-X0)/CELL).astype(int); ok = clear[j, i] >= .38; q[ok] = r[ok]
        m = np.zeros(free.shape, bool); m[((q[:, 1]-D0)/CELL).astype(int), ((q[:, 0]-X0)/CELL).astype(int)] = True; away = nd.distance_transform_edt(~m)*CELL; taken += 3.5*np.clip(1-away/.95, 0, 1); q = q[::3] if len(q) > 6 else q; out.append(q if k%2 == 0 else q[::-1])
    return out
if __name__ == '__main__':
    with ProcessPoolExecutor(int(os.environ.get("JOBS", 3))) as pool: ways = [w for f in pool.map(family, enumerate(ROUTES)) for w in f]
    taken = np.zeros(free.shape, bool)
    for w in ways:
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(w, axis=0).T))]); t = np.arange(0, s[-1], .2); taken[((np.interp(t, s, w[:, 1])-D0)/CELL).astype(int), ((np.interp(t, s, w[:, 0])-X0)/CELL).astype(int)] = True
    room = np.minimum(nd.distance_transform_edt(~taken)*CELL, clear); rng = np.random.RandomState(7); stand = []; busy = np.zeros(free.shape, bool); chairs = np.loadtxt('out/chairs.txt').reshape(-1, 4)
    for x, d, _, _ in chairs: busy[cell(x, d)] = True
    for (x0, d0, x1, d1, groups) in CROWDS:
        made = 0
        for _ in range(4000):
            if made >= groups: break
            x, d = rng.uniform(x0, x1), rng.uniform(d0, d1); j, i = cell(x, d)
            if free[j, i] != 1 or room[j, i] < .55 or busy[max(0, j-9):j+10, max(0, i-9):i+10].any(): continue
            made += 1; kind = rng.choice([1, 2, 2, 3]); eyes = WATCH if d > -112 else WATCH_NORTH; look = eyes[rng.randint(len(eyes))]; film = rng.uniform() < .55
            for k in range(kind):
                a = rng.uniform(0, 6.28); px, pd = (x, d) if k == 0 else (x+.62*np.cos(a+k*2.1), d+.62*np.sin(a+k*2.1)); jj, ii = cell(px, pd)
                if free[jj, ii] != 1 or clear[jj, ii] < .3 or room[jj, ii] < .45 or busy[jj-1:jj+2, ii-1:ii+2].any(): continue
                busy[jj, ii] = True; talk = kind > 1 and not film; tx, td = (x+(px-x)*-2+.01, d+(pd-d)*-2) if talk and k else (look[0], look[1]); turn = np.arctan2(-(tx-px), (td-pd)); stand.append([round(float(px), 2), round(float(pd), 2), round(float(turn+rng.uniform(-.25, .25)), 2), int(film and k == 0 or film and rng.uniform() < .3)])
    json.dump({'ways':[[[round(float(a), 2), round(float(b), 2)] for a, b in w] for w in ways], 'stand':stand}, open('out/ways.json', 'w')); print(len(ways), 'ways,', sum(len(w) for w in ways), 'points,', len(stand), 'stand')
