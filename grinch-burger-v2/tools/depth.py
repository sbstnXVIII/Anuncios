# Mapa de profundidad (Depth Anything V2) para dar relieve 3D y luz dinámica a cada foto.
import sys, numpy as np, onnxruntime as ort, cv2
from PIL import Image
CUT = '/tmp/gb2/cut'
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sess = ort.InferenceSession('/home/user/.cache/models/depth.onnx', so, providers=['CPUExecutionProvider'])
for name in sys.argv[1:]:
    im = Image.open(f'{CUT}/{name}.png').convert('RGBA')
    a = np.array(im)[..., 3].astype(np.float32) / 255
    bg = Image.new('RGB', im.size, (40, 40, 40)); bg.paste(im, (0, 0), im)
    h, w = a.shape
    s = 686 / max(h, w)
    tw, th = [max(14, int(round(v * s / 14)) * 14) for v in (w, h)]
    x = np.array(bg.resize((tw, th), Image.BICUBIC)).astype(np.float32) / 255
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
    d = sess.run(None, {'pixel_values': x})[0][0]
    d = cv2.resize(d, (w, h), interpolation=cv2.INTER_CUBIC)
    inside = a > 0.6
    lo, hi = np.percentile(d[inside], 1), np.percentile(d[inside], 99.3)
    d = np.clip((d - lo) / max(1e-6, hi - lo), 0, 1)
    # extiende la profundidad fuera del recorte para que el relieve no tenga saltos en el borde
    fill = d * inside; wgt = inside.astype(np.float32)
    for sg in (4, 12, 32):
        num = cv2.GaussianBlur(fill, (0, 0), sg); den = cv2.GaussianBlur(wgt, (0, 0), sg)
        hole = (wgt < 0.5) & (den > 0.01)
        fill[hole] = num[hole] / den[hole]; wgt[hole] = 1
    fill[wgt < 0.5] = 0
    out = cv2.resize(fill, (round(w * 512 / max(w, h)), round(h * 512 / max(w, h))), interpolation=cv2.INTER_AREA)
    Image.fromarray((out * 255).astype(np.uint8), 'L').save(f'{CUT}/{name}_depth.png')
    print(name, 'depth', out.shape, flush=True)
