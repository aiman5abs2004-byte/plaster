# seen.py <name>... : on every screen of a shot, the part in which one letter can stand whole: not cut off by the picture, not hidden by a
# house or a post, not turned away. Reads out/<name>.raw, out/boards.json and shots.json, writes out/<name>-seen.json:
# for each screen its number, the middle and the size of that part (from 0 to 1 on the screen), and where it lies in the picture.
import sys, json, numpy as np
from scipy import ndimage as nd
from seecity import NAMES
G = 26      # so many cells across and up
def turn(right=0, tilt=0):
    a, b = np.radians(right), np.radians(tilt); r = np.array([np.cos(a), 0, np.sin(a)]); f = np.array([np.sin(a)*np.cos(b), np.sin(b), -np.cos(a)*np.cos(b)]); return np.array([r, np.cross(r, f), f])
def places(b, k):      # points of a board, in metres
    o = np.array(b['o']); u, v = np.array(b['u']), np.array(b['v'])
    if b['round']: a = b['a0']+(b['a1']-b['a0'])*k[..., 0]; return np.stack([o[0]+b['r']*np.sin(a), o[1]+v[1]*k[..., 1], o[2]+b['r']*np.cos(a)], -1)
    return o+k[..., :1]*u+k[..., 1:]*v
def size(b): return (b['r']*(b['a1']-b['a0']), b['v'][1]) if b['round'] else (np.linalg.norm(b['u']), np.linalg.norm(b['v']))
def seen(name, shot, boards):
    head = np.fromfile(f'out/{name}.raw', np.int32, 3); w, h, n = head; d = np.memmap(f'out/{name}.raw', np.float32, 'r', 12).reshape(n, h, w); ids = np.asarray(d[NAMES.index('board')]).astype(int); lit = np.asarray(d[NAMES.index('boards')]); ids = np.where(lit > .3, ids, 0)
    eye = np.array(shot['eye']); T = turn(shot.get('right', 0), shot.get('tilt', 0)); (u0, u1), (v0, v1) = shot['u'], shot['v']; many = np.bincount(ids.ravel(), minlength=len(boards)+1); out = []
    def put(p): q = (p-eye)@T.T; z = np.maximum(q[..., 2], 1e-3); return np.stack([q[..., 0]/z, q[..., 1]/z], -1), q[..., 2] > .1
    c = (np.arange(G)+.5)/G; grid = np.stack(np.meshgrid(c, c), -1)      # [row (up), column]
    for i, b in enumerate(boards):
        if b['kind'] not in 'wr' or many[i+1] < 24: continue
        uv, before = put(places(b, grid)); x = ((uv[..., 0]-u0)/(u1-u0)*w).astype(int); y = ((v1-uv[..., 1])/(v1-v0)*h).astype(int); inside = before & (x > 2) & (x < w-3) & (y > 2) & (y < h-3); there = np.zeros((G, G), bool)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1): there |= inside & (ids[np.clip(y+dy, 0, h-1), np.clip(x+dx, 0, w-1)] == i+1)
        full = nd.binary_closing(np.pad(there, 3), np.ones((3, 3)))[3:-3, 3:-3] & inside
        s = np.zeros((G+1, G+1), int); s[1:, 1:] = full.cumsum(0).cumsum(1); W, H = size(b); best = None; mid = [np.average(np.arange(G)+.5, weights=full.sum(a)+1e-9) for a in (0, 1)]
        # how large things look at each place: points of the picture for one metre across and up
        e = .5/G; right, _ = put(places(b, grid+[e, 0])); left, _ = put(places(b, grid-[e, 0])); up, _ = put(places(b, grid+[0, e])); low, _ = put(places(b, grid-[0, e])); across = np.hypot(*(right-left).transpose(2, 0, 1))/(2*e*W); high = np.hypot(*(up-low).transpose(2, 0, 1))/(2*e*H)
        for y0 in range(G):
            for y1 in range(y0+2, G+1):
                ok = s[y1]-s[y0]; run = np.where(np.diff(ok) == y1-y0, 1, 0); edges = np.flatnonzero(np.diff(np.concatenate([[0], run, [0]])))
                for x0, x1 in zip(edges[::2], edges[1::2]):      # the widest runs of free columns; among them the part that is not seen from the side
                    a = across[(y0+y1)//2, x0:x1]; good = np.flatnonzero(a > a.max()*.45); p, q = x0+good[0], x0+good[-1]+1; wide = across[(y0+y1)//2, p:q].sum()*W/G; tall = high[y0:y1, (p+q)//2].sum()*H/G; score = min(.84*wide/.60, .80*tall)-.05*np.hypot(((p+q)/2-mid[0])/G*wide, ((y0+y1)/2-mid[1])/G*tall)+.01*np.sqrt(wide*tall)
                    if best is None or score > best[0]: best = (score, p, q, y0, y1, wide, tall)
        if best is None or best[0] < .0022: continue
        _, p, q, y0, y1, wide, tall = best; middle, _ = put(places(b, np.array([(p+q)/2/G, (y0+y1)/2/G]))); out.append([i+1]+[round(float(v), 4) for v in ((p+q)/2/G, (y0+y1)/2/G, (q-p)/G, (y1-y0)/G, *middle, wide, tall)])
    return sorted(out, key=lambda r: r[5])
def bright(name, shot):      # the three boards that fill most of the picture, as rectangles: from them the rays start
    head = np.fromfile(f'out/{name}.raw', np.int32, 3); w, h, n = head; d = np.memmap(f'out/{name}.raw', np.float32, 'r', 12).reshape(n, h, w); ids = np.asarray(d[NAMES.index('board')][::2, ::2]).astype(int); ids = np.where(np.asarray(d[NAMES.index('boards')][::2, ::2]) > .5, ids, 0)
    (u0, u1), (v0, v1) = shot['u'], shot['v']; H, W = ids.shape; many = np.bincount(ids.ravel()); many[0] = 0; out = []
    for i in np.argsort(-many)[:3]:
        y, x = np.nonzero(ids == i); x0, x1 = np.percentile(x, [.5, 99.5]); y0, y1 = np.percentile(y, [.5, 99.5]); out.append([u0+(u1-u0)*x0/W, v1-(v1-v0)*y1/H, u0+(u1-u0)*(x1+1)/W, v1-(v1-v0)*y0/H])
    return sorted(out, key=lambda r: abs(r[0]+r[2]-u0-u1))      # the one next to the middle first
if __name__ == '__main__':
    boards = json.load(open('out/boards.json')); shots = json.load(open('shots.json'))
    for name in sys.argv[1:]:
        r = seen(name, shots[name], boards); json.dump(r, open(f'out/{name}-seen.json', 'w')); print(name, len(r), 'screens')
        if len(sys.argv) == 2:
            for q in r: print('%4d %-22s %s  part %.2f %.2f %.2f %.2f  at %.3f %.3f  wide %.3f high %.3f' % (q[0], boards[q[0]-1]['name'], boards[q[0]-1]['kind'], *q[1:]))
