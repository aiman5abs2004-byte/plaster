# pack.py <raw> <folder> <prefix> [quality] [width of the frame, height of the eye] : the rendered stage as pictures
# for the player. The frame is 146.963 m wide and seen from 9 m for 2026, 122.47 m and 6.25 m for 2018.
# <prefix>-0..3.jpg hold four grey tiles each, one below the other; -small has half the size.
#   0  sky, sun, light of the upper screen, light of the lower screens
#   1  arches, every other arch, the great face, the other heads
#   2  terraces and windows, booth and ground, gold veins, how much of the screens is seen
#   3  open sky, distance, how far to the nearest bold line, how far to the nearest fine line
# Light is kept as a root, so that dark places have as many steps as bright ones.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
exec(open('view.py').read().split("if __name__")[0])
raw, folder, prefix = sys.argv[1:4]; quality = int(sys.argv[4]) if len(sys.argv) > 4 else 88; WIDE, EYE = (float(sys.argv[5]), float(sys.argv[6])) if len(sys.argv) > 6 else (146.963, 9.)
class Late(dict):      # one part of the file after the other: it is large
    def __init__(self, f): self.d = np.memmap(f, dtype=np.float32, mode='r'); self.w, self.h, self.c = np.frombuffer(self.d[:3].tobytes(), dtype=np.int32)
    def __getitem__(self, k): i = N.index(k); s = int(self.w)*int(self.h); return np.array(self.d[3+i*s:3+(i+1)*s]).reshape(self.h, self.w)
c = Late(raw); h, w = int(c.h), int(c.w)
HIGH = WIDE*h/w; SHORE = .593+EYE*.8444/HIGH
SCALE = {'sky':.8,'sun':1.,'screens':.4,'lower':.4,'arches':1.2,'arches2':1.2,'faces':1.2,'heads':1.2,'terrace':1.2,'booth':.9,'veins':1.}
gone = np.clip(c['gone'], 0, 1)
depth = np.where(gone > .97, 400, c['depth']).astype('f')
n = np.stack([c['nx'], c['ny'], c['nz']], -1); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6); tone = c['tone']; ledmask = c['ledmask']

# Noise: a point takes part of its neighbours that lie on the same face. Only the lamps need it, whose light is
# rare; what the eye reads as texture comes with the sky and the sun, which stay as they are.
def calm(x, rounds, strength):
    for r in range(rounds):
        step = 1 << r; total = np.zeros_like(x); weight = np.zeros_like(x); size = np.maximum(nd.uniform_filter(x, 5), 1e-4)
        for dy, dx in [(0,0),(0,1),(1,0),(0,-1),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)]:
            s = (dy*step, dx*step); y = np.roll(x, s, (0, 1)); m = np.roll(n, s, (0, 1)); z = np.roll(depth, s, (0, 1)); t = np.roll(tone, s, (0, 1))
            k = np.maximum(np.einsum('ijk,ijk->ij', n, m), 0)**24*np.exp(-np.abs(z-depth)/(.35*step))*np.exp(-np.abs(t-tone)*9)*np.exp(-np.abs(y-x)/(strength*size+.004))
            if dy or dx: k *= .6
            total += y*k; weight += k
        x = total/np.maximum(weight, 1e-6)
    return x
def spots(x):      # single stray points of light
    m = nd.median_filter(x, 3); return np.where(x > m*2.2+.02, m, x)

out = {}
# The light alone, without the grain of the plaster, is smooth: it is evened out and gets its grain back.
grain = np.maximum(tone, .03)
for name in SCALE:
    x = np.maximum(c[name], 0)
    if name in ('sky', 'sun'): x = calm(x/grain, 1, .30)*grain
    elif name != 'veins': x = calm(spots(x)/grain, 3 if name in ('screens', 'lower') else 2, 1.3 if name in ('screens', 'lower') else .8)*grain
    out[name] = x.astype('f')
row = ((np.arange(h)[:, None]+.5)/h).astype('f'); up = EYE-(row-.593)*HIGH/130*depth
print('height of the lowest rows', np.percentile(up[int(h*.9):], [5, 50, 95]))
floor = nd.binary_closing((np.abs(up-np.median(up[int(h*.9):])) < .30) & (n[..., 1] > .9) & (row > SHORE), np.ones((3, 3)), 2) | (row > .593+EYE*1.2222/HIGH)
# What the ground mirrors is soft anyway.
for name in SCALE:
    x = out[name]
    if name in ('sky', 'sun'): x = np.where(floor, (nd.gaussian_filter(x/grain, (h/1500, h/1000))*grain).astype('f'), x)
    elif name != 'veins': x = np.where(floor, nd.gaussian_filter(x, (h/700, h/420)), x)
    out[name] = (np.sqrt(np.clip(x/SCALE[name], 0, 1))*255+.5).astype('uint8')
