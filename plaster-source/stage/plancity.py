# plancity.py <square-plan.js> [name]... : what the player has to know about the square: where its boards are (out/boards.json, written
# by square.cpp), from where the shots were taken (shots.json), and what can be seen of the screens in each of them (seen.py).
import sys, json, os, re
from concurrent.futures import ProcessPoolExecutor
from seen import seen, bright
boards = json.load(open('out/boards.json')); shots = json.load(open('shots.json')); KIND = {'c':0, 'm':1, 'w':2, 'r':3}; around = [[float(v) for v in l.split()] for l in open('out/around.txt')]
f = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.').replace('-0.', '-.') if abs(v) >= 1 else (f'{v:.3f}'.rstrip('0').rstrip('.') or '0').replace('0.', '.', 1) if abs(v) >= .0005 else '0'
lines = []
def rowOf(r): return '['+','.join([str(r[0])]+[f(v) for v in r[1:]])+']'
def shotOf(name):      # what was found out about a shot is kept, so its large file need not be
    kept = f'out/{name}-plan.txt'
    if os.path.exists(f'out/{name}.raw') and not (os.path.exists(kept) and os.path.getmtime(kept) > max(os.path.getmtime(f'out/{name}.raw'), os.path.getmtime(f'out/{name}-light.json'))): text = findOut(name); open(kept, 'w').write(text)
    return open(kept).read()
def findOut(name):
    shot = shots[name]; how = json.load(open(f'out/{name}-light.json')); text = json.dumps(shot, separators=(',', ':'))[1:-1]
    return f'{name}:{{'+text+f",size:{json.dumps(how['size'], separators=(',', ':'))},light:[{','.join(f(v) for v in how['light'])}],\n    rays:[{','.join('['+','.join(f(v) for v in b)+']' for b in bright(name, shot))}],\n    seen:[{','.join(rowOf(r) for r in seen(name, shot, boards))}] }}"
if __name__ != '__main__': boards_ = []
else: boards_ = boards
for b in boards_:
    if b['round']: row = [KIND[b['kind']], *b['o'], b['r'], b['a0'], b['a1'], b['v'][1]]
    else: row = [KIND[b['kind']], *b['o'], *b['u'], *b['v']]
    lines.append('['+','.join(f(v) for v in row)+f"],      // {len(lines)+1} {b['name']}")
if __name__ == '__main__':
    names = [n for n in (sys.argv[2:] or shots) if os.path.exists(f'out/{n}-light.json')]
    with ProcessPoolExecutor(2) as pool: views = list(pool.map(shotOf, names))
    ring = json.load(open('out/around-light.json'))
    text = """'use strict';
// Times Square, measured: made by plaster-source/stage/plancity.py, not by hand.
// Lengths are metres, x to the right, y up, z towards the viewer; the middle of the tower's north face is at 0, 0, 0.
// `boards`: what one shows (0 the cover, 1 the cover on the tower, 2 words, 3 words that run), then its lower left corner and
// its two edges, or for a bent one the middle of its circle, its radius, from and to which angle it goes, and its height.
// Their order is the number that the pictures of a shot give them, beginning with 1.
// `shots`: the eye, how far it is turned to the right and up (degrees), and what the picture shows: for one metre ahead, how
// many metres to the left and right, down and up. `size`: how large its pictures are, and how high the strip with the mirror below them;
// `light`: how strongly each kind of light was written; `rays`: where its brightest boards lie. `seen`: its screens, and the
// part of each that nothing hides: the number, the middle and the size of that part on the screen, and where and how large it is in the picture.
// `around`: the places of the avenue from which all that is around was drawn.
window.SQUARE = {
boards:[
"""+'\n'.join(lines)+"""
],
shots:{
  """+',\n  '.join(views)+"""
},
around:"""+json.dumps(around, separators=(',', ':'))+f""",
ring:{{size:{json.dumps(ring['size'], separators=(',', ':'))},light:[{','.join(f(v) for v in ring['light'])}]}}
}};
"""
    text = re.sub(r'"([a-z]+)":', r'\1:', text); open(sys.argv[1], 'w', encoding='utf-8', newline='\n').write(text); print(len(boards), 'boards', len(views), 'shots', len(text)//1024, 'KB')
