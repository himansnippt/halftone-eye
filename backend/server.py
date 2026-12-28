"""
FastAPI Hybrid Backend for Halftone Eyes Studio
===============================================
Serves the standalone frontend AND exposes Python OpenCV + NumPy endpoints:
  - GET  /api/health       -> Checks Python CV engine status & library versions
  - POST /api/enhance      -> Auto-rotates + CLAHE + bilateral denoise + unsharp mask
  - POST /api/render-mp4   -> Renders crisp OpenCV MP4 video and returns download stream

Run locally:
  python backend/server.py
"""

import base64
import json
import os
import sys
import tempfile
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
SITE_DIR = os.path.dirname(BACKEND_DIR)

# Lazy/safe CV import so the web app never crashes with 500 if a serverless host lacks native libs
CV_IMPORT_ERROR = None
try:
    import cv2
    import numpy as np
    from cv_engine import (
        auto_orient_upright,
        decode_image_bytes,
        enhance_portrait_clahe,
        render_studio_mp4,
    )
    CV_READY = True
except Exception as exc:
    cv2 = None
    np = None
    CV_READY = False
    CV_IMPORT_ERROR = str(exc)

app = FastAPI(title="Halftone Eyes Studio — Hybrid Python CV API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    if not CV_READY:
        return JSONResponse(
            {"status": "unavailable", "engine": "Browser Mode", "detail": CV_IMPORT_ERROR},
            status_code=503,
        )
    return {
        "status": "ok",
        "engine": "Python OpenCV + NumPy",
        "opencv": cv2.__version__,
        "numpy": np.__version__,
    }


@app.post("/api/enhance")
async def enhance_image(
    file: UploadFile = File(...),
    gamma: float = Form(0.80),
    contrast: float = Form(1.15),
    sharpness: float = Form(1.35),
    auto_rotate: bool = Form(True),
):
    if not CV_READY:
        return JSONResponse({"error": f"Python CV engine unavailable: {CV_IMPORT_ERROR}"}, status_code=503)
    try:
        raw = await file.read()
        bgr = decode_image_bytes(raw)
        rotated_deg = 0
        if auto_rotate:
            bgr, rotated_deg = auto_orient_upright(bgr)

        enhanced_gray = enhance_portrait_clahe(
            bgr, gamma=gamma, contrast=contrast, sharpness=sharpness, denoise=True
        )
        ok, buf = cv2.imencode(".jpg", enhanced_gray, [int(cv2.IMWRITE_JPEG_QUALITY), 94])
        if not ok:
            return JSONResponse({"error": "Failed to encode enhanced image."}, status_code=500)

        b64 = base64.b64encode(buf.tobytes()).decode("ascii")
        return {
            "image_data_url": f"data:image/jpeg;base64,{b64}",
            "rotated_deg": rotated_deg,
            "width": int(enhanced_gray.shape[1]),
            "height": int(enhanced_gray.shape[0]),
            "pipeline": "CLAHE + Bilateral Denoise + Unsharp Mask",
        }
    except Exception as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)


@app.post("/api/render-mp4")
async def render_mp4(
    file: UploadFile = File(...),
    eyes_json: str = Form("[]"),
    aspect: str = Form("16:9"),
    cols: int = Form(156),
    duration: float = Form(6.0),
    gamma: float = Form(0.80),
    contrast: float = Form(1.15),
    sharpness: float = Form(1.35),
    bg_hex: str = Form("#040406"),
    fg_hex: str = Form("#f2efe8"),
    invert: bool = Form(False),
):
    if not CV_READY:
        return JSONResponse({"error": f"Python CV engine unavailable: {CV_IMPORT_ERROR}"}, status_code=503)
    def hex_to_rgb(h: str) -> tuple[int, int, int]:
        h = h.lstrip("#")
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)) if len(h) == 6 else (242, 239, 232)

    try:
        raw = await file.read()
        bgr = decode_image_bytes(raw)
        enhanced = enhance_portrait_clahe(bgr, gamma=gamma, contrast=contrast, sharpness=sharpness, denoise=True)
        eyes = json.loads(eyes_json) if eyes_json else []
        if not eyes:
            eyes = [
                {"cx": 416, "cy": 450, "r": 76, "halfW": 185, "halfH": 78, "offsetX": 48, "shiftX": 70, "shiftY": 18},
                {"cx": 1098, "cy": 432, "r": 68, "halfW": 168, "halfH": 68, "offsetX": 34, "shiftX": 56, "shiftY": 14},
            ]

        tmp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
        tmp_path = tmp.name
        tmp.close()

        render_studio_mp4(
            enhanced,
            eyes=eyes,
            out_path=tmp_path,
            aspect=aspect,
            cols=max(64, min(220, cols)),
            duration=max(3.0, min(12.0, duration)),
            fps=24,
            bg_rgb=hex_to_rgb(bg_hex),
            fg_rgb=hex_to_rgb(fg_hex),
            invert=invert,
        )
        return FileResponse(
            tmp_path,
            media_type="video/mp4",
            filename=f"halftone-eyes-studio-{aspect.replace(':', 'x')}.mp4",
            background=BackgroundTask(lambda p=tmp_path: os.path.exists(p) and os.remove(p)),
        )
    except Exception as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)


# Serve explicit root index.html + static assets cleanly
@app.get("/")
def serve_root():
    index_path = os.path.join(SITE_DIR, "index.html")
    if os.path.isfile(index_path):
        return FileResponse(index_path, media_type="text/html")
    return JSONResponse({"status": "ok", "message": "Halftone Eyes Studio API"})


if os.path.isdir(SITE_DIR):
    app.mount("/", StaticFiles(directory=SITE_DIR, html=True), name="static")

if __name__ == "__main__":
    import uvicorn

    print("\n  Halftone Eyes Studio (Hybrid Python + Browser)")
    print("  Open: http://localhost:8765/\n")
    uvicorn.run(app, host="127.0.0.1", port=8765)
