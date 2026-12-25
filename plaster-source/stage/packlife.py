# packlife.py <folder> : everything that moves in the square as one picture without loss, building-life.png, three bytes in each point:
# the length of a table (4 bytes), the table (JSON), and then what it speaks of.
#   models   out/cars.bin and out/folk.bin: for each a list of corners and one of triangles, every number as the step from the one before it
#   light    out/light.raw: the light at places of a grid, on six sides, from eight groups; roots, in SCALE
#   chairs   out/chairs.txt; ways and those who stand: out/ways.json (ways.py)
import sys, os, json, struct, numpy as np; from PIL import Image
SCALE = [.75, .95, .1, .15, .13, .18, .28, .35]      # sky sun mid left right far street north
blob = bytearray(); table = {'models':[], 'scale':SCALE}
def put(a): at = len(blob); blob.extend(np.asarray(a, 'uint8').tobytes()); return at
def steps(a, axis_first):      # 16 bit numbers as zigzag steps, low bytes first and then high ones
    a = np.asarray(a, 'int32'); d = np.diff(a, prepend=axis_first); d = ((d+32768) & 65535)-32768; z = ((d << 1) ^ (d >> 31)) & 65535; return np.concatenate([z & 255, z >> 8]).astype('uint8')
def way(k):      # the two numbers of a direction, opened
    x, z = k[:, 0]/127, k[:, 1]/127; y = 1-abs(x)-abs(z); low = y < 0; a = np.where(low, (1-abs(z))*np.where(x < 0, -1, 1), x); b = np.where(low, (1-abs(x))*np.where(z < 0, -1, 1), z); q = np.stack([a, y, b], -1); return q/np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
def closed(q):
    q = q/np.maximum(abs(q).sum(1, keepdims=True), 1e-9); x, y, z = q.T; low = y < 0; u = np.where(low, (1-abs(z))*np.where(x < 0, -1, 1), x); v = np.where(low, (1-abs(x))*np.where(z < 0, -1, 1), z); return np.clip(np.round(np.stack([u, v], -1)*127), -127, 127).astype('int8')
