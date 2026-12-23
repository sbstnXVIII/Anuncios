# Escalado x2 (Real-ESRGAN) por mosaicos para los primeros planos.
import sys, time, numpy as np, onnxruntime as ort, cv2
from PIL import Image
GEN = '/home/user/grinch-burger-v2/assets/gen'
CUT = '/tmp/gb2/cut'
so = ort.SessionOptions(); so.intra_op_num_threads = 2; so.enable_cpu_mem_arena = False
sess = ort.InferenceSession('/home/user/.cache/models/esr_x2.onnx', so, providers=['CPUExecutionProvider'])
TILE, PAD = 192, 16
def run(rgb):
    h, w, _ = rgb.shape
    out = np.zeros((h * 2, w * 2, 3), np.float32)
    for y in range(0, h, TILE - PAD * 2):
        for x in range(0, w, TILE - PAD * 2):
            y0, x0 = min(y, h - TILE), min(x, w - TILE)
            t = rgb[y0:y0 + TILE, x0:x0 + TILE].astype(np.float32) / 255
            r = sess.run(None, {'input': t.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
            ay = 0 if y0 == 0 else PAD; ax = 0 if x0 == 0 else PAD
            by = TILE if y0 + TILE >= h else TILE - PAD; bx = TILE if x0 + TILE >= w else TILE - PAD
            out[(y0 + ay) * 2:(y0 + by) * 2, (x0 + ax) * 2:(x0 + bx) * 2] = r[ay * 2:by * 2, ax * 2:bx * 2]
    return (out.clip(0, 1) * 255).round().astype(np.uint8)
for name in sys.argv[1:]:
    t0 = time.time()
    src = np.array(Image.open(f'{GEN}/{name}.png').convert('RGB'))
    big = run(src)
    cut = np.array(Image.open(f'{CUT}/{name}.png').convert('RGBA'))
    a = cv2.resize(cut[..., 3], (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    a = np.clip((a - 0.5) * 1.35 + 0.5, 0, 1)
    # color de borde descontaminado a la nueva escala
    dec = cv2.resize(cut[..., :3], (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC)
    mix = np.clip((0.98 - a) / 0.5, 0, 1)[..., None]
    rgb = (big * (1 - mix) + dec * mix).clip(0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, (a * 255).round().astype(np.uint8)]), 'RGBA').save(f'{CUT}/{name}_2x.png')
    print(name, big.shape, round(time.time() - t0, 1), 's', flush=True)
