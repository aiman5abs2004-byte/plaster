# tick.py [width height] : ticks off every board of the square in the finished pictures, as the player's window cuts them out (square.js, frameOf).
# For each board the view in which it is largest there, and how many points of the window it takes. Writes out/boards-ticked.txt.
import sys, json, re, numpy as np
from PIL import Image
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (2560, 1080); aspect = W/H; F = '../../'
plan = open(F+'square-plan.js', encoding='utf-8').read(); boards = json.load(open('out/boards.json')); tour = re.findall(r"'(\w+)'", re.search(r'const TOUR = \[(.*?)\]', open(F+'square.js', encoding='utf-8').read())[1])
shots = json.loads(open('shots.json').read()); shots = {'a': shots.get('a') or dict(u=[-1.22, 1.18], v=[-.40, 1.15]), **{k: v for k, v in shots.items() if k != 'a'}}; best = {}; views = {}
for name in tour:
    if f'"{name}"' not in plan and not re.search(r'\b'+name+r'\s*:\s*\{', plan): print('not in the plan:', name); continue
    m = np.asarray(Image.open(F+f'plaster/building-{name}-map.png').convert('RGB'))[..., 1]; w = m.shape[1]
    got = re.search(r'["\s,{]'+name+r'"?\s*:\s*\{(.*?)\}', plan, re.S)[1]; u0, u1, v0, v1 = [float(x) for k in 'uv' for x in re.search(r'\b'+k+r'"?\s*:\s*\[([^\]]*)\]', got)[1].split(',')]
    h = round(w*(v1-v0)/(u1-u0)); p = w/(u1-u0)
    if name == 'a': high = min(v1-v0, max(.97, 1.87/aspect)); middle, top = -.019, max(v0, -.185-(high-.97)*.302)+high
    else: high = min(v1-v0, (u1-u0)*.985/aspect); middle, top = (u0+u1)/2, min(v1, max(v0, -.17)+high)
    high = min(high, (v1-v0)*.985, (u1-u0)*.985/aspect); half = high*aspect/2; middle = min(max(middle, u0+half), u1-half); top = min(max(top, v0+high), v1)
    cut = m[max(0, int((v1-top)*p)):int((v1-top+high)*p), max(0, int((middle-half-u0)*p)):int((middle+half-u0)*p)]; n = np.bincount(cut.ravel(), minlength=256)*(H/(high*p))**2; views[name] = int((n[1:len(boards)+1] > 60).sum())
    for i in range(1, len(boards)+1):
        if n[i] > best.get(i, (0, ''))[0]: best[i] = (n[i], name)
KIND = dict(m='cover, on the tower', c='printed: the cover', w='digital: words', r='ticker: running words'); lines = []; miss = []
for i, b in enumerate(boards, 1):
    a, v = best.get(i, (0, '-')); ok = a >= 60; lines.append(f"[{'x' if ok else ' '}] {i:3d} {b['name']:34s} {KIND.get(b['kind'], b['kind']):24s} {v:4s} {int(a):7d} points"); miss += [] if ok else [f"{i} {b['name']} ({v} {int(a)})"]
open('out/boards-ticked.txt', 'w', encoding='utf-8').write(f'{len(boards)-len(miss)} of {len(boards)} boards seen at {W} x {H}\n'+'\n'.join(lines)+'\n'); a = sorted(x for x, _ in best.values())
print(f'{len(boards)-len(miss)} of {len(boards)} at {W}x{H}; missing:', ', '.join(miss) or 'none'); print('boards in each view', views); print('smallest', [int(x) for x in a[:8]], 'middle', int(a[len(a)//2]))