led = np.where(floor, nd.gaussian_filter(ledmask, (h/500, h/600)), ledmask)
out['ledmask'] = np.where(floor, np.sqrt(np.clip(led, 0, 1)), np.clip(led, 0, 1)); out['gone'] = np.where(floor, .5, gone)
out['depth'] = np.clip((np.minimum(depth, 150)-40)/110, 0, 1)

# The drawing. Bold: where something ends in front of something far behind it. Fine: edges within one thing.
z = np.minimum(depth, 170); z = nd.median_filter(z, 3); zy, zx = np.gradient(z); plane = np.abs(zx)+np.abs(zy)
jump = np.maximum(np.abs(z-np.roll(z, 1, 1)), np.abs(z-np.roll(z, 1, 0))); jump = nd.maximum_filter(jump, 2)
m = np.stack([nd.gaussian_filter(n[..., i], h/1458*1.1) for i in range(3)], -1); m /= np.maximum(np.linalg.norm(m, axis=-1, keepdims=True), 1e-6)
bend = np.maximum(1-(m*np.roll(m, 2, 1)).sum(-1), 1-(m*np.roll(m, 2, 0)).sum(-1)); solid = ledmask > .5
skin = c['skin'] > .5; k = max(1, round(h/700)); s = np.stack([nd.gaussian_filter(n[..., i], h/1458*2.2) for i in range(3)], -1); s /= np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-6)
fold = np.maximum(1-np.einsum('ijk,ijk->ij', s, np.roll(s, 2*k, 1)), 1-np.einsum('ijk,ijk->ij', s, np.roll(s, 2*k, 0)))
crest = (fold > .055) & (fold >= .86*nd.maximum_filter(fold, 4*k+1)); del s
edge = lambda b: b ^ nd.binary_erosion(b)
sky = gone > .5; horizon = floor & np.roll(sky, 1, 0) & (row < .593+EYE*.9556/HIGH); top = ~nd.binary_dilation(floor, iterations=max(1, h//700)) | horizon
bold = ((jump > 2.4) | edge(sky | floor) | edge(solid) | horizon) & top; fine = ((jump > .45) | (bend > .42) | (crest & nd.binary_erosion(skin, iterations=2*k))) & top & (gone < .5) & ~solid & ~floor
for b in (bold, fine): b[:4] = b[-4:] = False; b[:, :4] = b[:, -4:] = False      # the frame is no line
def clean(b, least):      # crumbs are no lines
    lab, k = nd.label(b, np.ones((3, 3))); size = np.bincount(lab.ravel()); keep = size >= least; keep[0] = False; return keep[lab]
bold = clean(bold, int(26*h/1458)); fine = clean(fine, int(17*h/1458))
far = lambda b, reach: np.clip(nd.distance_transform_edt(~b)/(reach*h), 0, 1)
out['bold'] = far(bold, .050); out['fine'] = far(fine, .030)

ORDER = [['sky','sun','screens','lower'],['arches','arches2','faces','heads'],['terrace','booth','veins','ledmask'],['gone','depth','bold','fine']]
import os
def save(tiles, name, size):
    parts = [Image.fromarray(out[t] if out[t].dtype == np.uint8 else (np.clip(out[t], 0, 1)*255+.5).astype('uint8')) for t in tiles]
    if size != (w, h): parts = [p.resize(size, Image.BOX if t != 'fine' else Image.BILINEAR) for p, t in zip(parts, tiles)]
    sheet = Image.new('L', (size[0], size[1]*4)); [sheet.paste(p, (0, size[1]*i)) for i, p in enumerate(parts)]
    file = os.path.join(folder, name+'.jpg'); sheet.save(file, quality=quality, optimize=True); print(name, sheet.size, os.path.getsize(file)//1024, 'KB')
for i, tiles in enumerate(ORDER):
    if w >= 2800: save(tiles, f'{prefix}-{i}', (w, h)); save(tiles, f'{prefix}-{i}-small', (w//2, h//2))
    else: save(tiles, f'{prefix}-{i}-small', (w, h)); save(tiles, f'{prefix}-{i}', (w, h))
Image.fromarray(((1-np.maximum((out['bold']*.05*h < 1.2), (out['fine']*.03*h < .7)*.55))*255).astype('uint8')).save(f'out/lines-{prefix}.png')
