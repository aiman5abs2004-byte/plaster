# crowd.py <folder> <name> [quality] : all the people on one sheet for the player, eight in a row.
# The sheet has four grey tiles, one below the other:
#   by day, lit from the left of the stage, lit from its right, and how far it is to the edge of the figure
# (a half on the edge, more inside), so that edges stay clean at every size and can also be drawn as a line.
# A phone's screen is fully lit from both sides at once: no plaster ever is.
# It also prints what the player has to know: which metres each picture shows, and the box that is not empty.
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
exec(open('view.py').read().split("if __name__")[0])
folder, name = sys.argv[1:3]; quality = int(sys.argv[3]) if len(sys.argv) > 3 else 90
cast = [l.split() for l in open('out/crowd.txt')]; ACROSS, W, H, REACH = 8, 192, 256, 10      # REACH: points of the sheet that the distance covers
rows = -(-len(cast)//ACROSS); sheet = np.zeros((4, rows*H, ACROSS*W), 'f'); table = []
for i, (who, left, low, high) in enumerate(cast):
    c = load(f'out/crowd-{i}.raw'); h, w = c['sky'].shape; k = h//H; left, low, high = float(left), float(low), float(high); wide = high*.75
    there = 1-c['gone']; solid = there > .5; part = np.maximum(there, .05); phone = c['terrace']/part > .5
    day = (c['sky']*1.10+c['sun']*.98)/part/1.2; l = c['arches']/part; r = c['arches2']/part
    calm = lambda x: np.where(x > nd.median_filter(x, 3)*1.8+.02, nd.median_filter(x, 3), x)
    day, l, r = calm(day), nd.gaussian_filter(calm(l), .6), nd.gaussian_filter(calm(r), .6)
    tiles = [np.where(phone, .5, np.sqrt(np.clip(day, 0, 1))), np.where(phone, 1, np.minimum(np.sqrt(np.clip(l/1.6, 0, 1)), .94)), np.where(phone, 1, np.minimum(np.sqrt(np.clip(r/1.6, 0, 1)), .94))]
    near = nd.distance_transform_edt(~(there > .75), return_distances=False, return_indices=True)      # what is beside the figure has the colour of its edge
    tiles = [t[near[0], near[1]] for t in tiles]
    away = np.where(solid, nd.distance_transform_edt(solid)-.5, .5-nd.distance_transform_edt(~solid)); edge = np.abs(away) < 1; away = np.where(edge, there-.5, away)
    away[-1] = away[-2]; tiles.append(np.clip(.5+nd.gaussian_filter(away, .5)/(2*REACH*k), 0, 1))
    y, x = i//ACROSS*H, i%ACROSS*W
    for t, one in enumerate(tiles): sheet[t, y:y+H, x:x+W] = one.reshape(H, k, W, k).mean((1, 3))
    ys, xs = np.nonzero(solid); px = wide/w; pad = 3*k      # the box, with room for a soft edge
    x0, x1 = max(xs.min()-pad, 0), min(xs.max()+1+pad, w); y0 = max(ys.min()-pad, 0)
    table.append([left, low, high, round(left+x0*px, 3), round(left+x1*px, 3), round(low+high-y0*px, 3)])
big = (np.clip(sheet.reshape(-1, ACROSS*W), 0, 1)*255+.5).astype('uint8'); im = Image.fromarray(big)
for suffix, size in (('', im.size), ('-small', (im.width//2, im.height//2))):
    file = os.path.join(folder, name+suffix+'.jpg'); (im if not suffix else im.resize(size, Image.BOX)).save(file, quality=quality, optimize=True); print(file, size, os.path.getsize(file)//1024, 'KB')
print('['+', '.join('['+','.join(f'{v:g}' for v in t)+']' for t in table)+']')
Image.fromarray(big[:rows*H]).save('out/crowd-day.png'); Image.fromarray(big[rows*H*3:]).save('out/crowd-edge.png')
