import cv2, numpy as np
def load(path):
    return cv2.imread(path, cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32)  # RGB lineal
def view(env, w, h, yaw, pitch, hfov):
    H, W = env.shape[:2]
    f = (w / 2) / np.tan(np.radians(hfov) / 2)
    x = (np.arange(w) - w / 2 + 0.5) / f
    y = (np.arange(h) - h / 2 + 0.5) / f
    xx, yy = np.meshgrid(x, -y)
    d = np.stack([xx, yy, np.ones_like(xx)], -1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    cp, sp = np.cos(np.radians(pitch)), np.sin(np.radians(pitch))
    dy = d[..., 1] * cp + d[..., 2] * sp
    dz = -d[..., 1] * sp + d[..., 2] * cp
    cy, sy = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    dx = d[..., 0] * cy + dz * sy
    dz2 = -d[..., 0] * sy + dz * cy
    lon = np.arctan2(dx, dz2)
    lat = np.arcsin(np.clip(dy, -1, 1))
    mx = ((lon / (2 * np.pi) + 0.5) * W).astype(np.float32)
    my = ((0.5 - lat / np.pi) * H).astype(np.float32)
    return cv2.remap(env, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
