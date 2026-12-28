"""
Computer Vision Engine for Halftone Eyes Studio (Hybrid Python Backend)
========================================================================
Provides studio-grade image processing using OpenCV + NumPy + Pillow:
  1. Adaptive CLAHE lighting balance (preserves detail on harsh shadow/sunlight photos)
  2. Edge-preserving bilateral denoising (smooth skin, razor-sharp eyelashes)
  3. Gaussian unsharp masking (peak halftone & ASCII detail)
  4. Multi-orientation auto-rotation & eye-center detection
  5. Sub-pixel NumPy/OpenCV halftone & ASCII video/GIF export
"""

import io
import math
from typing import Optional
import cv2
import numpy as np
from PIL import Image

WORK_W = 1308
WORK_H = 736
ASCII_RAMP = " .,:;-=+*#%@"


def decode_image_bytes(data: bytes) -> np.ndarray:
    arr = np.frombuffer(data, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError("Invalid image file.")
    return bgr


def auto_orient_upright(bgr: np.ndarray) -> tuple[np.ndarray, int]:
    """
    Tests 0°, 90°, 270°, and 180° using OpenCV's eye cascade to auto-correct
    sideways mobile photos. Falls back gracefully to original orientation.
    """
    eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye.xml")
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")

    rotations = [
        (0, None),
        (90, cv2.ROTATE_90_CLOCKWISE),
        (270, cv2.ROTATE_90_COUNTERCLOCKWISE),
        (180, cv2.ROTATE_180),
    ]
    best_img, best_deg, best_score = bgr, 0, -1

    for deg, code in rotations:
        cand = bgr if code is None else cv2.rotate(bgr, code)
        gray = cv2.cvtColor(cand, cv2.COLOR_BGR2GRAY)
        scale = min(1.0, 640.0 / max(cand.shape[:2]))
        small = cv2.resize(gray, (0, 0), fx=scale, fy=scale) if scale < 1.0 else gray
        faces = face_cascade.detectMultiScale(small, 1.12, 4, minSize=(60, 60))
        eyes = eye_cascade.detectMultiScale(small, 1.12, 5, minSize=(22, 22))
        score = len(faces) * 4 + min(len(eyes), 4)
        if score > best_score:
            best_score = score
            best_img = cand
            best_deg = deg
        if len(faces) >= 1 and len(eyes) >= 2:
            break

    return best_img, best_deg


def enhance_portrait_clahe(
    bgr: np.ndarray,
    gamma: float = 0.80,
    contrast: float = 1.15,
    sharpness: float = 1.35,
    denoise: bool = True,
) -> np.ndarray:
    """
    Full OpenCV Data Science enhancement pipeline:
      1. Cover-resize cleanly to 1308x736
      2. Optional bilateral edge-preserving denoise (keeps lashes crisp)
      3. Adaptive CLAHE blended with natural luminance
      4. Robust 2%-98% percentile stretch + gamma lift + contrast S-curve
      5. Gaussian unsharp mask for peak halftone detailing
    """
    h, w = bgr.shape[:2]
    target_ar = WORK_W / WORK_H
    src_ar = w / max(1, h)
    if src_ar > target_ar:
        nw = int(h * target_ar)
        x0 = (w - nw) // 2
        cropped = bgr[:, x0 : x0 + nw]
    else:
        nh = int(w / target_ar)
        y0 = int((h - nh) * 0.42)
        cropped = bgr[y0 : y0 + nh, :]

    resized = cv2.resize(cropped, (WORK_W, WORK_H), interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)

    if denoise:
        gray = cv2.bilateralFilter(gray, d=5, sigmaColor=24, sigmaSpace=24)

    # Adaptive CLAHE (huge quality upgrade on sunlit/shadowed portraits)
    clahe = cv2.createCLAHE(clipLimit=2.1, tileGridSize=(8, 8))
    balanced = cv2.addWeighted(gray, 0.48, clahe.apply(gray), 0.52, 0).astype(np.float32)

    p2, p98 = np.percentile(balanced, (2, 98))
    norm = np.clip((balanced - p2) / max(1.0, p98 - p2), 0.0, 1.0)
    norm = np.power(norm, max(0.35, min(1.8, gamma)))
    norm = np.clip((norm - 0.5) * max(0.6, min(2.0, contrast)) + 0.5, 0.0, 1.0)
    out = (norm * 255.0).astype(np.float32)

    if sharpness > 0.01:
        blurred = cv2.GaussianBlur(out, (0, 0), sigmaX=1.35)
        out = cv2.addWeighted(out, 1.0 + sharpness * 0.85, blurred, -sharpness * 0.85, 0)

    return np.clip(out, 0, 255).astype(np.uint8)


def _render_halftone_frame(
    gray: np.ndarray,
    out_w: int,
    out_h: int,
    cols: int,
    bg_rgb: tuple[int, int, int],
    fg_rgb: tuple[int, int, int],
    invert: bool = False,
) -> np.ndarray:
    """Fast vectorized OpenCV halftone dot renderer."""
    canvas = np.empty((out_h, out_w, 3), dtype=np.uint8)
    canvas[:] = bg_rgb  # RGB

    s_ar = gray.shape[1] / gray.shape[0]
    t_ar = out_w / out_h
    if s_ar > t_ar:
        dw = out_w
        dh = int(out_w / s_ar)
        dx, dy = 0, (out_h - dh) // 2
    else:
        dh = out_h
        dw = int(out_h * s_ar)
        dx, dy = (out_w - dw) // 2, 0

    rows = max(24, int(round(cols * (dh / max(1, dw)))))
    small = cv2.resize(gray, (cols, rows), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    if invert:
        small = 1.0 - small
    vals = np.power(np.clip((small - 0.03) / 0.94, 0.0, 1.0), 1.04)

    cell_w = dw / cols
    cell_h = dh / rows
    max_rad = min(cell_w, cell_h) * 0.52

    for r in range(rows):
        cy = int(dy + (r + 0.5) * cell_h)
        row_v = vals[r]
        for c in range(cols):
            v = float(row_v[c])
            if v < 0.055:
                continue
            cx = int(dx + (c + 0.5) * cell_w)
            rad = max(1, int(v * max_rad + 0.25))
            if v < 0.26:
                s = 0.42 + 2.1 * v
                col = (
                    int(bg_rgb[0] + (fg_rgb[0] - bg_rgb[0]) * s),
                    int(bg_rgb[1] + (fg_rgb[1] - bg_rgb[1]) * s),
                    int(bg_rgb[2] + (fg_rgb[2] - bg_rgb[2]) * s),
                )
            else:
                col = fg_rgb
            cv2.circle(canvas, (cx, cy), rad, col, -1, lineType=cv2.LINE_AA)

    return canvas


def _compose_eye_frame(
    base_gray: np.ndarray,
    eyes: list[dict],
    gaze_x: float,
    gaze_y: float,
    blink: float,
    t: float,
) -> np.ndarray:
    """Sub-pixel eye compositing with feathered sclera + descending eyelid + 2.5D head sway."""
    h, w = base_gray.shape[:2]
    frame = base_gray.astype(np.float32).copy()

    for e in eyes:
        cx = int(e.get("cx", w * 0.35))
        cy = int(e.get("cy", h * 0.5))
        ir = float(e.get("r", 64))
        hw = int(e.get("halfW", 140))
        hh = int(e.get("halfH", 55))
        ox = float(e.get("offsetX", 0.0))
        sx = float(e.get("shiftX", 45.0))
        sy = float(e.get("shiftY", 12.0))

        x0, x1 = max(0, cx - hw), min(w, cx + hw)
        y0, y1 = max(0, cy - hh), min(h, cy + hh)
        if x1 <= x0 + 4 or y1 <= y0 + 4:
            continue

        roi_w, roi_h = x1 - x0, y1 - y0
        gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
        un = (gx - cx) / max(1.0, hw)
        vn = (gy - cy) / max(1.0, hh)
        ap = np.clip((1.0 - (un ** 2 + vn ** 2)) * 4.2, 0.0, 1.0)

        iris_alpha = np.clip((ir - np.hypot(gx - cx, gy - cy)) / 7.0 + 0.5, 0.0, 1.0)
        dx = ox + gaze_x * sx
        dy = gaze_y * sy
        M = np.float32([[1, 0, dx], [0, 1, dy]])

        src_roi = base_gray[y0:y1, x0:x1].astype(np.float32)
        shifted_iris = cv2.warpAffine(src_roi, M, (roi_w, roi_h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        shifted_alpha = cv2.warpAffine(iris_alpha, M, (roi_w, roi_h), flags=cv2.INTER_LINEAR, borderValue=0.0)

        sclera = float(e.get("sclera", 220)) - 42.0 * (np.abs(un) ** 2.4)
        eye_open = sclera * (1.0 - shifted_alpha) + shifted_iris * shifted_alpha

        if blink > 0.01:
            lid_y = y0 + roi_h * blink
            above = np.clip((lid_y - gy) / 4.5 + 0.5, 0.0, 1.0)
            lid_lum = float(e.get("lidLum", 200))
            lash = np.exp(-(((gy - lid_y) / 9.5) ** 2))
            shadow = 1.0 - 0.45 * np.exp(-(((gy - lid_y) / 14.0) ** 2)) * (gy >= lid_y - 3)
            eye_open = (eye_open * shadow) * (1.0 - above) + (lid_lum * (1.0 - 0.9 * lash)) * above

        frame[y0:y1, x0:x1] = frame[y0:y1, x0:x1] * (1.0 - ap) + eye_open * ap

    # Subtle 2.5D head tilt & pan
    angle = -gaze_x * 1.8 + 0.35 * math.sin(t * 0.7)
    M_head = cv2.getRotationMatrix2D((w * 0.5, h * 0.5), angle, 1.06)
    M_head[0, 2] += -gaze_x * 20.0
    M_head[1, 2] += -gaze_y * 8.0 + 2.5 * math.sin(t * 0.85)
    warped = cv2.warpAffine(frame, M_head, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(warped, 0, 255).astype(np.uint8)


def render_studio_mp4(
    base_gray: np.ndarray,
    eyes: list[dict],
    out_path: str,
    aspect: str = "16:9",
    cols: int = 160,
    duration: float = 6.0,
    fps: int = 24,
    bg_rgb: tuple[int, int, int] = (4, 4, 6),
    fg_rgb: tuple[int, int, int] = (242, 239, 232),
    invert: bool = False,
) -> str:
    """Renders a crisp studio halftone MP4 via OpenCV VideoWriter."""
    out_w, out_h = (576, 1024) if aspect == "9:16" else (1024, 576)
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(out_path, fourcc, fps, (out_w, out_h))
    total = max(24, int(duration * fps))

    for i in range(total):
        t = i / fps
        gaze_x = math.sin(t * 0.85) * 0.74
        gaze_y = math.cos(t * 0.55) * 0.14
        # Smooth blink around 45% of clip
        bt = abs(t - duration * 0.45)
        blink = max(0.0, 1.0 - bt / 0.18) if bt < 0.18 else 0.0
        comp = _compose_eye_frame(base_gray, eyes, gaze_x, gaze_y, blink, t)
        rgb = _render_halftone_frame(comp, out_w, out_h, cols, bg_rgb, fg_rgb, invert)
        writer.write(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))

    writer.release()
    return out_path
