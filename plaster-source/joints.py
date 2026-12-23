# python joints.py <folder with the raw walls> <plaster folder>: evens out the far floor joints and the last
# rows of the back wall, and packs those two layers again
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import median_filter, uniform_filter, map_coordinates, maximum_filter
raw, plaster = sys.argv[1:3]; H = 1350
def joints(r, w):
    # A joint far away is thinner than a pixel, so it came out as single dark and light dots.
    # Averaged along its own direction it is the faint even line it should be.
    top, end = 848, 968; R = r[top:end].astype(float); S = median_filter(R, size=(9, 1), mode='nearest'); D = R-S; M = np.abs(D) > 2.5
    dense = maximum_filter(uniform_filter(M.astype(float), size=(9, 25)) > .30, size=(7, 15)); L = np.where(M & ~dense, D, 0.)
    y, x = np.mgrid[0:end-top, 0:w].astype(float); dx, dy = x-w/2, y+top-798.; n = np.hypot(dx, dy); dx /= n; dy /= n
    out = np.zeros_like(L); k = 0
    for t in range(-26, 27, 2):
        out += map_coordinates(L, [y+dy*t, x+dx*t], order=1, mode='constant'); k += 1
    fade = np.clip((end-12-(y+top))/28., 0, 1)
    fixed = R-L*fade+out/k*fade; r = r.copy(); r[top:end] = np.where(dense, R, np.clip(np.round(fixed), 0, 255)).astype(np.uint8); return r
for name, w in (('screen', 2400), ('wide', 3200)):
    for layer in (0, 4):
        a = np.fromfile(os.path.join(raw, f'{name}-{layer}-{w}x{H}.raw'), np.uint8).reshape(H, w, 4)
        if layer == 0: a[:, :, 0] = joints(a[:, :, 0], w)
        else:
            foot = (a[862, :, 3] == 255) & (a[866, :, 3] == 0); row = np.median(a[858:862, :, 0], 0).astype(np.uint8)
            for y in range(863, 867): a[y, foot, 0] = row[foot]
        f = os.path.join(plaster, f'{name}-{layer}.jpg')
        Image.fromarray(np.concatenate([a[:, :, k] for k in range(4)], 0), 'L').save(f, 'JPEG', quality=96, optimize=True); print(f, os.path.getsize(f)//1024, 'KB')
