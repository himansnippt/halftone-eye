# Halftone Eyes Studio

A hybrid **Computer Vision + Real-Time WebGL/Canvas** studio that transforms any still portrait or live webcam feed into animated halftone dots, ASCII art, custom text (Name-Fill), or Floyd–Steinberg dithered moving & blinking eyes.

![Halftone Eyes Studio Preview](./assets/preview.jpg)

## Highlights

- **Hybrid Architecture**:
  - **Frontend (HTML / CSS / JS)**: Instant real-time rendering in the browser with MediaPipe Face Landmarker, 4-orientation auto-rotation (`0°`, `90°`, `270°`, `180°`), live webcam mirror mode, stardust particle intro, and zero server latency.
  - **Python CV Backend (FastAPI + OpenCV + NumPy)**: Optional server-side enhancement pipeline featuring **adaptive CLAHE**, **edge-preserving bilateral denoising**, **Gaussian unsharp masking**, and **studio MP4 rendering**.
- **Visual Modes & Presets**:
  - **Halftone** (Circle, Square, Diamond, Heart, Star dots)
  - **ASCII**, **Name-Fill** (repeating custom word/quote), **Floyd–Steinberg Dither**
  - One-click presets: `Cinema Noir`, `Newspaper` (cream paper + dark ink), `Cyberpunk`, `Matrix`, `Soft Rose`
  - **Dual-Color Gradients**, **CRT Scanlines**, **Floating Caption / Watermark**, **Before/After Split Slider**
- **Mobile-First & Multi-Format**:
  - Switch between **`16:9 Wide`** and **`9:16 Reel`** (full eye width kept cleanly framed)
  - Responsive tabbed interface (`Source` · `Style` · `Motion` · `Export`)
- **Exports**:
  - **MP4 / WebM** video recording (`4s` · `6s` · `8s` · `12s`)
  - **Animated GIF** (built-in pure-JS GIF89a encoder, zero external dependencies)
  - **PNG snapshot** & **Shareable Preset Link** (URL hash state)
  - **Standalone HTML** code export & **Python (`.py`)** script export

## Project Structure

```text
halftone_eyes_website/
├── index.html          # Responsive studio interface
├── style.css           # Darkroom theme & mobile-first layout
├── app.js              # Canvas engine, eye tracking, presets & exports
├── sample_eyes.jpg     # Built-in calibrated sample portrait
├── vercel.json         # Static deployment config for Vercel
├── assets/
│   └── preview.jpg     # Studio preview screenshot
└── backend/
    ├── requirements.txt # Python backend dependencies
    ├── server.py       # FastAPI hybrid server + static file host
    └── cv_engine.py    # OpenCV + NumPy CLAHE, denoise & MP4 renderer
```

## Run Locally

### Option A — Full Hybrid Mode (Frontend + Python CV Backend)

```bash
pip install -r backend/requirements.txt
python backend/server.py
```

Open **http://localhost:8765/** — the sidebar will display **`Python CV Online · OpenCV ...`**, unlocking **Enhance with Python (CLAHE)** and **Render Studio MP4 (Python CV)**.

### Option B — Browser-Only Mode

Simply deploy or serve the root folder as static files — if `/api/health` is not present, the app gracefully runs 100% client-side in **Browser Mode**.

## API Endpoints (Python Backend)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns backend status and OpenCV / NumPy versions |
| `POST` | `/api/enhance` | Auto-orients image and applies CLAHE + bilateral denoise + unsharp mask |
| `POST` | `/api/render-mp4` | Renders a halftone eyes MP4 using OpenCV + NumPy |

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep the defaults (**Framework Preset: Other**, no build command, root directory `./`).
4. Click **Deploy** — `vercel.json` handles headers and clean routing automatically.

*(To enable the optional Python CV backend in production, deploy `backend/server.py` on Render, Railway, or Hugging Face Spaces using `requirements.txt`.)*

## Keyboard Shortcuts

- `SPACE` — Cycle render mode (`Halftone` → `ASCII` → `Name-Fill` → `Dither`)
- `R` — Replay stardust particle intro
- `B` — Trigger a blink
- `M` — Toggle mouse/touch gaze tracking

## Privacy

In Browser Mode, uploaded photos and webcam frames are processed **100% locally** on the user's device and never leave the browser.
