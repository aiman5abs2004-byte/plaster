# python dark.py <folder with the finished light pieces and their -part files> <plaster folder>: every
# piece of the app's pages again in dark plaster, into the folder `dark` there.
import glob, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

WALL, DARK = (238, 237, 234), (76, 74, 72)      # the flat wall, light and dark
WORD, CHOSEN = (118, 116, 112), (236, 234, 229)      # a word, and the word of the open page
STONE = (205, 208, 212)      # a crystal
BREAKS = { 'page-break': 'header', 'shelf-break': 'library', 'cover': 'cover' }

def linear(c): c = np.asarray(c, float)/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def screen(l): l = np.clip(l, 0, 1); return np.where(l <= .0031308, l*12.92, 1.055*l**(1/2.4)-.055)*255
def light(rgb): return np.maximum((linear(rgb)*(.2126, .7152, .0722)).sum(-1), 1e-4)
def painted(tone, shade): return linear(tone)*shade[..., None]

# In the dark a shadow shows less, so the same light has to make a larger difference. The depth of a
# break is held back a little, its crumbs are not: every one of them stays to be seen.
def plaster(r, broken, stone):
    own = np.clip(broken*(1-stone), 0, 1)+1e-4; near = np.exp(gaussian_filter(np.log(r)*own, 18)/gaussian_filter(own, 18)); deep = near**broken
    return deep**.80*(r/deep)**(1.10+.45*broken)

def piece(name, letters=None):
    picture, parts = (np.asarray(Image.open(os.path.join(source, name+end+'.png')).convert(kind)).astype(float) for end, kind in (('', 'RGBA'), ('-part', 'RGB'))); parts /= 255
    r, own = light(picture[..., :3])/light(np.array(WALL)), parts[..., :1]
    if letters is None: colour = painted(DARK, plaster(r, parts[..., 1], parts[..., 0]))*(1-own)+painted(STONE, r**1.9)*own
    else: colour = painted(DARK, r**1.10)*(1-own)+painted(letters, r**1.25)*own
    return np.dstack([screen(colour), picture[..., 3]])

def save(name, picture):
    out = np.clip(picture+.5, 0, 255).astype('uint8'); out[out[..., 3] == 0] = (*DARK, 0); file = os.path.join(target, 'dark', name+'.png'); Image.fromarray(out, 'RGBA').save(file, optimize=True); print(name, os.path.getsize(file)//1024, 'KB')

if __name__ == '__main__':
    source, target = sys.argv[1:3]; os.makedirs(os.path.join(target, 'dark'), exist_ok=True)
    for name, made in BREAKS.items(): save(name, piece(made))
    for file in sorted(glob.glob(os.path.join(source, 'word-*-part.png'))+glob.glob(os.path.join(source, 'shelf-*-part.png'))):
        name = os.path.basename(file)[:-9]
        if '-ash-' in name or name == 'word-moon': continue      # in the dark the button is the sun
        save(name, piece(name, WORD)); save(name.replace('-', '-ash-', 1), piece(name, CHOSEN))
