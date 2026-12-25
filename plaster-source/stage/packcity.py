# packcity.py <name> <folder> [quality] : one rendered shot of the square (out/<name>.raw, and out/under-<name>.raw, what its wet street mirrors)
# as pictures for the player, and out/<name>-light.json: how large they are, and how strongly each kind of light was written (plancity.py).
# <folder>/building-<name>-0..3.avif hold four grey tiles each, one below the other.
#   0  light of the sky, of the sun, of the boards of the tower, of those on the left
#   1  of those on the right, of those further away, of lamps and small boards in the street, of those behind the viewer
#   2  lit rooms, lamps and letters, how much is a board, how much is open sky
#   3  the colour of the things (how much of it is red, how much blue), how strongly glass mirrors a board, how wet the ground is
# Below each tile lies a strip a fifth or so as high: what the street mirrors, at half the size.
# <folder>/building-<name>-map.png : how near (8 m is full), the board's number, the room's number (from 241 a sign of neon); below it, at half
# the size, which board glass mirrors, and where on it. Light is kept as a root, so that dark places have as many steps as bright ones.
import sys, os, json, time, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy import ndimage as nd
from seecity import load
Image.MAX_IMAGE_PIXELS = None
name, folder = sys.argv[1:3]; quality = int(sys.argv[3]) if len(sys.argv) > 3 else 62
LIGHTS = ['sky', 'sun', 'mid', 'left', 'right', 'far', 'street', 'north', 'rooms', 'glows']
# What only one point in some thousands is brighter than is written as full: a lamp seen from close by must not make all else coarse.
def scale_of(c):
    out = {}
    for k in LIGHTS: x = np.asarray(c[k])[::2, ::2]; x = x[x > 0]; out[k] = float(max(np.percentile(x, 99.98)*1.02 if x.size > 200 else 0, .02))
    return out
GONE = .97
def near_of(number, reach, where):      # numbers reach a little over their edges, where they are only part of a point
    d, at = nd.distance_transform_edt(number == 0, return_indices=True); take = (d > 0) & (d <= reach) & where; return at, take
def prepare(c):
    h, w = np.asarray(c['sky']).shape; out = {}
    for k, s in SCALE.items():
        x = np.maximum(np.asarray(c[k]), 0).astype('f')
        out[k] = (np.sqrt(np.clip(x/s, 0, 1))*255+.5).astype('uint8')
    gone = np.clip(np.asarray(c['gone']), 0, 1)
    for k in ('boards', 'gone', 'gloss', 'wet'): out[k] = (np.sqrt(np.clip(np.asarray(c[k]), 0, 1)) if k == 'gloss' else np.clip(np.asarray(c[k]), 0, 1))*255+.5; out[k] = out[k].astype('uint8')
    # A point without a colour of its own takes that of its neighbours, so that nothing hard is left at the edges of boards and sky.
    solid = (np.asarray(c['tone'])+np.asarray(c['glows'])+np.asarray(c['rooms'])) > .004
    if (~solid).any(): at = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    for k in ('huer', 'hueb'):
        x = np.asarray(c[k]).astype('f')
        if (~solid).any(): x = x[at[0], at[1]]; soft = nd.uniform_filter(x, 9); x = np.where(solid, x, soft)
        out[k] = (np.clip(x, 0, 1)*255+.5).astype('uint8')
    board = np.asarray(c['board']).astype(int); room = np.asarray(c['room']).astype(int); far = np.asarray(c['farness']); kind = np.asarray(c['kind'])
    (y, x), take = near_of(board, 3.2, out['boards'] > 0); ids = np.where(take, board[y, x], board)
    (y, x), take = near_of(room, 2.3, kind != 1); rooms = np.where(take, room[y, x], room)
    near = np.where(gone > GONE, 0, np.clip(8/np.maximum(far, 8), 0, 1)); themap = np.stack([(near*255+.5).astype('uint8'), ids.astype('uint8'), rooms.astype('uint8')], -1)
    which = np.asarray(c['mirror']).astype(int); (y, x), take = near_of(which, 3.2, out['gloss'] > 0)
    glass = np.stack([np.where(take, which[y, x], which).astype('uint8')]+[(np.clip(np.where(take, np.asarray(c[k])[y, x], np.asarray(c[k])), 0, 1)*255+.5).astype('uint8') for k in ('mirroru', 'mirrorv')], -1)
    return out, themap, glass[::2, ::2][:h//2, :w//2]
start = time.time(); c = load(f'out/{name}.raw'); h, w = np.asarray(c['sky']).shape; SCALE = scale_of(c); print(name, w, h, {k:round(v, 3) for k, v in SCALE.items()})
with ThreadPoolExecutor(2) as pool: (out, themap, glass), low = pool.map(prepare, [c]+([load(f'out/under-{name}.raw')] if os.path.exists(f'out/under-{name}.raw') else [None])) if os.path.exists(f'out/under-{name}.raw') else (prepare(c), None)
strip = 0
if low: strip = low[0]['sky'].shape[0]; assert abs(low[0]['sky'].shape[1]-w/2) < 1.5
strip += strip & 1
def tile(k):      # the picture, and the strip below it
    if not low: return out[k]
    a = np.zeros((h+strip, w), 'uint8'); a[:h] = out[k]; b = low[0][k]; a[h:h+b.shape[0], :b.shape[1]] = b; a[h:h+b.shape[0], b.shape[1]:] = b[:, -1:]; return a
def save(tiles, i):
    sheet = Image.new('L', (w, (h+strip)*4))
    for k, t in enumerate(tiles): sheet.paste(Image.fromarray(tile(t)), (0, (h+strip)*k))
    file = os.path.join(folder, f'building-{name}-{i}.avif'); 
    for again in range(4):      # with little memory left the encoder gives up: once more, a little later
        try: sheet.save(file, 'AVIF', quality=quality, speed=5, subsampling='4:0:0', max_threads=4); break
        except (RuntimeError, MemoryError):
            if again == 3: raise
            time.sleep(3)
    return os.path.getsize(file)//1024
ORDER = [['sky','sun','mid','left'], ['right','far','street','north'], ['rooms','glows','boards','gone'], ['huer','hueb','gloss','wet']]
with ThreadPoolExecutor(2) as pool: sizes = list(pool.map(lambda a: save(*a), [(t, i) for i, t in enumerate(ORDER)]))
full = np.zeros((h+strip+(h+strip)//2, w, 3), 'uint8'); full[:h] = themap; g = glass; full[h+strip:h+strip+g.shape[0], :g.shape[1]] = g
if low: full[h:h+low[1].shape[0], :low[1].shape[1]] = low[1]; g = low[2]; y = h+strip+h//2; full[y:y+g.shape[0], :g.shape[1]] = g
file = os.path.join(folder, f'building-{name}-map.png'); Image.fromarray(full).save(file, optimize=True); sizes.append(os.path.getsize(file)//1024)
json.dump({'size':[w, h, strip], 'light':[round(SCALE[k], 4) for k in LIGHTS]}, open(f'out/{name}-light.json', 'w')); print(sizes, sum(sizes), 'KB', round(time.time()-start, 1), 's')
