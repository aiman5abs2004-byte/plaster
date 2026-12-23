# Whose light falls where in the player's room: `bakes.tints` -> wide-tint.jpg and screen-tint.jpg.
#   python tints.py <raw files' folder> <plaster folder>
# Five layers below one another. Red, green and blue are the shares of the first three colours of the
# crystals, what is missing to white is the fourth. A crystal is all its own colour, up to its edge.
import glob, os, re, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
raw, out = sys.argv[1:3]
for name in ('wide', 'screen'):
    layers = []
    for wall in range(5):
        file = glob.glob(f'{raw}/{name}-{wall}-tint-*.raw')[0]; w, h = map(int, re.search(r'(\d+)x(\d+)\.raw$', file).groups())
        share = np.fromfile(file, np.uint8).reshape(h, w, 4).astype(np.float32)/255
        file = glob.glob(f'{raw}/{name}-{wall}-kind-*.raw')[0]; W, H = map(int, re.search(r'(\d+)x(\d+)\.raw$', file).groups())
        kind = np.fromfile(file, np.uint8).reshape(H, W)
        small = lambda mask: np.asarray(Image.fromarray(mask.astype(np.float32), 'F').resize((w, h), Image.BOX))
        own = np.stack([small(kind == 2+slot) for slot in range(4)], 2); stone = own.sum(2, keepdims=True)
        # The light on the plaster is soft: a little blur takes the grain out of it.
        plaster = (share.sum(2) > .5) & (share.max(2) < .999); weight = plaster.astype(np.float32); full = gaussian_filter(weight, 1.1)[..., None]
        soft = np.stack([gaussian_filter(share[..., c]*weight, 1.1) for c in range(4)], 2)/np.maximum(full, 1e-4)
        known = (stone[..., 0] > .02) | (full[..., 0] > .02)
        mixed = np.where(stone > .02, own/np.maximum(stone, 1e-4), soft)
        # Everywhere else it goes on smoothly from the nearest known places, so nothing foreign runs in
        # over an edge.
        for size in (1.5, 3, 6, 12, 24, 48, 96, 400):
            if known.all(): break
            weight = known.astype(np.float32); full = gaussian_filter(weight, size); far = ~known & (full > .06)
            spread = np.stack([gaussian_filter(mixed[..., c]*weight, size) for c in range(4)], 2); mixed[far] = spread[far]/full[far][:, None]; known = known | far
        if not known.any(): mixed[:] = (1, 0, 0, 0)
        mixed /= np.maximum(mixed.sum(2, keepdims=True), 1e-4); layers.append(mixed[..., :3])
    picture = Image.fromarray(np.round(np.vstack(layers)*255).clip(0, 255).astype(np.uint8), 'RGB'); file = f'{out}/{name}-tint.jpg'
    picture.save(file, quality=93, subsampling=0, optimize=True); print(name, picture.size, os.path.getsize(file)//1024, 'KB')
