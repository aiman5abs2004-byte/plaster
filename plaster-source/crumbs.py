# python crumbs.py <piece.png> <smallest island, in pixels>: takes away crumbs that lie on their own beside a break
import sys
from collections import deque
import numpy as np
from PIL import Image, ImageFilter
f, least = sys.argv[1], int(sys.argv[2]); im = Image.open(f).convert('RGBA'); a = np.asarray(im).astype(np.int32).copy(); wall = np.array([238, 237, 234])
on = a[..., :3]*a[..., 3:]/255+wall*(1-a[..., 3:]/255); differs = np.abs(on-wall).max(axis=2) > 5
small = np.asarray(Image.fromarray((differs*255).astype('uint8')).filter(ImageFilter.MaxFilter(9)).resize((im.width//4, im.height//4), Image.BOX)) > 40
h, w = small.shape; seen = np.zeros((h, w), int); n = 0; sizes = []
for y in range(h):
    for x in range(w):
        if small[y, x] and not seen[y, x]:
            n += 1; q = deque([(y, x)]); seen[y, x] = n; c = 0
            while q:
                j, i = q.popleft(); c += 1
                for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    J, I = j+dj, i+di
                    if 0 <= J < h and 0 <= I < w and small[J, I] and not seen[J, I]: seen[J, I] = n; q.append((J, I))
            sizes.append(c*16)
keep = np.zeros((h, w), np.uint8)
for k, s in enumerate(sizes):
    if s >= least: keep[seen == k+1] = 255
far = Image.fromarray(keep).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(3)).resize(im.size, Image.BILINEAR)
m = np.clip(np.asarray(far).astype(float)*1.6, 0, 255)/255; a[..., 3] = (a[..., 3]*m).astype(int)
Image.fromarray(a.astype('uint8'), 'RGBA').save(f, optimize=True)
print(f, 'islands', sorted(sizes, reverse=True)[:12], 'kept', sum(s >= least for s in sizes))
