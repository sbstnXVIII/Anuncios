# Contornos de las letras del logo (letra, nieve y contorno de fondo) para extruir en 3D.
import json, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
SIZE = 900

def contours(mask, scale, ox, oy, eps=1.1):
    cs, hier = cv2.findContours(mask.astype(np.uint8) * 255, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    if hier is None: return out
    hier = hier[0]
    conv = lambda c: [[round((p[0][0] - ox) * scale, 4), round((oy - p[0][1]) * scale, 4)] for p in cv2.approxPolyDP(c, eps, True)]
    for i, c in enumerate(cs):
        if hier[i][3] != -1 or cv2.contourArea(c) < 80: continue
        holes = []
        j = hier[i][2]
        while j != -1:
            if cv2.contourArea(cs[j]) > 80: holes.append(conv(cs[j]))
            j = hier[j][0]
        out.append({'outer': conv(c), 'holes': holes})
    return out

def noise1d(n, period, seed):
    r = np.random.default_rng(seed).random(n // period + 3)
    x = np.arange(n) / period
    i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
    return r[i] * (1 - f) + r[i + 1] * f

def word(text, font_path, tracking=0.0, snow=True, back=0.055, seed=3):
    font = ImageFont.truetype(font_path, SIZE)
    cap = font.getbbox('H')
    cap_h = cap[3] - cap[1]
    pad = 140
    advances = [font.getlength(text[:i]) + tracking * SIZE * i for i in range(len(text))]
    total = font.getlength(text) + tracking * SIZE * (len(text) - 1)
    W, H = int(total) + pad * 2, int(cap_h * 1.5) + pad * 2
    baseline = pad + int(cap_h * 1.25)
    ox, oy = pad + total / 2, baseline
    letters = []
    for li, ch in enumerate(text):
        im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(im).text((pad + advances[li], baseline), ch, font=font, fill=255, anchor='ls')
        m = np.array(im) > 127
        ys, xs = np.where(m)
        top = ys.min()
        item = {'ch': ch, 'shape': contours(m, 1 / cap_h, ox, oy), 'cx': round(((xs.min() + xs.max()) / 2 - ox) / cap_h, 4)}
        if snow:
            first = np.where(m.any(0), m.argmax(0), H)
            nz = noise1d(W, 90, seed + li) * 0.65 + noise1d(W, 34, seed * 7 + li) * 0.35
            depth = (0.07 + 0.11 * nz) * cap_h
            yy = np.arange(H)[:, None]
            upper = (first < top + 0.2 * cap_h)
            sm = m & (yy < first[None, :] + depth[None, :]) & upper[None, :]
            # goterones de nieve
            rng = np.random.default_rng(seed + 11 * li)
            cols = np.where(upper & m.any(0))[0]
            for c in rng.choice(cols, size=min(3, len(cols)), replace=False):
                r = rng.uniform(0.022, 0.036) * cap_h
                cy = first[c] + depth[c] + r * rng.uniform(0.3, 1.2)
                yyy, xxx = np.mgrid[0:H, 0:W]
                drop = ((xxx - c) ** 2 + (yyy - cy) ** 2 < r * r) | ((np.abs(xxx - c) < r * 0.8) & (yyy < cy) & (yyy > first[c] + depth[c] * 0.5))
                sm |= drop & cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
            lift = np.roll(sm, -int(0.035 * cap_h), axis=0)
            sm = cv2.GaussianBlur((sm | lift).astype(np.float32), (0, 0), cap_h * 0.012) > 0.45
            item['snow'] = contours(sm, 1 / cap_h, ox, oy)
        if back:
            k = int(back * cap_h)
            bm = cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)))
            bm = cv2.GaussianBlur(bm.astype(np.float32), (0, 0), 3) > 0.5
            item['back'] = contours(bm, 1 / cap_h, ox, oy)
        letters.append(item)
    return {'letters': letters, 'width': total / cap_h}

data = {
    'grinch': word('GRINCH', '/tmp/gb2/studio/luckiest.ttf', tracking=0.015),
    'burger': word('BURGER', '/tmp/gb2/studio/luckiest.ttf', tracking=0.09, snow=False, back=0),
}
json.dump(data, open('/tmp/gb2/studio/glyphs.json', 'w'))
for k, v in data.items():
    print(k, round(v['width'], 2), [(l['ch'], len(l['shape']), len(l.get('snow', []))) for l in v['letters']])
