# seecity.py <raw> <png> [night|day|<channel>] [width] : a quick look at a picture of the square, before the player gets it
import sys, numpy as np; from PIL import Image
NAMES = 'sky sun mid left right far street north rooms glows boards gloss wet nx ny nz tone gone air huer hueb mirror mirroru mirrorv farness board room kind'.split()
def load(name):
    head = np.fromfile(name, np.int32, 3); w, h, n = head; d = np.memmap(name, np.float32, 'r', 12).reshape(n, h, w); return {k: d[i] for i, k in enumerate(NAMES)}
def curve(x):      # like film: soft in the shadows, soft in the lights
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14; return np.clip(x*(a*x+b)/(x*(c*x+d)+e), 0, 1)
if __name__ == '__main__':
    c = load(sys.argv[1]); mode = sys.argv[3] if len(sys.argv) > 3 else 'night'; V = lambda *v: np.array(v, np.float32)
    if mode in NAMES: x = np.asarray(c[mode]); x = x/max(1e-6, np.percentile(x, 99.5)); im = np.repeat(np.clip(x, 0, 1)[..., None]**(1/2.2), 3, 2)
    else:
        L = lambda k: np.asarray(c[k])[..., None]; hr, hb = L('huer'), L('hueb'); hue = np.concatenate([hr, 1-hr-hb, hb], 2); hue = hue/(hue@V(.25, .60, .15))[..., None]
        ground = (np.asarray(c['kind']) == 1)[..., None]; rooms = L('rooms'); board = np.asarray(c['board']).astype(int); mir = np.asarray(c['mirror']).astype(int)
        rng = np.random.RandomState(3); pal = V((1.0,.55,.10),(.95,.12,.10),(.10,.45,1.0),(.10,.75,.50),(.9,.3,.8)); col = pal[rng.randint(0, 5, 400)]; col[1] = V(1., .62, .12)
        if mode == 'night':
            light = L('mid')*V(1,.66,.18)+L('left')*V(1,.28,.18)+L('right')*V(.25,.55,1)+L('far')*V(.4,.8,.7)+L('street')*V(1,.85,.66)*.6+L('north')*V(.7,.6,.9)*.7
            x = hue*(light*1.0+L('sky')*V(.010,.012,.018))+rooms*V(1,.82,.58)*.16+L('glows')*hue*1.2+L('boards')*col[board]*1.0+L('gloss')*col[mir]+L('gone')*V(.016,.018,.028); x = x*2.6
        else:
            x = hue*(L('sky')*V(.62,.76,1.0)*.55+L('sun')*V(1.,.90,.74)*3.2+(L('mid')+L('left')+L('right')+L('far')+L('street')+L('north'))*.25)+rooms*.05+L('glows')*hue*.5+L('boards')*col[board]*.9+L('gloss')*col[mir]*.9+L('gone')*V(.80,.90,1.0)*1.1; x = x*1.0
        im = curve(x)**(1/2.2)
    im = Image.fromarray((np.clip(im, 0, 1)*255+.5).astype(np.uint8)); w = int(sys.argv[4]) if len(sys.argv) > 4 else im.width
    if w != im.width: im = im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)
    im.save(sys.argv[2])
