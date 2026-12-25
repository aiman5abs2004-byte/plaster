# skyline.py <folder>/<prefix> [width of the frame, height of the eye] : how high the stage reaches into the sky, every
# 3 m from the left end of the picture to the right one. For `skyline` in mainstage.js: the fireworks look for free sky.
import sys, numpy as np; from PIL import Image
WIDE, EYE = (float(sys.argv[2]), float(sys.argv[3])) if len(sys.argv) > 3 else (146.963, 9.)
a = np.asarray(Image.open(sys.argv[1]+'-3.jpg').convert('L')).astype(float); h, w = a.shape[0]//4, a.shape[1]; open_ = a[:h] > 194; HIGH = WIDE*h/w; TOP = EYE+.593*HIGH
first = np.where((~open_).any(0), (~open_).argmax(0), h); high = TOP-(first+.5)/h*HIGH; n = round(WIDE/3)
print([round(float(np.median(high[int(i*w/n):int((i+1)*w/n)])), 1) for i in range(n)])
