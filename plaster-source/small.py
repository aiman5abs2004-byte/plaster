# Half-size copies of the wall pictures, for PCs with little graphics power or memory. Every tile is
# made smaller by itself, so nothing runs over from its neighbour. The line drawing keeps its size;
# its four parts lie below one another here.
#   python small.py <plaster folder>
import sys, numpy as np
from PIL import Image
folder = sys.argv[1]
for name in ('wide', 'screen'):
    for wall in range(5):
        picture = Image.open(f'{folder}/{name}-{wall}.jpg').convert('L'); w = picture.width; h = 1350
        tiles = [np.asarray(picture.crop((0, h*i, w, h*(i+1))).resize((w//2, h//2), Image.LANCZOS)) for i in range(4)]
        if picture.height >= h*5: tiles += [np.asarray(picture.crop((w//2*x, h*4+h//2*y, w//2*(x+1), h*4+h//2*(y+1)))) for y in range(2) for x in range(2)]
        out = Image.fromarray(np.vstack(tiles)); out.save(f'{folder}/{name}-{wall}-small.jpg', quality=93, optimize=True); print(name, wall, out.size)