def lighter(c, t, cell):      # for far away: corners closer together than `cell` metres become one, and what then has no surface any more goes
    p = c[:, :6].copy().view('<i2').astype('f8')/4096; q = way(c[:, 6:8].copy().view('int8').astype('f8')); hue = c[:, 8:11].astype('f8'); kind = c[:, 11].astype('int64'); t = t.reshape(-1, 3).astype('int64')
    g = np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]]); area = np.linalg.norm(g, axis=1); weigh = np.bincount(t.ravel(), np.repeat(area, 3), len(c))+1e-9
    k = np.floor(p/cell+.5).astype('int64')+512; _, near = np.unique(k[:, 0]*1048576+k[:, 1]*1024+k[:, 2], return_inverse=True); n = near.max()+1; heavy = np.bincount(near, weigh, n); place = np.stack([np.bincount(near, weigh*p[:, i], n)/heavy for i in range(3)], -1)
    a = near[t]; t = t[(a[:, 0] != a[:, 1]) & (a[:, 1] != a[:, 2]) & (a[:, 0] != a[:, 2])]
    side = (q[:, 0] > 0)*1+(q[:, 1] > 0)*2+(q[:, 2] > 0)*4+np.argmax(abs(q), 1)*8; tone = (hue.mean(1)//52).astype('int64'); _, one = np.unique(near*(1 << 20)+kind*4096+side*64+tone, return_inverse=True); m = one.max()+1; w = np.bincount(one, weigh, m); mean = lambda v: np.stack([np.bincount(one, weigh*v[:, i], m)/w for i in range(v.shape[1])], -1)
    out = np.zeros((m, 12), 'uint8'); first = np.zeros(m, 'int64'); first[one] = np.arange(len(c)); out[:, :6] = np.round(place[near[first]]*4096).astype('<i2').copy().view('uint8').reshape(m, 6); out[:, 6:8] = closed(mean(q)).view('uint8'); out[:, 8:11] = np.clip(np.round(mean(hue)), 0, 255); out[:, 11] = kind[first]
    t = one[t]; _, once = np.unique(np.sort(t, 1), axis=0, return_index=True); t = t[np.sort(once)]; used, t = np.unique(t.ravel(), return_inverse=True); order = np.zeros(len(used), 'int64')-1; seen_, start = np.unique(t, return_index=True); order[seen_[np.argsort(start)]] = np.arange(len(seen_)); back = np.argsort(order)
    return out[used[back]], order[t].astype('<u2')
FAR = {'cars':(.11, .20), 'folk':(.055, .10)}; LEVELS = 5      # three levels come from the models, two more are made here
for name in ('cars', 'folk'):
    b = open(f'out/{name}.bin', 'rb').read(); n = struct.unpack_from('<i', b, 4)[0]; p = 8
    every = []
    for k in range(n):
        corners, count = struct.unpack_from('<2i', b, p); p += 8; c = np.frombuffer(b, 'uint8', corners*12, p).reshape(-1, 12); p += corners*12; t = np.frombuffer(b, '<u2', count, p); p += count*2; every.append((c, t))
    last = every[n//3*2:]; every += [lighter(c, t, cell) for cell in FAR[name] for c, t in last]; n = len(every); print(name, [len(t)//3 for _, t in every[-2*len(last):]])
    for k, (c, t) in enumerate(every):
        corners, count = len(c), len(t)
        place = c[:, :6].copy().view('<i2'); one = {'set':name, 'far':k//(n//LEVELS), 'corners':corners, 'points':count, 'at':len(blob), 'low':[round(float(v)/4096, 3) for v in place.min(0)], 'high':[round(float(v)/4096, 3) for v in place.max(0)]}
        for i in range(3): put(steps(place[:, i], 0))
        for i in range(6, 12): put(np.diff(c[:, i].astype('int32'), prepend=0) & 255)
        # a triangle mostly names the corner that comes next: its number is told as the distance from the highest one so far
        top = np.maximum.accumulate(np.concatenate([[-1], t.astype('int32')]))[:-1]+1; away = top-t; assert away.min() >= 0; put(np.concatenate([away & 255, away >> 8])); table['models'].append(one)
head = np.fromfile('out/light.raw', 'int32', 3); nx, nd, n = map(int, head); x0, d0, step, y = np.fromfile('out/light.raw', 'float32', 4, offset=12); v = np.fromfile('out/light.raw', 'float32', offset=28).reshape(nd, nx, 6, 8)
print('light: bright ends', [round(float(np.percentile(v[..., q], 99.8)), 3) for q in range(8)]); v = np.sqrt(np.clip(v/np.array(SCALE, 'f'), 0, 1))*255+.5; v = v.astype('uint8').transpose(2, 3, 0, 1); table['light'] = {'x':round(float(x0), 3), 'd':round(float(d0), 3), 'step':round(float(step), 3), 'wide':nx, 'deep':nd, 'at':len(blob)}
put((np.diff(v.astype('int32'), axis=3, prepend=0) & 255).astype('uint8'))      # sides, groups, rows
table['chairs'] = [[float(q) for q in l.split()] for l in open('out/chairs.txt')]
# every lamp of a signal: place, turn, which crossing it belongs to (44th, 43rd, 42nd, 41st Street and further north), green, amber or red
MIDDLE = [-508, -428, -348, -267.6, -187.9, -108.2, -28.7, 59, 141.7]
table['signals'] = [[float(a), float(b), float(c), float(t), int(np.argmin([abs(-float(c)+.11*float(a)-m) for m in MIDDLE])), int(k)] for a, b, c, t, k in (l.split() for l in open('out/signals.txt'))]
w = json.load(open('out/ways.json')); table['stand'] = w['stand']; table['ways'] = []      # places on the way, in centimetres
for way in w['ways']:
    p = np.round(np.array(way)*100).astype('int32'); table['ways'].append([len(p), len(blob)]+[int(v) for v in p[0]]); put(steps(p[:, 0], int(p[0, 0]))); put(steps(p[:, 1], int(p[0, 1])))
text = json.dumps(table, separators=(',', ':')).encode(); text += b' '*(-len(text) % 4); b = struct.pack('<i', len(text))+text+bytes(blob); w = 1024; h = -(-len(b)//(3*w)); a = np.zeros(w*h*3, 'uint8'); a[:len(b)] = np.frombuffer(b, 'uint8')
f = os.path.join(sys.argv[1], 'building-life.png'); Image.fromarray(a.reshape(h, w, 3)).save(f, optimize=True); print(len(b), 'bytes,', os.path.getsize(f)//1024, 'KB', (w, h), 'models', len(table['models']), 'triangles', sum(m['points']//3 for m in table['models']))
