# Recorte de productos generados (fondo liso) con ISNet + descontaminación de bordes.
import sys, numpy as np, onnxruntime as ort, resource
from PIL import Image
import cv2

GEN = '/home/user/grinch-burger-v2/assets/gen'
CUT = '/tmp/gb2/cut'

so = ort.SessionOptions()
so.intra_op_num_threads = 2
so.enable_cpu_mem_arena = False
so.enable_mem_pattern = False
sess = ort.InferenceSession('/home/user/.cache/models/isnet.onnx', so, providers=['CPUExecutionProvider'])

def predict(rgb):
    x = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = (x - 0.5).transpose(2, 0, 1)[None].astype(np.float32)
    y = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]
    y = (y - y.min()) / max(1e-6, y.max() - y.min())
    return cv2.resize(y, (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_CUBIC).clip(0, 1)

def decontaminate(rgb, a):
    """Sustituye el color de los bordes semitransparentes por el del interior (sin halo gris)."""
    f = rgb.astype(np.float32)
    w = (a > 0.92).astype(np.float32)
    acc = np.zeros_like(f); wacc = np.zeros(a.shape, np.float32)
    for s in (2, 5, 11):
        num = cv2.GaussianBlur(f * w[..., None], (0, 0), s)
        den = cv2.GaussianBlur(w, (0, 0), s)
        fill = num / np.maximum(den, 1e-4)[..., None]
        use = np.clip((den - 0.02) * 20, 0, 1) * (1 - np.clip(wacc, 0, 1))
        acc += fill * use[..., None]; wacc += use
    fill = acc / np.maximum(wacc, 1e-4)[..., None]
    mix = np.clip((0.97 - a) / 0.6, 0, 1) * np.clip(wacc * 4, 0, 1)
    return (f * (1 - mix[..., None]) + fill * mix[..., None]).clip(0, 255).astype(np.uint8)

for name in sys.argv[1:]:
    rgb = np.array(Image.open(f'{GEN}/{name}.png').convert('RGB'))
    a = predict(rgb)
    a = np.clip((a - 0.04) / 0.92, 0, 1)
    out = np.dstack([decontaminate(rgb, a), (a * 255).round().astype(np.uint8)])
    Image.fromarray(out, 'RGBA').save(f'{CUT}/{name}.png')
    print(name, 'ok', 'peakMB', resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024, flush=True)
