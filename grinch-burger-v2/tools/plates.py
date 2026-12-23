# Fondos cinematográficos a partir de estudios navideños HDR (Poly Haven, CC0).
import cv2, numpy as np
from equirect import load, view

OUT = '/home/user/grinch-burger-v2/assets/build'
W, H = 1242, 2208

def disk(r, rim=0.35):
    k = int(np.ceil(r)) * 2 + 1
    y, x = np.mgrid[-(k // 2):k // 2 + 1, -(k // 2):k // 2 + 1]
    d = np.sqrt(x * x + y * y)
    m = np.clip(r + 0.5 - d, 0, 1) * (1 - rim + rim * np.clip((d / r) ** 6, 0, 1) * 1.6)
    return (m / m.sum()).astype(np.float32)

def bokeh(img, r, boost=3.0, thr=2.0):
    lum = img @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    img = img * (1 + boost * np.clip(lum / thr - 1, 0, 6))[..., None]
    k = disk(r)
    out = np.stack([cv2.filter2D(img[..., c], -1, k, borderType=cv2.BORDER_REFLECT) for c in range(3)], -1)
    return cv2.GaussianBlur(out, (0, 0), 1.0)

def hexc(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def ramp(v, stops):
    xs = [s[0] for s in stops]; cols = np.array([hexc(s[1]) for s in stops])
    return np.stack([np.interp(v, xs, cols[:, c]) for c in range(3)], -1)

def grade(img, expo, stops, keep=0.25, sat=1.1):
    x = img * expo
    t = x / (1 + x)                     # tonemapping
    lum = t @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    col = ramp(lum ** (1 / 2.2), stops)
    orig = np.clip(t, 0, 1) ** (1 / 2.2)
    olum = orig @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    orig = olum[..., None] + (orig - olum[..., None]) * sat
    out = col * (1 - keep) + orig * keep * (0.55 + col)
    return np.clip(out, 0, 1)

def vignette(img, strength=0.6, cx=0.5, cy=0.46):
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((x / w - cx) * 1.25) ** 2 + ((y / h - cy) * 1.0) ** 2)
    return img * (1 - strength * np.clip((d - 0.18) / 0.55, 0, 1) ** 1.4)[..., None]

def glow(img, cx, cy, rx, ry, color, amt):
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    g = np.exp(-(((x - cx * w) / (rx * w)) ** 2 + ((y - cy * h) / (ry * h)) ** 2))[..., None]
    return 1 - (1 - img) * (1 - hexc(color) * g * amt)

def topfade(img, amt, h0=0.42):
    h = img.shape[0]
    y = np.linspace(0, 1, h, dtype=np.float32)
    return img * (1 - amt * np.clip((h0 - y) / h0, 0, 1) ** 1.2)[:, None, None]

def save(name, img, q=86):
    noise = np.random.default_rng(3).normal(0, 1 / 255, img.shape)
    cv2.imwrite(f'{OUT}/{name}.jpg', (np.clip(img + noise, 0, 1) * 255).round().astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, q])

if __name__ == '__main__':
    import os, sys
    os.makedirs(OUT, exist_ok=True)
    env01 = load('/tmp/ph/christmas_photo_studio_01_4k.hdr')
    env03 = load('/tmp/ph/christmas_photo_studio_03_4k.hdr')
    k01 = 0.9 / np.percentile(env01, 85); k03 = 0.9 / np.percentile(env03, 85)

    v = bokeh(view(env01 * k01, W, H, 46, -12, 40), 17)
    img = grade(v, 0.55, [(0, '010603'), (0.3, '05200f'), (0.55, '10482a'), (0.74, '3f7f3a'), (0.86, 'd9b04c'), (1.0, 'fff2c4')], keep=0.22)
    img = topfade(vignette(glow(img, 0.5, 0.56, 0.36, 0.2, '7fd052', 0.22), 0.55), 0.55)
    save('bg_reveal', img)

    v = bokeh(view(env01 * k01, W, H, 27, -11, 42), 18)
    img = grade(v, 0.62, [(0, '120103'), (0.3, '3a0309'), (0.55, '7a0a14'), (0.75, 'b8231c'), (0.87, 'ffb04a'), (1.0, 'fff0c8')], keep=0.2)
    img = topfade(vignette(glow(img, 0.5, 0.5, 0.45, 0.26, 'ff5a2a', 0.26), 0.55), 0.6)
    save('bg_festive', img)

    v = bokeh(view(env03 * k03, W, H, 62, -4, 46), 22, boost=2.0)
    img = grade(v, 0.16, [(0, '000302'), (0.35, '02140b'), (0.6, '0a3019'), (0.8, '2f6b2f'), (0.92, 'a9e05e'), (1.0, 'eaffc0')], keep=0.12)
    img = vignette(img, 0.7)
    save('bg_mystery', img)
    print('ok')
