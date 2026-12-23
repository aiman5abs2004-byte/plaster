# python lines.py <plaster folder>: works out the room as a line drawing from its finished pictures, for the black
# pictures of the player, and adds it to wide-4.jpg and screen-4.jpg as a fifth tile. It can run again at any time.
# Four parts, half as large as the layers: how far it is to the nearest bold line (broken edges, feet of the walls) |
# to the nearest fine line (joints, holes, worn patches, rubble, edges of the crystals) | how much chalk is rubbed on,
# up to .45, about .5 beside a crystal, above it the facets | what is there: floor 0, back wall .2, walls .4 .6 .8.
import sys, numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
plaster = sys.argv[1]
BOLD, FINE = .050, .030           # as far as the distances reach, in window heights
GAIN = [.64, 1., 1.24, 1.36, 1.40]
def rooms(name):
    layers = []
    for i in range(5):
        a = np.asarray(Image.open(f'{plaster}/{name}-{i}.jpg').convert('L')).astype(np.float32)/255
        h = 1350
        layers.append([a[k*h:(k+1)*h] for k in range(4)])
    return layers
def edge(mask):                    # border of a mask, but not where the picture itself ends
    m = mask.astype(np.uint8); e = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((3,3), np.uint8)) > 0
    e[:2] = e[-2:] = False; e[:, :2] = e[:, -2:] = False
    return e
def calm(mask, size):              # the outline a hand would draw: small teeth are gone
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), size, borderType=cv2.BORDER_REPLICATE) > .5
def big(mask, least):
    lab, n = nd.label(mask); size = np.bincount(lab.ravel()); keep = size >= least; keep[0] = False
    return keep[lab]
def whole(mask, least):            # neither specks nor pinholes
    return ~big(~big(mask, least), least)
def far(lines, reach, H):
    return np.clip(nd.distance_transform_edt(~lines)/H/reach, 0, 1) if lines.any() else np.ones(lines.shape)
def prisms(g, gem):                # the long straight edges of the crystals, drawn a little past their ends
    v = cv2.GaussianBlur(np.where(gem, g, g*.4), (0, 0), 1.6); v = (np.clip(v/np.percentile(g[gem], 98), 0, 1)*255).astype(np.uint8)
    c = cv2.Canny(v, 26, 62); near = nd.binary_dilation(gem, iterations=5); c[~near] = 0
    found = cv2.HoughLinesP(c, 1, np.pi/360, 34, minLineLength=44, maxLineGap=14)
    lines = [] if found is None else sorted((l.ravel().astype(float) for l in found), key=lambda l: -np.hypot(l[2]-l[0], l[3]-l[1]))
    kept = []
    for l in lines:
        a, b = l[:2], l[2:]; way = (b-a)/np.hypot(*(b-a)); side = np.array([-way[1], way[0]]); double = False
        for k in kept:             # the same edge found twice
            p, q = k[:2], k[2:]; w = (q-p)/np.hypot(*(q-p)); s = np.array([-w[1], w[0]])
            if abs(way@side*0+way@w) > .985 and abs((a-p)@s) < 9 and abs((b-p)@s) < 9:
                t = sorted([(a-p)@w, (b-p)@w]); L = np.hypot(*(q-p))
                if t[0] < L+10 and t[1] > -10: double = True; break
        if not double: kept.append(np.concatenate([a-way*5, b+way*5]))
    image = np.zeros(gem.shape, np.uint8)
    for l in kept: cv2.line(image, tuple(int(round(v)) for v in l[:2]), tuple(int(round(v)) for v in l[2:]), 1, 1)
    return image > 0, len(kept)
