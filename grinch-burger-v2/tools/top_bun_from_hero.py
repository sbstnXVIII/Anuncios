# Tapa superior vista de frente, extraída de la hamburguesa protagonista.
import numpy as np, cv2
from PIL import Image
CUT = '/tmp/gb2/cut'
hero = np.array(Image.open(f'{CUT}/hero.png').convert('RGBA')).astype(np.float32)
H, W = hero.shape[:2]
edge = [(0, 372), (150, 372), (175, 360), (200, 350), (250, 338), (300, 332), (350, 326), (450, 320),
        (550, 319), (650, 324), (725, 334), (775, 345), (830, 362), (876, 378), (W, 378)]
k = 4
mask = np.zeros((H * k, W * k), np.uint8)
poly = [(0, 0)] + [(x * k, y * k) for x, y in edge] + [(W * k, 0)]
cv2.fillPoly(mask, [np.array(poly, np.int32)], 255, lineType=cv2.LINE_AA)
mask = cv2.resize(mask, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
# sombra interior en el canto inferior (grosor del pan)
dist = cv2.distanceTransform((mask > 0.5).astype(np.uint8), cv2.DIST_L2, 3)
yy = np.arange(H)[:, None]
under = np.clip(1 - dist / 10, 0, 1) * (yy > 300)
out = hero.copy()
out[..., :3] *= (1 - 0.35 * under)[..., None]
out[..., 3] *= mask
ys, xs = np.where(out[..., 3] > 8)
x0, x1, y0, y1 = xs.min() - 4, xs.max() + 5, ys.min() - 4, ys.max() + 5
crop = out[y0:y1, x0:x1].clip(0, 255).astype(np.uint8)
Image.fromarray(crop, 'RGBA').save(f'{CUT}/hero_top.png')
print('hero_top', crop.shape, 'offset', (x0, y0))
