# Глаз для дримкора и темноты: фото CC0 → почти чёрно-белый кадр с ровным светом.  python3 -I tools/build_eye.py фото.jpg web/assets/tex/eye.webp
import sys
import numpy as np
from PIL import Image, ImageFilter
W, H = 1280, 970
UP = [(0, .53), (.10, .53), (.17, .51), (.21, .47), (.25, .41), (.30, .36), (.35, .32), (.40, .30), (.45, .285), (.50, .28), (.55, .28), (.60, .29), (.65, .32), (.70, .35), (.75, .39), (.80, .48), (.85, .55), (.88, .63), (1, .64)]
LO = [(0, .53), (.10, .53), (.17, .51), (.21, .50), (.25, .58), (.30, .64), (.35, .68), (.40, .70), (.45, .71), (.50, .713), (.55, .71), (.60, .695), (.65, .675), (.70, .655), (.75, .66), (.80, .66), (.85, .66), (.88, .65), (1, .64)]
if __name__ == '__main__':
    im = Image.open(sys.argv[1]).convert('RGB').resize((W, H), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255; L = a @ np.array([.3, .5, .2], np.float32)
    blur = lambda m, r: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    y, x = np.mgrid[0:H, 0:W]; u = x / W; v = y / H
    up = np.interp(u[0], *zip(*UP))[None]; lo = np.interp(u[0], *zip(*LO))[None]
    inside = np.clip(np.minimum(v - up, lo - v) / .012 + .5, 0, 1) * (lo > up + .01)
    r = np.hypot((u - .49), (v - .46) * H / W) / .157; iris = np.clip((1.04 - r) / .06, 0, 1) * inside; white = inside * (1 - iris)
    # белок: выравниваем свет слева направо, к векам темнее
    ref = blur(L * white, 26) / np.maximum(blur(white, 26), .02); sc = np.clip(L / np.maximum(ref, .08), 0, 1.5) ** 1.6 * .80
    d = np.clip(np.minimum(v - up, (lo - v) * 1.5) / .15, 0, 1); sc *= .34 + .66 * d ** .7
    sc *= 1 - .55 * np.clip((u - .74) / .12, 0, 1) - .3 * np.clip((.27 - u) / .06, 0, 1)
    # радужка бледная, ободок чёрный, зрачок дыра
    ir = np.clip((L - .10) * 1.75, 0, 1) ** 1.15; ir *= 1 - .85 * np.clip((r - .80) / .2, 0, 1); ir[(r < .25)] = 0; ir *= .45 + .55 * np.clip((v - .27) / .14, 0, 1)
    # кожа: ровный свет, жёсткий контраст, ресницы в черноту
    sk = L / np.maximum(blur(L, 60), .06); sk = np.clip((sk - .42) * 1.05, 0, 1.4) ** 1.7 * .40; near = np.exp(-np.maximum(np.maximum(up - v, v - lo), 0) / .16); sk *= .30 + .9 * near
    out = sk * (1 - inside) + sc * white + ir * iris; out = np.clip(out, 0, 1)
    Image.fromarray((out * 255).astype(np.uint8)).convert('RGB').save(sys.argv[2], quality=90, method=6)