for name in ('wide', 'screen'):
    L = rooms(name); H, W = L[0][0].shape
    cover = [None]+[calm(L[i][3] > .5, 3.4) for i in range(1, 5)]
    bold = np.ones((H, W)); fine = np.ones((H, W)); tone = np.zeros((H, W), np.float32); stone = np.zeros((H, W), np.float32); beside = np.zeros((H, W), bool); what = np.zeros((H, W), np.float32)
    free = np.ones((H, W), bool)   # what no nearer wall hides
    for i in range(1, 5):
        r, g, b, a = L[i]; here = free & cover[i]
        gem = whole(b > .72, 900) & here
        worn = whole((b > .22) & (b < .72) | gem, 2600)
        worn = calm(worn, 4.2) & here
        thin = (b > .10) & here & ~nd.binary_dilation(worn, iterations=7)   # joints and holes
        core = cv2.morphologyEx(thin.astype(np.uint8), cv2.MORPH_OPEN, np.ones((11, 11), np.uint8)) > 0
        thin &= ~nd.binary_dilation(core, iterations=3); thin = big(thin, 260 if i == 1 else 9)
        base = big(core, 4000)     # the strip at the foot of a wall
        rim = edge(cover[i]) & free
        bold = np.minimum(bold, far(rim, BOLD, H))
        fine = np.minimum(fine, far(thin | (edge(worn) & ~nd.binary_dilation(rim, iterations=6)) | (edge(base) & here), FINE, H))
        lamp = r*r*2*GAIN[i]; lit = lamp/(lamp+.55)
        tone = np.where(here, np.where(worn | base, .55+.45*lit, 0.), tone)
        count = 0
        if gem.any():
            straight, count = prisms(g, gem)
            crumbled = edge(calm(gem, 2.4)) & ~nd.binary_dilation(straight, iterations=9)
            fine = np.minimum(fine, far(straight | big(crumbled, 30), FINE, H))
            top = np.percentile(g[gem], 97); stone = np.where(gem, np.clip(cv2.GaussianBlur(g, (0, 0), 1.2)/top, .12, 1), stone)
        # A wall also owns a margin around its edge, so that a loose stroke does not break there.
        mine = free & nd.binary_dilation(cover[i], iterations=22)
        what = np.where(mine & (what < .01), 1-.2*i, what)
        if gem.any(): beside |= nd.binary_dilation(gem, iterations=9) & here
        free &= ~cover[i]
        print(name, 'wall', i, 'rim', int(rim.sum()), 'thin', int(thin.sum()), 'worn', round(float(worn.mean()), 4), 'gem', round(float(gem.mean()), 5), 'edges', count)
    # the floor: joints are thin dark lines, rubble has an outline
    r, g, b, a = L[0]; floor = free & (a > .5)
    hat = cv2.morphologyEx(cv2.GaussianBlur(r, (0, 0), 1.0), cv2.MORPH_BLACKHAT, np.ones((13, 13), np.uint8)); joint = big((hat > .020) & floor & ~nd.binary_dilation(~floor, iterations=6) & (b < .1), 150)
    crumbs = big((b > .22) & floor, 260); wide_ = nd.binary_opening(crumbs, np.ones((7, 7))); crumbs = calm(big(nd.binary_dilation(wide_, iterations=2) & floor, 500), 2.4)
    fine = np.minimum(fine, far(joint | edge(crumbs), FINE, H))
    tone = np.where(floor, np.where(crumbs, .6, 0.), tone)
    print(name, 'floor joints', int(joint.sum()), 'rubble', int(crumbs.sum()))
    tone = cv2.GaussianBlur(tone.astype(np.float32), (0, 0), 1.6)
    blue = np.where(stone > .01, .55+.45*stone, np.where(beside, .5, .45*np.clip(tone, 0, 1)))
    full = np.dstack([np.clip(bold, 0, 1), np.clip(fine, 0, 1), blue, what]).astype(np.float32)
    half = cv2.resize(full, (W//2, H//2), interpolation=cv2.INTER_AREA)
    part = (half*255+.5).astype(np.uint8)
    tile = np.vstack([np.hstack([part[..., 0], part[..., 1]]), np.hstack([part[..., 2], part[..., 3]])])
    # The JPEG tables stay the same, so the four other tiles stay as they were.
    path = f'{plaster}/{name}-4.jpg'; old = Image.open(path); tables = old.quantization; layers = np.asarray(old)[:4*H]
    Image.fromarray(np.vstack([layers, tile])).save(path, qtables=tables, optimize=True)
