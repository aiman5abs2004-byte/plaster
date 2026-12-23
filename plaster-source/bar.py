# python bar.py <slab-on.png> <bar.png>: the upper edge of the player bar catches the light
import sys
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
a[0] += 78; a[1] += 26; a[2] += 8
Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(sys.argv[2], optimize=True)
