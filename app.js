// Halftone Eyes Studio v2 — Full-Featured Client-Side Engine
// Supports: Photo upload + auto 4-way rotation + MediaPipe 9-pt eyelids,
// Live Webcam, 16:9 / 9:16 Reel mode, Halftone (5 shapes), ASCII,
// Name-Fill Custom Text, Floyd-Steinberg Dither, CRT Scanlines,
// Before/After Split Slider, Shareable Preset URL, HTML + Python Export.

const THEMES = {
  warm:   { bg: [4, 4, 6],     fg: [242, 239, 232], invert: false },
  pure:   { bg: [2, 2, 4],     fg: [255, 255, 255], invert: false },
  amber:  { bg: [10, 7, 3],    fg: [255, 190, 95],  invert: false },
  matrix: { bg: [4, 10, 5],    fg: [120, 255, 145], invert: false },
  rose:   { bg: [9, 5, 7],     fg: [255, 184, 198], invert: false },
  cyan:   { bg: [3, 9, 13],    fg: [110, 231, 255], invert: false },
  paper:  { bg: [243, 237, 224], fg: [24, 22, 20],  invert: true  },
};

const GRADIENTS = {
  cyber:  [[92, 225, 255], [199, 125, 255]],
  sunset: [[255, 158, 94], [255, 94, 158]],
  gold:   [[255, 224, 138], [255, 140, 66]],
  aurora: [[120, 255, 145], [92, 225, 255]],
};

const PRESETS = {
  noir:   { mode: "halftone", shape: "circle",  theme: "warm",   gradient: false, gradName: "cyber",  scanlines: false, cols: 192, sharpness: 1.35, gamma: 0.80, contrast: 1.15 },
  paper:  { mode: "halftone", shape: "circle",  theme: "paper",  gradient: false, gradName: "gold",   scanlines: false, cols: 184, sharpness: 1.45, gamma: 0.88, contrast: 1.20 },
  cyber:  { mode: "halftone", shape: "diamond", theme: "cyan",   gradient: true,  gradName: "cyber",  scanlines: true,  cols: 176, sharpness: 1.40, gamma: 0.78, contrast: 1.20 },
  matrix: { mode: "ascii",    shape: "circle",  theme: "matrix", gradient: false, gradName: "aurora", scanlines: true,  cols: 152, sharpness: 1.30, gamma: 0.75, contrast: 1.25 },
  rose:   { mode: "halftone", shape: "heart",   theme: "rose",   gradient: true,  gradName: "sunset", scanlines: false, cols: 168, sharpness: 1.30, gamma: 0.80, contrast: 1.12 },
};

const MODES = ["halftone", "ascii", "namefill", "dither"];
const ASCII_RAMP = " .,:;-=+*#%@";
const WORK_W = 1308;
const WORK_H = 736;

// Exact pixel-calibrated landmarks for standalone ./sample_eyes.jpg (1308x736)
const SAMPLE_EYES = [
  {
    cx: 416, cy: 450, r: 76, halfW: 185, halfH: 78, tilt: 0.0,
    upperPts: [{x:295,y:450},{x:335,y:405},{x:400,y:382},{x:475,y:378},{x:545,y:398},{x:605,y:438},{x:665,y:502}],
    lowerPts: [{x:295,y:450},{x:335,y:495},{x:395,y:522},{x:465,y:535},{x:545,y:532},{x:610,y:520},{x:665,y:502}],
    sclera: 224, lidLum: 215, lidLumLeft: 218, lidLumRight: 210,
    offsetX: 48, shiftX: 70, shiftY: 18,
  },
  {
    cx: 1098, cy: 432, r: 68, halfW: 168, halfH: 68, tilt: 0.0,
    upperPts: [{x:972,y:488},{x:1012,y:425},{x:1070,y:382},{x:1145,y:366},{x:1225,y:370},{x:1308,y:392}],
    lowerPts: [{x:972,y:488},{x:1035,y:498},{x:1105,y:502},{x:1185,y:496},{x:1255,y:476},{x:1308,y:435}],
    sclera: 220, lidLum: 210, lidLumLeft: 212, lidLumRight: 205,
    offsetX: 34, shiftX: 56, shiftY: 14,
  },
];

// DOM refs
const canvas = document.getElementById("stageCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const canvasFrame = document.getElementById("canvasFrame");
const splitOverlay = document.getElementById("splitOverlay");
const splitLine = document.getElementById("splitLine");
const compareToggleBtn = document.getElementById("compareToggleBtn");
const quickReplayBtn = document.getElementById("quickReplayBtn");
const quickBlinkBtn = document.getElementById("quickBlinkBtn");

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const webcamBtn = document.getElementById("webcamBtn");
const sampleBtn = document.getElementById("sampleBtn");
const rotateBtn = document.getElementById("rotateBtn");
const editEyesBtn = document.getElementById("editEyesBtn");
const doneEditBtn = document.getElementById("doneEditBtn");
const overlayHud = document.getElementById("overlayHud");
const eyeRadiusSlider = document.getElementById("eyeRadiusSlider");
const eyeWidthSlider = document.getElementById("eyeWidthSlider");
const eyeHeightSlider = document.getElementById("eyeHeightSlider");
let selectedEditEye = 0;
const detectStatus = document.getElementById("detectStatus");

const modeGrid = document.getElementById("modeGrid");
const shapeGroup = document.getElementById("shapeGroup");
const shapeGrid = document.getElementById("shapeGrid");
const nameFillGroup = document.getElementById("nameFillGroup");
const customTextInput = document.getElementById("customTextInput");
const themeSwatches = document.getElementById("themeSwatches");
const colsSlider = document.getElementById("colsSlider");
const colsVal = document.getElementById("colsVal");
const sharpSlider = document.getElementById("sharpSlider");
const sharpVal = document.getElementById("sharpVal");
const gammaSlider = document.getElementById("gammaSlider");
const gammaVal = document.getElementById("gammaVal");
const contrastSlider = document.getElementById("contrastSlider");
const contrastVal = document.getElementById("contrastVal");
const scanlinesChk = document.getElementById("scanlinesChk");

const mouseFollowChk = document.getElementById("mouseFollowChk");
const headMotionChk = document.getElementById("headMotionChk");
const hairStrandsChk = document.getElementById("hairStrandsChk");
const replayIntroBtn = document.getElementById("replayIntroBtn");
const blinkBtn = document.getElementById("blinkBtn");

const recordVideoBtn = document.getElementById("recordVideoBtn");
const exportGifBtn = document.getElementById("exportGifBtn");
const exportPngBtn = document.getElementById("exportPngBtn");
const shareUrlBtn = document.getElementById("shareUrlBtn");
const exportHtmlBtn = document.getElementById("exportHtmlBtn");
const exportPyBtn = document.getElementById("exportPyBtn");

const resetAllBtn = document.getElementById("resetAllBtn");
const presetGrid = document.getElementById("presetGrid");
const gradientChk = document.getElementById("gradientChk");
const gradientPresets = document.getElementById("gradientPresets");
const captionInput = document.getElementById("captionInput");
const speedSlider = document.getElementById("speedSlider");
const speedVal = document.getElementById("speedVal");
const blinkRateSlider = document.getElementById("blinkRateSlider");
const blinkRateVal = document.getElementById("blinkRateVal");
const durGrid = document.getElementById("durGrid");
const recLabel = document.getElementById("recLabel");
const engineBadge = document.getElementById("engineBadge");
const pyEnhanceBtn = document.getElementById("pyEnhanceBtn");
const pyRenderMp4Btn = document.getElementById("pyRenderMp4Btn");

let pythonOnline = false;
async function checkPythonBackend() {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    if (!res.ok) throw new Error("not ok");
    const info = await res.json();
    pythonOnline = true;
    engineBadge.textContent = `Python CV Online · OpenCV ${info.opencv}`;
    engineBadge.classList.add("online");
    pyEnhanceBtn.classList.remove("hidden");
    pyRenderMp4Btn.classList.remove("hidden");
  } catch {
    pythonOnline = false;
    engineBadge.textContent = "Browser Mode (Static Hosting)";
    engineBadge.classList.remove("online");
    pyEnhanceBtn.classList.add("hidden");
    pyRenderMp4Btn.classList.add("hidden");
  }
}

function rgbToHex(rgb) {
  return "#" + rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");
}

async function sourceCanvasToBlob() {
  return new Promise((resolve) => sourceCanvas.toBlob((b) => resolve(b), "image/jpeg", 0.94));
}

async function enhanceWithPython() {
  if (!pythonOnline) return;
  pyEnhanceBtn.disabled = true;
  pyEnhanceBtn.textContent = "Running OpenCV CLAHE…";
  try {
    const blob = await sourceCanvasToBlob();
    const fd = new FormData();
    fd.append("file", blob, "source.jpg");
    fd.append("gamma", String(state.gamma));
    fd.append("contrast", String(state.contrast));
    fd.append("sharpness", String(state.sharpness));
    fd.append("auto_rotate", "false");

    const res = await fetch("/api/enhance", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok || !json.image_data_url) throw new Error(json.error || "Enhance failed");

    const img = new Image();
    img.onload = () => {
      baseGrayCtx.drawImage(img, 0, 0, WORK_W, WORK_H);
      setStatus(`Enhanced with Python (${json.pipeline})`);
      showToast("CLAHE + Bilateral enhancement applied!");
      replayIntro();
    };
    img.src = json.image_data_url;
  } catch (err) {
    showToast("Python enhance failed — check backend");
    console.error(err);
  } finally {
    pyEnhanceBtn.disabled = false;
    pyEnhanceBtn.textContent = "Enhance with Python (CLAHE)";
  }
}

async function renderStudioMp4Python() {
  if (!pythonOnline) return;
  pyRenderMp4Btn.disabled = true;
  pyRenderMp4Btn.textContent = "Rendering MP4 in Python…";
  try {
    const blob = await sourceCanvasToBlob();
    const theme = THEMES[state.theme];
    const fd = new FormData();
    fd.append("file", blob, "source.jpg");
    fd.append("eyes_json", JSON.stringify(state.eyes));
    fd.append("aspect", state.aspect);
    fd.append("cols", String(Math.min(200, state.cols)));
    fd.append("duration", String(Math.min(10, state.recDuration || 6)));
    fd.append("gamma", String(state.gamma));
    fd.append("contrast", String(state.contrast));
    fd.append("sharpness", String(state.sharpness));
    fd.append("bg_hex", rgbToHex(theme.bg));
    fd.append("fg_hex", rgbToHex(theme.fg));
    fd.append("invert", String(Boolean(theme.invert)));

    const res = await fetch("/api/render-mp4", { method: "POST", body: fd });
    if (!res.ok) throw new Error("MP4 render failed");
    const mp4Blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(mp4Blob);
    a.download = `halftone-eyes-studio-${state.aspect.replace(":", "x")}.mp4`;
    a.click();
    showToast("Studio Python MP4 saved!");
  } catch (err) {
    showToast("Python MP4 render failed");
    console.error(err);
  } finally {
    pyRenderMp4Btn.disabled = false;
    pyRenderMp4Btn.textContent = "Render Studio MP4 (Python CV)";
  }
}

const recordBadge = document.getElementById("recordBadge");
const recTimer = document.getElementById("recTimer");
const fpsLabel = document.getElementById("fpsLabel");

const codeModal = document.getElementById("codeModal");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const closeModalBtn = document.getElementById("closeModalBtn");
const codeOutput = document.getElementById("codeOutput");
const copyCodeBtn = document.getElementById("copyCodeBtn");
const downloadCodeBtn = document.getElementById("downloadCodeBtn");
const toastEl = document.getElementById("toast");

// State
const state = {
  aspect: "16:9",
  mode: "halftone",
  shape: "circle",
  customText: "DREAM",
  theme: "warm",
  gradient: false,
  gradName: "cyber",
  caption: "",
  gazeSpeed: 1.0,
  blinkRate: 1.0,
  recDuration: 8,
  cols: 192,
  sharpness: 1.35,
  gamma: 0.80,
  contrast: 1.15,
  scanlines: false,
  compare: false,
  splitRatio: 0.5,
  mouseFollow: false,
  headMotion: true,
  hairStrands: true,
  editingEyes: false,
  eyesActive: true,
  webcamActive: false,
  mouseX: 0,
  mouseY: 0,
  rawImage: null,
  eyes: structuredClone(SAMPLE_EYES),
  introStart: performance.now(),
  introDuration: 3.1,
};

// Offscreen canvases
const sourceCanvas = document.createElement("canvas");
sourceCanvas.width = WORK_W;
sourceCanvas.height = WORK_H;
const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });

const baseGrayCanvas = document.createElement("canvas");
baseGrayCanvas.width = WORK_W;
baseGrayCanvas.height = WORK_H;
const baseGrayCtx = baseGrayCanvas.getContext("2d", { willReadFrequently: true });

const compCanvas = document.createElement("canvas");
compCanvas.width = WORK_W;
compCanvas.height = WORK_H;
const compCtx = compCanvas.getContext("2d", { willReadFrequently: true });

const sampleCanvas = document.createElement("canvas");
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

const videoEl = document.createElement("video");
videoEl.playsInline = true;
videoEl.muted = true;
let webcamStream = null;

// Eye animator
const anim = {
  gazeX: 0, gazeY: 0, targetX: 0, targetY: 0,
  sequence: [
    [0.0, 0.0, 3.3, false],
    [0.78, -0.04, 2.7, false],
    [-0.78, -0.04, 2.8, true],
    [0.0, 0.0, 3.5, true],
  ],
  seqIdx: 0,
  nextStepAt: performance.now() + 3800,
  blink: 0,
  blinkPhase: "idle",
  blinkHoldUntil: 0,
  nextBlinkAt: performance.now() + 4800,
};

// Toast helper
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2200);
}

function setStatus(msg, isWarn = false) {
  detectStatus.textContent = msg;
  detectStatus.classList.toggle("warn", isWarn);
}

// URL Preset Encoding / Decoding
function applyPresetFromHash() {
  if (!location.hash || !location.hash.startsWith("#p=")) return;
  try {
    const json = decodeURIComponent(atob(location.hash.slice(3)));
    const p = JSON.parse(json);
    if (p.mode && MODES.includes(p.mode)) state.mode = p.mode;
    if (p.shape) state.shape = p.shape;
    if (p.theme && THEMES[p.theme]) state.theme = p.theme;
    if (p.aspect === "9:16" || p.aspect === "16:9") state.aspect = p.aspect;
    if (typeof p.cols === "number") state.cols = Math.max(72, Math.min(280, p.cols));
    if (typeof p.sharpness === "number") state.sharpness = p.sharpness;
    if (typeof p.gamma === "number") state.gamma = p.gamma;
    if (typeof p.contrast === "number") state.contrast = p.contrast;
    if (typeof p.scanlines === "boolean") state.scanlines = p.scanlines;
    if (typeof p.customText === "string" && p.customText.trim()) state.customText = p.customText;
    syncControlsToState();
    setStatus("✓ Loaded shared preset link!");
  } catch (e) {
    console.warn("Could not parse preset hash", e);
  }
}

function copyPresetLink() {
  const payload = {
    mode: state.mode,
    shape: state.shape,
    theme: state.theme,
    aspect: state.aspect,
    cols: state.cols,
    sharpness: state.sharpness,
    gamma: state.gamma,
    contrast: state.contrast,
    scanlines: state.scanlines,
    customText: state.customText,
  };
  const encoded = btoa(encodeURIComponent(JSON.stringify(payload)));
  const url = `${location.origin}${location.pathname}#p=${encoded}`;
  history.replaceState(null, "", `#p=${encoded}`);
  navigator.clipboard?.writeText(url).then(() => showToast("Preset link copied!")).catch(() => showToast("Link updated in URL bar!"));
}

function syncControlsToState() {
  colsSlider.value = state.cols; colsVal.textContent = String(state.cols);
  sharpSlider.value = state.sharpness; sharpVal.textContent = state.sharpness.toFixed(2);
  gammaSlider.value = state.gamma; gammaVal.textContent = state.gamma.toFixed(2);
  contrastSlider.value = state.contrast; contrastVal.textContent = state.contrast.toFixed(2);
  scanlinesChk.checked = state.scanlines;
  customTextInput.value = state.customText;
  gradientChk.checked = state.gradient;
  gradientPresets.classList.toggle("hidden", !state.gradient);
  gradientPresets.querySelectorAll(".grad-chip").forEach((c) => c.classList.toggle("active", c.dataset.grad === state.gradName));
  captionInput.value = state.caption;
  speedSlider.value = state.gazeSpeed; speedVal.textContent = `${state.gazeSpeed.toFixed(1)}×`;
  blinkRateSlider.value = state.blinkRate;
  blinkRateVal.textContent = state.blinkRate < 0.75 ? "Slow" : state.blinkRate > 1.35 ? "Fast" : "Normal";
  durGrid.querySelectorAll("[data-dur]").forEach((b) => b.classList.toggle("active", Number(b.dataset.dur) === state.recDuration));

  modeGrid.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
  shapeGrid.querySelectorAll(".shape-btn").forEach((b) => b.classList.toggle("active", b.dataset.shape === state.shape));
  themeSwatches.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s.dataset.theme === state.theme));
  shapeGroup.classList.toggle("hidden", state.mode !== "halftone");
  nameFillGroup.classList.toggle("hidden", state.mode !== "namefill");
  applyAspect(state.aspect, false);
}

function applyAspect(ratio, shouldReplay = true) {
  state.aspect = ratio;
  const isVert = ratio === "9:16";
  canvas.width = isVert ? 675 : 1184;
  canvas.height = isVert ? 1200 : 666;
  canvasFrame.classList.toggle("ratio-9-16", isVert);
  canvasFrame.classList.toggle("ratio-16-9", !isVert);
  document.querySelectorAll("[data-aspect]").forEach((b) => b.classList.toggle("active", b.dataset.aspect === ratio));
  if (shouldReplay) replayIntro();
}

// Navigation tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.dataset.panel === tab));
  });
});

// Particles
let particles = null;
function initParticles(cols, rows) {
  const count = cols * rows;
  const startX = new Float32Array(count), startY = new Float32Array(count);
  const phase = new Float32Array(count), delay = new Float32Array(count);
  const sparkle = new Float32Array(count), swirl = new Float32Array(count), jitter = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    startX[i] = Math.random() * canvas.width;
    startY[i] = Math.random() * canvas.height;
    phase[i] = Math.random() * Math.PI * 2;
    delay[i] = Math.random() * 0.72;
    sparkle[i] = 0.35 + Math.random() * 0.65;
    swirl[i] = (Math.random() - 0.5) * 140;
    jitter[i] = 0.65 + Math.random() * 0.8;
  }
  particles = { cols, rows, startX, startY, phase, delay, sparkle, swirl, jitter };
}

function replayIntro() {
  state.introStart = performance.now();
  const rows = Math.max(24, Math.round(state.cols * (canvas.height / canvas.width)));
  initParticles(state.cols, rows);
}

// Anatomical default eyelid contours
function buildDefaultContours(eye) {
  const upper = [], lower = [], steps = 10;
  const cos = Math.cos(eye.tilt || 0), sin = Math.sin(eye.tilt || 0);
  const toWorld = (lx, ly) => ({ x: eye.cx + lx * cos - ly * sin, y: eye.cy + lx * sin + ly * cos });
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * 2 - 1;
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    upper.push(toWorld(u * eye.halfW, -arch * eye.halfH * 1.02));
    lower.push(toWorld(u * eye.halfW, arch * eye.halfH * 0.96));
  }
  return { upper, lower };
}

// Grayscale + percentile stretch + gamma + contrast + unsharp mask
function rebuildBaseGray() {
  const srcImg = sourceCtx.getImageData(0, 0, WORK_W, WORK_H);
  const d = srcImg.data, n = d.length / 4;
  const hist = new Uint32Array(256), lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const g = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0;
    lum[i] = g;
    hist[g]++;
  }
  let acc = 0, p2 = 0, p98 = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.02) { p2 = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= n * 0.02) { p98 = i; break; } }
  const span = Math.max(1, p98 - p2);
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let v = Math.max(0, Math.min(1, (i - p2) / span));
    v = Math.pow(v, state.gamma);
    v = (v - 0.5) * state.contrast + 0.5;
    lut[i] = Math.round(Math.max(0, Math.min(1, v)) * 255);
  }
  for (let i = 0; i < n; i++) {
    const v = lut[lum[i]], o = i * 4;
    d[o] = d[o + 1] = d[o + 2] = v;
    d[o + 3] = 255;
  }

  // Unsharp mask for crisp eyelashes, iris catchlights, and brow hair detail
  const sharp = state.sharpness;
  if (sharp > 0.01 && !state.webcamActive) {
    const g = new Float32Array(n), tmp = new Float32Array(n);
    for (let i = 0; i < n; i++) g[i] = d[i * 4];
    for (let y = 0; y < WORK_H; y++) {
      const row = y * WORK_W;
      for (let x = 1; x < WORK_W - 1; x++) tmp[row + x] = (g[row + x - 1] + g[row + x] * 2 + g[row + x + 1]) * 0.25;
      tmp[row] = g[row]; tmp[row + WORK_W - 1] = g[row + WORK_W - 1];
    }
    for (let y = 1; y < WORK_H - 1; y++) {
      const row = y * WORK_W;
      for (let x = 0; x < WORK_W; x++) {
        const blurred = (tmp[row - WORK_W + x] + tmp[row + x] * 2 + tmp[row + WORK_W + x]) * 0.25;
        const val = g[row + x] + (g[row + x] - blurred) * sharp;
        const c = val < 0 ? 0 : val > 255 ? 255 : val | 0;
        const o = (row + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = c;
      }
    }
  }
  baseGrayCtx.putImageData(srcImg, 0, 0);

  // Sample real side-lit skin brightness for each closed eyelid
  for (const eye of state.eyesActive ? state.eyes : []) {
    if (!eye.upperPts || !eye.lowerPts) {
      const c = buildDefaultContours(eye);
      eye.upperPts = c.upper; eye.lowerPts = c.lower;
    }
    const sy = Math.max(0, Math.min(WORK_H - 24, Math.round(eye.cy + eye.halfH + 14)));
    const sx = Math.max(0, Math.min(WORK_W - 80, Math.round(eye.cx - eye.halfW * 0.7)));
    const sw = Math.max(20, Math.min(WORK_W - sx, Math.round(eye.halfW * 1.4)));
    const patch = baseGrayCtx.getImageData(sx, sy, sw, 18).data;
    let sum = 0, leftSum = 0, rightSum = 0, half = sw >> 1;
    for (let y = 0; y < 18; y++) for (let x = 0; x < sw; x++) {
      const v = patch[(y * sw + x) * 4];
      sum += v; if (x < half) leftSum += v; else rightSum += v;
    }
    const avg = sum / (sw * 18);
    eye.lidLum = Math.max(120, Math.min(238, avg * 0.96));
    eye.lidLumLeft = Math.max(105, Math.min(240, (leftSum / (half * 18)) * 0.96));
    eye.lidLumRight = Math.max(105, Math.min(240, (rightSum / ((sw - half) * 18)) * 0.96));
    eye.sclera = Math.max(185, Math.min(242, avg * 1.12));
  }
}

function drawCoverToSource(img, cropBox = null) {
  sourceCtx.fillStyle = "#08080a";
  sourceCtx.fillRect(0, 0, WORK_W, WORK_H);
  if (cropBox) {
    sourceCtx.drawImage(img, cropBox.x, cropBox.y, cropBox.w, cropBox.h, 0, 0, WORK_W, WORK_H);
  } else {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const tA = WORK_W / WORK_H, sA = iw / ih;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (sA > tA) { sw = ih * tA; sx = (iw - sw) * 0.5; }
    else { sh = iw / tA; sy = (ih - sh) * 0.42; }
    sourceCtx.drawImage(img, sx, sy, sw, sh, 0, 0, WORK_W, WORK_H);
  }
  rebuildBaseGray();
}

// MediaPipe Face Landmarker with 4-orientation auto-detection
let faceLandmarkerPromise = null;
async function getFaceLandmarker() {
  if (faceLandmarkerPromise) return faceLandmarkerPromise;
  faceLandmarkerPromise = (async () => {
    const vision = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
    const fileset = await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    return vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "CPU",
      },
      numFaces: 1,
      runningMode: "IMAGE",
      minFaceDetectionConfidence: 0.3,
      minFacePresenceConfidence: 0.3,
    });
  })();
  return faceLandmarkerPromise;
}

function createRotatedCanvas(img, deg) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const c = document.createElement("canvas");
  c.width = (deg === 90 || deg === 270) ? ih : iw;
  c.height = (deg === 90 || deg === 270) ? iw : ih;
  const cx = c.getContext("2d");
  cx.translate(c.width / 2, c.height / 2);
  cx.rotate((deg * Math.PI) / 180);
  cx.drawImage(img, -iw / 2, -ih / 2);
  return c;
}

async function detectAndCropEyes(img) {
  setStatus("Detecting eyes automatically…");
  try {
    const fl = await getFaceLandmarker();
    let res = null, usedDeg = 0, sourceEl = img;
    for (const deg of [0, 90, 270, 180]) {
      const candidate = deg === 0 ? img : createRotatedCanvas(img, deg);
      const attempt = fl.detect(candidate);
      if (attempt.faceLandmarks && attempt.faceLandmarks.length > 0) {
        res = attempt; usedDeg = deg; sourceEl = candidate; break;
      }
    }
    if (!res) {
      drawCoverToSource(img);
      state.eyes = [
        { cx: 390, cy: 368, r: 58, halfW: 125, halfH: 48, tilt: 0, sclera: 218, lidLum: 190, shiftX: 40, shiftY: 11 },
        { cx: 918, cy: 368, r: 58, halfW: 125, halfH: 48, tilt: 0, sclera: 218, lidLum: 190, shiftX: 40, shiftY: 11 },
      ];
      state.eyesActive = false; // Never draw fake eyes on the forehead if detection failed!
      rebuildBaseGray();
      setStatus("Could not auto-detect — photo shown as-is. Tap 'Adjust Eyes' to add moving eyes.", true);
      replayIntro();
      return;
    }

    const iw = sourceEl.naturalWidth || sourceEl.width, ih = sourceEl.naturalHeight || sourceEl.height;
    const lm = res.faceLandmarks[0];
    const px = (i) => ({ x: lm[i].x * iw, y: lm[i].y * ih });
    const lOuter = px(33), lInner = px(133), lTop = px(159), lBot = px(145);
    const rInner = px(362), rOuter = px(263), rTop = px(386), rBot = px(374);
    const lIris = lm[468] ? px(468) : { x: (lOuter.x + lInner.x) / 2, y: (lTop.y + lBot.y) / 2 };
    const rIris = lm[473] ? px(473) : { x: (rOuter.x + rInner.x) / 2, y: (rTop.y + rBot.y) / 2 };

    const eyeSpan = Math.hypot(rOuter.x - lOuter.x, rOuter.y - lOuter.y);
    const midX = (lOuter.x + rOuter.x) * 0.5, midY = (lIris.y + rIris.y) * 0.5 - eyeSpan * 0.08;
    let cropW = Math.min(iw, eyeSpan * 1.55), cropH = cropW * (WORK_H / WORK_W);
    if (cropH > ih) { cropH = ih; cropW = cropH * (WORK_W / WORK_H); }
    const cropX = Math.max(0, Math.min(iw - cropW, midX - cropW * 0.5));
    const cropY = Math.max(0, Math.min(ih - cropH, midY - cropH * 0.5));
    const mapPt = (p) => ({ x: ((p.x - cropX) / cropW) * WORK_W, y: ((p.y - cropY) / cropH) * WORK_H });

    const L_UPPER = [33, 246, 161, 160, 159, 158, 157, 173, 133];
    const L_LOWER = [33, 7, 163, 144, 145, 153, 154, 155, 133];
    const R_UPPER = [362, 398, 384, 385, 386, 387, 388, 466, 263];
    const R_LOWER = [362, 382, 381, 380, 374, 373, 390, 249, 263];

    const mkEye = (outer, inner, top, bot, iris, upIdx, loIdx) => {
      const o = mapPt(outer), inn = mapPt(inner), t = mapPt(top), b = mapPt(bot), ir = mapPt(iris);
      const halfW = Math.max(60, Math.hypot(inn.x - o.x, inn.y - o.y) * 0.52);
      const halfH = Math.max(24, Math.hypot(b.x - t.x, b.y - t.y) * 0.56);
      const r = Math.max(28, Math.min(halfW * 0.55, halfH * 1.25));
      const tilt = Math.atan2(inn.y - o.y, inn.x - o.x);
      return {
        cx: ir.x, cy: ir.y, r, halfW, halfH,
        tilt: tilt > Math.PI / 2 ? tilt - Math.PI : tilt < -Math.PI / 2 ? tilt + Math.PI : tilt,
        upperPts: upIdx.map((i) => mapPt(px(i))),
        lowerPts: loIdx.map((i) => mapPt(px(i))),
        sclera: 218, lidLum: 192, lidLumLeft: 192, lidLumRight: 192,
        shiftX: halfW * 0.34, shiftY: Math.max(8, halfH * 0.24),
      };
    };

    const eL = mkEye(lOuter, lInner, lTop, lBot, lIris, L_UPPER, L_LOWER);
    const eR = mkEye(rInner, rOuter, rTop, rBot, rIris, R_UPPER, R_LOWER);
    state.eyes = eL.cx <= eR.cx ? [eL, eR] : [eR, eL];
    state.eyesActive = true;
    drawCoverToSource(sourceEl, { x: cropX, y: cropY, w: cropW, h: cropH });
    setStatus(usedDeg === 0 ? "✓ Eyes auto-detected & cropped!" : `✓ Auto-rotated ${usedDeg}° & detected both eyes!`);
  } catch (err) {
    console.warn("Auto-detection error:", err);
    drawCoverToSource(img);
    state.eyesActive = false;
    setStatus("Auto-detection offline — photo shown as-is. Tap 'Adjust Eyes' to add moving eyes.", true);
  }
  replayIntro();
}

function loadSampleEyes() {
  stopWebcam();
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    state.rawImage = img;
    state.eyes = structuredClone(SAMPLE_EYES);
    state.eyesActive = true;
    drawCoverToSource(img);
    setStatus("Sample eyes loaded");
    replayIntro();
  };
  img.onerror = () => setStatus("Could not load sample_eyes.jpg — upload any photo!", true);
  img.src = "./sample_eyes.jpg";
}

function loadImageElement(src) {
  stopWebcam();
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    state.rawImage = img;
    detectAndCropEyes(img);
  };
  img.onerror = () => setStatus("Upload any portrait photo to start!", true);
  img.src = src;
}

// Live Webcam toggle
async function toggleWebcam() {
  if (state.webcamActive) {
    stopWebcam();
    if (state.rawImage) drawCoverToSource(state.rawImage);
    setStatus("Switched back to photo mode.");
    return;
  }
  try {
    webcamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } });
    videoEl.srcObject = webcamStream;
    await videoEl.play();
    state.webcamActive = true;
    webcamBtn.textContent = "Stop Webcam";
    webcamBtn.classList.add("btn-danger");
    setStatus("Live webcam active — mirror mode on");
    state.introStart = performance.now() - state.introDuration * 1000;
  } catch (e) {
    setStatus("Camera access blocked or unavailable.", true);
    showToast("Could not open webcam");
  }
}

function stopWebcam() {
  if (webcamStream) {
    webcamStream.getTracks().forEach((t) => t.stop());
    webcamStream = null;
  }
  state.webcamActive = false;
  webcamBtn.textContent = "Live Webcam";
  webcamBtn.classList.remove("btn-danger");
}

function rotateSource90() {
  if (!state.rawImage) return;
  loadImageElement(createRotatedCanvas(state.rawImage, 90).toDataURL("image/jpeg", 0.94), false);
}

// Kinematics
function updateAnimator(dt, nowMs) {
  const elapsed = nowMs * 0.001;
  const gMul = state.gazeSpeed || 1.0;
  const bMul = state.blinkRate || 1.0;

  if (state.mouseFollow) {
    anim.targetX = Math.max(-1, Math.min(1, state.mouseX));
    anim.targetY = Math.max(-1, Math.min(1, state.mouseY));
  } else if (nowMs >= anim.nextStepAt) {
    anim.seqIdx = (anim.seqIdx + 1) % anim.sequence.length;
    const [tx, ty, hold, doBlink] = anim.sequence[anim.seqIdx];
    anim.targetX = tx; anim.targetY = ty;
    anim.nextStepAt = nowMs + (hold * 1000) / gMul;
    if (doBlink && anim.blinkPhase === "idle") anim.blinkPhase = "closing";
  }
  const speed = (state.mouseFollow ? 8.5 : 2.6) * gMul;
  const alpha = Math.min(1, dt * speed);
  anim.gazeX += (anim.targetX + 0.025 * Math.sin(elapsed * 0.9 * gMul) - anim.gazeX) * alpha;
  anim.gazeY += (anim.targetY + 0.02 * Math.cos(elapsed * 0.7 * gMul) - anim.gazeY) * alpha;

  if (nowMs >= anim.nextBlinkAt && anim.blinkPhase === "idle") {
    anim.blinkPhase = "closing";
    anim.nextBlinkAt = nowMs + (4200 + Math.random() * 2600) / bMul;
  }
  if (anim.blinkPhase === "closing") {
    anim.blink += dt * 3.8 * Math.max(0.7, Math.min(1.5, bMul));
    if (anim.blink >= 1) { anim.blink = 1; anim.blinkHoldUntil = nowMs + 90; anim.blinkPhase = "hold"; }
  } else if (anim.blinkPhase === "hold" && nowMs >= anim.blinkHoldUntil) {
    anim.blinkPhase = "opening";
  } else if (anim.blinkPhase === "opening") {
    anim.blink -= dt * 2.6 * Math.max(0.7, Math.min(1.5, bMul));
    if (anim.blink <= 0) { anim.blink = 0; anim.blinkPhase = "idle"; }
  }
}

// Composite either Live Webcam frame or Animated Eyes Photo
function composeFrame(tSec) {
  if (state.webcamActive && videoEl.readyState >= 2) {
    compCtx.save();
    compCtx.fillStyle = "#060608";
    compCtx.fillRect(0, 0, WORK_W, WORK_H);
    compCtx.translate(WORK_W, 0);
    compCtx.scale(-1, 1);
    const vw = videoEl.videoWidth || 640, vh = videoEl.videoHeight || 480;
    const tA = WORK_W / WORK_H, sA = vw / vh;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (sA > tA) { sw = vh * tA; sx = (vw - sw) * 0.5; }
    else { sh = vw / tA; sy = (vh - sh) * 0.5; }
    compCtx.filter = `grayscale(100%) contrast(${Math.round(state.contrast * 115)}%) brightness(${Math.round((1.55 - state.gamma * 0.65) * 100)}%)`;
    compCtx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, WORK_W, WORK_H);
    compCtx.restore();
    return;
  }

  compCtx.save();
  compCtx.fillStyle = "#08080a";
  compCtx.fillRect(0, 0, WORK_W, WORK_H);
  if (state.headMotion) {
    const angle = ((-anim.gazeX * 1.9 + 0.35 * Math.sin(tSec * 0.7)) * Math.PI) / 180;
    compCtx.translate(WORK_W * 0.5 - anim.gazeX * 22, WORK_H * 0.5 - anim.gazeY * 9 + 3 * Math.sin(tSec * 0.85));
    compCtx.rotate(angle);
    compCtx.scale(1.07, 1.07);
    compCtx.translate(-WORK_W * 0.5, -WORK_H * 0.5);
  }
  compCtx.drawImage(baseGrayCanvas, 0, 0);

  for (const eye of state.eyesActive ? state.eyes : []) {
    const up = eye.upperPts || buildDefaultContours(eye).upper;
    const lo = eye.lowerPts || buildDefaultContours(eye).lower;
    const nPts = Math.min(up.length, lo.length);
    const dx = (eye.offsetX || 0) + anim.gazeX * eye.shiftX, dy = anim.gazeY * eye.shiftY;

    compCtx.save();
    compCtx.beginPath();
    compCtx.moveTo(up[0].x, up[0].y);
    for (let i = 1; i < nPts; i++) compCtx.lineTo(up[i].x, up[i].y);
    for (let i = nPts - 2; i >= 0; i--) compCtx.lineTo(lo[i].x, lo[i].y);
    compCtx.closePath();
    compCtx.clip();

    const minX = Math.min(up[0].x, up[nPts - 1].x), maxX = Math.max(up[0].x, up[nPts - 1].x);
    const sc = Math.round(eye.sclera);
    const sg = compCtx.createLinearGradient(minX, eye.cy, maxX, eye.cy);
    sg.addColorStop(0, `rgb(${Math.max(75, sc - 52)},${Math.max(75, sc - 52)},${Math.max(75, sc - 52)})`);
    sg.addColorStop(0.28, `rgb(${sc},${sc},${sc})`);
    sg.addColorStop(0.72, `rgb(${sc},${sc},${sc})`);
    sg.addColorStop(1, `rgb(${Math.max(75, sc - 52)},${Math.max(75, sc - 52)},${Math.max(75, sc - 52)})`);
    compCtx.fillStyle = sg;
    compCtx.fillRect(minX - 6, eye.cy - eye.halfH * 1.6, maxX - minX + 12, eye.halfH * 3.2);

    // Clip iris safely to the eye aperture radius (prevents grabbing eyelid/brow skin -> no double eye)
    const irisR = Math.min(eye.r, eye.halfH * 1.18);
    compCtx.save();
    compCtx.beginPath();
    compCtx.arc(eye.cx + dx, eye.cy + dy, irisR, 0, Math.PI * 2);
    compCtx.clip();
    compCtx.drawImage(
      baseGrayCanvas,
      eye.cx - irisR, eye.cy - irisR, irisR * 2, irisR * 2,
      eye.cx + dx - irisR, eye.cy + dy - irisR, irisR * 2, irisR * 2
    );
    compCtx.restore();

    const topShad = compCtx.createLinearGradient(eye.cx, eye.cy - eye.halfH * 1.1, eye.cx, eye.cy - eye.halfH * 0.15);
    topShad.addColorStop(0, "rgba(0,0,0,0.48)");
    topShad.addColorStop(1, "rgba(0,0,0,0)");
    compCtx.fillStyle = topShad;
    compCtx.fillRect(minX - 6, eye.cy - eye.halfH * 1.5, maxX - minX + 12, eye.halfH * 1.5);

    if (anim.blink > 0.01) {
      const b = anim.blink;
      const curEdge = up.slice(0, nPts).map((p, i) => ({ x: p.x + (lo[i].x - p.x) * b, y: p.y + (lo[i].y - p.y) * b }));
      compCtx.strokeStyle = "rgba(0,0,0,0.45)";
      compCtx.lineWidth = 14; compCtx.lineCap = "round"; compCtx.lineJoin = "round";
      compCtx.beginPath(); compCtx.moveTo(curEdge[0].x, curEdge[0].y + 5);
      for (let i = 1; i < nPts; i++) compCtx.lineTo(curEdge[i].x, curEdge[i].y + 5);
      compCtx.stroke();

      const lL = Math.round(eye.lidLumLeft ?? eye.lidLum), lR = Math.round(eye.lidLumRight ?? eye.lidLum);
      const lg = compCtx.createLinearGradient(minX, eye.cy, maxX, eye.cy);
      lg.addColorStop(0, `rgb(${lL},${lL},${lL})`); lg.addColorStop(1, `rgb(${lR},${lR},${lR})`);
      compCtx.fillStyle = lg;
      compCtx.beginPath();
      compCtx.moveTo(up[0].x - 4, up[0].y - eye.halfH);
      compCtx.lineTo(up[nPts - 1].x + 4, up[nPts - 1].y - eye.halfH);
      for (let i = nPts - 1; i >= 0; i--) compCtx.lineTo(curEdge[i].x, curEdge[i].y);
      compCtx.closePath(); compCtx.fill();

      compCtx.strokeStyle = "rgba(14,14,16,0.92)"; compCtx.lineWidth = 6.5;
      compCtx.beginPath(); compCtx.moveTo(curEdge[0].x, curEdge[0].y);
      for (let i = 1; i < nPts; i++) compCtx.lineTo(curEdge[i].x, curEdge[i].y);
      compCtx.stroke();
    }
    compCtx.restore();
  }

  if (state.hairStrands) {
    const strands = [
      [0, 95, 220, 155, 16, 1.35, 1.55, 0.0, 3],
      [0, 210, 180, 190, 18, 1.60, 1.40, 1.4, 2.2],
      [WORK_W, 120, -210, 195, 18, 1.30, 1.35, 0.8, 3],
      [WORK_W, 250, -170, 200, 16, 1.50, 1.50, 2.3, 2.2],
    ];
    compCtx.strokeStyle = "rgba(14,14,16,0.68)"; compCtx.lineCap = "round";
    for (const [ax, ay, lx, dy, amp, freq, spd, ph, thick] of strands) {
      compCtx.lineWidth = thick; compCtx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const s = i / 20;
        const wind = Math.sin(tSec * spd - s * freq * Math.PI + ph) * amp * Math.pow(s, 1.3);
        const gust = Math.sin(tSec * 0.72 + ph) * 10 * Math.pow(s, 1.6);
        const x = ax + lx * s + gust * 0.45 + wind * 0.35, y = ay + dy * Math.pow(s, 1.12) + wind * 0.85;
        if (i === 0) compCtx.moveTo(x, y); else compCtx.lineTo(x, y);
      }
      compCtx.stroke();
    }
  }
  compCtx.restore();
}

// Dot shape drawing helpers
function drawDotShape(x, y, rad, shape) {
  if (shape === "circle") {
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  } else if (shape === "square") {
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  } else if (shape === "diamond") {
    ctx.beginPath();
    ctx.moveTo(x, y - rad * 1.18); ctx.lineTo(x + rad * 1.18, y);
    ctx.lineTo(x, y + rad * 1.18); ctx.lineTo(x - rad * 1.18, y);
    ctx.closePath(); ctx.fill();
  } else if (shape === "heart") {
    const s = rad * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.7);
    ctx.bezierCurveTo(x - s * 1.2, y - s * 0.1, x - s * 0.8, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.2, y - s * 0.1, x, y + s * 0.7);
    ctx.fill();
  } else if (shape === "star") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? rad * 1.25 : rad * 0.5;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}

// Compute fit rectangle inside canvas.width x canvas.height.
// In 16:9 it fills edge-to-edge; in 9:16 Reel mode it fits BOTH eyes cleanly centered
// instead of cropping off the left & right eyes!
function getFitRect() {
  const cw = canvas.width, ch = canvas.height;
  const sA = WORK_W / WORK_H;
  const tA = cw / ch;
  if (sA > tA) {
    // Vertical 9:16 frame: fit full width cleanly centered vertically
    const dw = cw;
    const dh = cw / sA;
    return { dx: 0, dy: (ch - dh) * 0.5, dw, dh };
  }
  // 16:9 frame: fill cleanly
  const dh = ch;
  const dw = ch * sA;
  return { dx: (cw - dw) * 0.5, dy: 0, dw, dh };
}

function sampleCompToGrid(cols, rows) {
  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols; sampleCanvas.height = rows;
  }
  const rect = getFitRect();
  const scaleX = cols / canvas.width;
  const scaleY = rows / canvas.height;

  // Fill background black so 9:16 top/bottom bars stay clean pure dark
  sampleCtx.fillStyle = "#000";
  sampleCtx.fillRect(0, 0, cols, rows);
  sampleCtx.drawImage(
    compCanvas,
    0, 0, WORK_W, WORK_H,
    rect.dx * scaleX, rect.dy * scaleY, rect.dw * scaleX, rect.dh * scaleY
  );
  return { data: sampleCtx.getImageData(0, 0, cols, rows).data, rect };
}

function renderOutput(nowMs) {
  const cols = state.cols;
  const rows = Math.max(24, Math.round(cols * (canvas.height / canvas.width)));
  if (!particles || particles.cols !== cols || particles.rows !== rows) initParticles(cols, rows);

  const { data: pxData, rect } = sampleCompToGrid(cols, rows);
  const theme = THEMES[state.theme];
  const { bg, fg, invert } = theme;
  const gradPair = state.gradient ? GRADIENTS[state.gradName] || GRADIENTS.cyber : null;
  const dotRgb = (normX, strength = 1) => {
    let r = fg[0], g = fg[1], b = fg[2];
    if (gradPair) {
      const a = gradPair[0], c = gradPair[1];
      r = a[0] + (c[0] - a[0]) * normX;
      g = a[1] + (c[1] - a[1]) * normX;
      b = a[2] + (c[2] - a[2]) * normX;
    }
    return `rgb(${(bg[0] + (r - bg[0]) * strength) | 0},${(bg[1] + (g - bg[1]) * strength) | 0},${(bg[2] + (b - bg[2]) * strength) | 0})`;
  };

  ctx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cellW = canvas.width / cols, cellH = canvas.height / rows;
  const dotMax = Math.min(cellW, cellH) * 0.53;
  const introT = (nowMs - state.introStart) * 0.001;
  const inIntro = introT < state.introDuration && !state.editingEyes && !state.webcamActive;

  if (inIntro) {
    const pObj = particles;
    for (let r = 0; r < rows; r++) {
      const ty = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const lumVal = pxData[i * 4] / 255;
        const v = Math.pow(Math.max(0, Math.min(1, ((invert ? 1 - lumVal : lumVal) - 0.03) / 0.94)), 1.02);
        const p = Math.max(0, Math.min(1, (introT - 0.55 - pObj.delay[i]) / 1.75));
        const ease = 1 - Math.pow(1 - p, 3);
        const swirl = Math.sin(p * Math.PI) * pObj.swirl[i];
        const drift = (1 - ease) * 18;
        const tx = (c + 0.5) * cellW;
        const px = pObj.startX[i] * (1 - ease) + tx * ease + swirl * 0.55 + Math.sin(introT * 2.2 + pObj.phase[i]) * drift;
        const py = pObj.startY[i] * (1 - ease) + ty * ease + Math.cos(introT * 1.9 + pObj.phase[i]) * drift;
        if (v < 0.06 && ease > 0.72) continue;
        if ((v < 0.06 ? 0.38 * (1 - ease) : v) < 0.06) continue;
        const rad = v < 0.06 ? Math.max(0.8, (1 - ease) * 2.4 * pObj.jitter[i]) : Math.max(0.8, (1.1 + 1.8 * pObj.jitter[i]) * (1 - ease) + (v * dotMax) * ease);
        const b = v < 0.06 ? 0.25 + 0.55 * pObj.sparkle[i] * (1 - ease) : (0.45 + 0.55 * pObj.sparkle[i]) * (1 - ease) + Math.min(1, 0.42 + 2.0 * v) * ease;
        ctx.fillStyle = dotRgb(c / Math.max(1, cols - 1), b);
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (state.mode === "halftone") {
    for (let r = 0; r < rows; r++) {
      const cy = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const lumVal = pxData[(r * cols + c) * 4] / 255;
        const raw = invert ? 1 - lumVal : lumVal;
        const v = Math.pow(Math.max(0, Math.min(1, (raw - 0.03) / 0.94)), 1.04);
        if (v < 0.05) continue;
        const rad = Math.max(0.65, v * dotMax);
        const s = v < 0.26 ? 0.42 + 2.1 * v : 1;
        ctx.fillStyle = dotRgb(c / Math.max(1, cols - 1), s);
        drawDotShape((c + 0.5) * cellW, cy, rad, state.shape);
      }
    }
  } else if (state.mode === "ascii" || state.mode === "namefill") {
    const fontSize = Math.max(7, Math.floor(cellH * 1.18));
    ctx.font = `bold ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const phrase = (state.customText || "DREAM").toUpperCase();
    const maxIdx = ASCII_RAMP.length - 1;
    let charIdx = 0;
    for (let r = 0; r < rows; r++) {
      const cy = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const lumVal = pxData[(r * cols + c) * 4] / 255;
        const raw = invert ? 1 - lumVal : lumVal;
        if (raw < 0.08) continue;
        const nx = c / Math.max(1, cols - 1);
        if (state.mode === "ascii") {
          const idx = Math.min(maxIdx, Math.max(1, Math.round(raw * maxIdx)));
          ctx.fillStyle = dotRgb(nx, 1);
          ctx.fillText(ASCII_RAMP[idx], (c + 0.5) * cellW, cy);
        } else {
          const ch = phrase[(charIdx++) % phrase.length];
          ctx.fillStyle = dotRgb(nx, Math.min(1, Math.pow(raw, 0.92)));
          ctx.fillText(ch, (c + 0.5) * cellW, cy);
        }
      }
    }
  } else if (state.mode === "dither") {
    const buf = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const lv = pxData[i * 4] / 255;
      buf[i] = invert ? 1 - lv : lv;
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const oldP = buf[i];
        const newP = oldP > 0.5 ? 1 : 0;
        const err = oldP - newP;
        if (newP) {
          ctx.fillStyle = dotRgb(x / Math.max(1, cols - 1), 1);
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
        if (x + 1 < cols) buf[i + 1] += err * (7 / 16);
        if (y + 1 < rows) {
          if (x > 0) buf[i + cols - 1] += err * (3 / 16);
          buf[i + cols] += err * (5 / 16);
          if (x + 1 < cols) buf[i + cols + 1] += err * (1 / 16);
        }
      }
    }
  }

  // Optional floating poetic caption / @watermark below the eyes
  if (state.caption && state.caption.trim()) {
    const text = state.caption.trim();
    const isVert = state.aspect === "9:16";
    const capY = isVert ? Math.min(canvas.height - 90, rect.dy + rect.dh + 72) : canvas.height - 32;
    const capSize = isVert ? 26 : 20;
    ctx.save();
    ctx.font = `500 ${capSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = invert ? "rgba(24,22,20,0.82)" : "rgba(242,239,232,0.86)";
    ctx.fillText(text, canvas.width * 0.5, capY);
    ctx.restore();
  }

  // CRT Scanlines overlay
  if (state.scanlines) {
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    for (let y = 0; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 1.6);
  }

  // Before / After Split Slider (clips left half to original photo inside exact fit rect!)
  if (state.compare && !state.editingEyes) {
    const splitX = Math.round(canvas.width * state.splitRatio);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, splitX, canvas.height); ctx.clip();
    ctx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sourceCanvas, 0, 0, WORK_W, WORK_H, rect.dx, rect.dy, rect.dw, rect.dh);
    ctx.restore();
  }

  // Manual eye alignment rings (show FULL brightness original photo clearly while aligning)
  if (state.editingEyes) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(sourceCanvas, 0, 0, WORK_W, WORK_H, rect.dx, rect.dy, rect.dw, rect.dh);
    ctx.restore();
    const scaleX = rect.dw / WORK_W, scaleY = rect.dh / WORK_H;
    state.eyes.forEach((eye, idx) => {
      const isActive = idx === selectedEditEye;
      const ex = rect.dx + eye.cx * scaleX, ey = rect.dy + eye.cy * scaleY;
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(eye.tilt);
      ctx.strokeStyle = isActive ? "#48e5ff" : "rgba(72,229,255,0.45)";
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, eye.halfW * scaleX, eye.halfH * scaleY, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isActive ? "#ff4f5e" : "rgba(255,79,94,0.5)";
      ctx.lineWidth = isActive ? 3 : 1.8;
      ctx.beginPath(); ctx.arc(0, 0, eye.r * scaleX, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = isActive ? "#ff4f5e" : "rgba(255,79,94,0.6)";
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif";
      ctx.fillText(idx === 0 ? "L" : "R", -4, -eye.halfH * scaleY - 8);
      ctx.restore();
    });
  }
}

// Loop
let lastFrame = performance.now(), fpsAcc = 0, fpsCount = 0, fpsLast = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000); lastFrame = nowMs;
  updateAnimator(dt, nowMs);
  composeFrame(nowMs * 0.001);
  renderOutput(nowMs);
  fpsAcc += dt; fpsCount++;
  if (nowMs - fpsLast > 500) {
    fpsLabel.textContent = `${Math.round(fpsCount / Math.max(0.001, fpsAcc))} FPS`;
    fpsAcc = 0; fpsCount = 0; fpsLast = nowMs;
  }
  requestAnimationFrame(loop);
}

// Split Slider Dragging
let draggingSplit = false;
function updateSplitFromClientX(clientX) {
  const rect = canvasFrame.getBoundingClientRect();
  state.splitRatio = Math.max(0.04, Math.min(0.96, (clientX - rect.left) / Math.max(1, rect.width)));
  splitLine.style.left = `${state.splitRatio * 100}%`;
}
splitLine.addEventListener("pointerdown", (e) => { e.stopPropagation(); draggingSplit = true; });
window.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  state.mouseX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
  state.mouseY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
  if (draggingSplit) updateSplitFromClientX(e.clientX);
  if (state.editingEyes && dragIdx >= 0) {
    const pt = canvasToWork(e);
    const eye = state.eyes[dragIdx];
    selectedEditEye = dragIdx;
    const dx = Math.max(60, Math.min(WORK_W - 60, pt.x)) - eye.cx;
    const dy = Math.max(60, Math.min(WORK_H - 60, pt.y)) - eye.cy;
    eye.cx += dx; eye.cy += dy;
    eye.offsetX = 0;
    const c = buildDefaultContours(eye);
    eye.upperPts = c.upper;
    eye.lowerPts = c.lower;
    syncEyeSliders();
  }
});
window.addEventListener("pointerup", () => {
  draggingSplit = false;
  if (dragIdx >= 0) { dragIdx = -1; rebuildBaseGray(); }
});

// Eye Ring Dragging
let dragIdx = -1;
function canvasToWork(ev) {
  const domRect = canvas.getBoundingClientRect();
  const cx = ((ev.clientX - domRect.left) / domRect.width) * canvas.width;
  const cy = ((ev.clientY - domRect.top) / domRect.height) * canvas.height;
  const fit = getFitRect();
  return {
    x: ((cx - fit.dx) / fit.dw) * WORK_W,
    y: ((cy - fit.dy) / fit.dh) * WORK_H,
  };
}
canvas.addEventListener("pointerdown", (ev) => {
  if (!state.editingEyes) return;
  const pt = canvasToWork(ev);
  let best = -1, bestD = 9999;
  state.eyes.forEach((eye, i) => {
    const d = Math.hypot(pt.x - eye.cx, pt.y - eye.cy);
    if (d < eye.halfW && d < bestD) { bestD = d; best = i; }
  });
  dragIdx = best;
});
canvas.addEventListener("wheel", (ev) => {
  if (!state.editingEyes) return;
  ev.preventDefault();
  const pt = canvasToWork(ev);
  const target = Math.hypot(pt.x - state.eyes[1].cx, pt.y - state.eyes[1].cy) < Math.hypot(pt.x - state.eyes[0].cx, pt.y - state.eyes[0].cy) ? state.eyes[1] : state.eyes[0];
  const delta = ev.deltaY < 0 ? 3 : -3;
  target.r = Math.max(22, Math.min(120, target.r + delta));
  target.halfW = Math.max(60, Math.min(260, target.halfW + delta * 2));
  target.halfH = Math.max(24, Math.min(110, target.halfH + delta * 0.7));
}, { passive: false });

// Export generators
let currentExportFilename = "halftone-eyes.html";
let currentExportMime = "text/html";

function openCodeModal(title, desc, content, filename, mime) {
  modalTitle.textContent = title;
  modalDesc.textContent = desc;
  codeOutput.value = content;
  currentExportFilename = filename;
  currentExportMime = mime;
  codeModal.classList.remove("hidden");
}

function buildStandaloneHtml() {
  const dataUrl = baseGrayCanvas.toDataURL("image/jpeg", 0.88);
  const cfg = JSON.stringify({
    eyes: state.eyes, mode: state.mode, shape: state.shape, customText: state.customText,
    cols: state.cols, theme: THEMES[state.theme], scanlines: state.scanlines,
    headMotion: state.headMotion, hairStrands: state.hairStrands, cw: canvas.width, ch: canvas.height,
  });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Halftone Eyes Animation</title>
<style>html,body{margin:0;height:100%;background:#040406;display:flex;align-items:center;justify-content:center;overflow:hidden}canvas{max-width:100vw;max-height:100vh;display:block}</style></head>
<body><canvas id="c" width="${canvas.width}" height="${canvas.height}"></canvas><script>
const CFG=${cfg},IMG_SRC="${dataUrl}",W=1308,H=736,RAMP=" .,:;-=+*#%@";
const canvas=document.getElementById("c"),ctx=canvas.getContext("2d");
const comp=document.createElement("canvas");comp.width=W;comp.height=H;const cc=comp.getContext("2d");
const samp=document.createElement("canvas"),cols=CFG.cols,rows=Math.max(24,Math.round(cols*(CFG.ch/CFG.cw)));samp.width=cols;samp.height=rows;const sc=samp.getContext("2d",{willReadFrequently:true});
const bg=CFG.theme.bg,fg=CFG.theme.fg,img=new Image();let start=performance.now(),gx=0,gy=0,tx=0,ty=0,blink=0,bp="idle",bh=0,si=0,ns=start+3800,nb=start+4800,last=start;
const SEQ=[[0,0,3.3,false],[0.78,-0.04,2.7,false],[-0.78,-0.04,2.8,true],[0,0,3.5,true]];
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000);last=now;const t=now*0.001;
  if(now>=ns){si=(si+1)%SEQ.length;[tx,ty]=SEQ[si];ns=now+SEQ[si][2]*1000;if(SEQ[si][3]&&bp==="idle")bp="closing";}
  gx+=(tx+0.025*Math.sin(t*0.9)-gx)*Math.min(1,dt*2.6);gy+=(ty+0.02*Math.cos(t*0.7)-gy)*Math.min(1,dt*2.6);
  if(now>=nb&&bp==="idle"){bp="closing";nb=now+4500+Math.random()*2400;}
  if(bp==="closing"){blink+=dt*3.8;if(blink>=1){blink=1;bh=now+90;bp="hold";}}else if(bp==="hold"&&now>=bh)bp="opening";else if(bp==="opening"){blink-=dt*2.6;if(blink<=0){blink=0;bp="idle";}}
  cc.fillStyle="#08080a";cc.fillRect(0,0,W,H);cc.drawImage(img,0,0,W,H);
  for(const e of CFG.eyes){const up=e.upperPts,lo=e.lowerPts;if(!up||!lo)continue;const n=Math.min(up.length,lo.length);
    cc.save();cc.beginPath();cc.moveTo(up[0].x,up[0].y);for(let i=1;i<n;i++)cc.lineTo(up[i].x,up[i].y);for(let i=n-2;i>=0;i--)cc.lineTo(lo[i].x,lo[i].y);cc.closePath();cc.clip();
    cc.fillStyle=\`rgb(\${e.sclera|0},\${e.sclera|0},\${e.sclera|0})\`;cc.fillRect(0,0,W,H);
    const dx=gx*e.shiftX,dy=gy*e.shiftY;cc.save();cc.beginPath();cc.arc(e.cx+dx,e.cy+dy,e.r,0,6.283);cc.clip();
    cc.drawImage(img,e.cx-e.r-4,e.cy-e.r-4,(e.r+4)*2,(e.r+4)*2,e.cx+dx-e.r-4,e.cy+dy-e.r-4,(e.r+4)*2,(e.r+4)*2);cc.restore();
    if(blink>0.01){const edge=up.slice(0,n).map((p,i)=>({x:p.x+(lo[i].x-p.x)*blink,y:p.y+(lo[i].y-p.y)*blink}));cc.fillStyle=\`rgb(\${e.lidLum|0},\${e.lidLum|0},\${e.lidLum|0})\`;
    cc.beginPath();cc.moveTo(up[0].x-4,up[0].y-e.halfH);cc.lineTo(up[n-1].x+4,up[n-1].y-e.halfH);for(let i=n-1;i>=0;i--)cc.lineTo(edge[i].x,edge[i].y);cc.closePath();cc.fill();
    cc.strokeStyle="rgba(14,14,16,0.92)";cc.lineWidth=6.5;cc.beginPath();cc.moveTo(edge[0].x,edge[0].y);for(let i=1;i<n;i++)cc.lineTo(edge[i].x,edge[i].y);cc.stroke();}cc.restore();}
  sc.drawImage(comp,0,0,cols,rows);const d=sc.getImageData(0,0,cols,rows).data;
  ctx.fillStyle=\`rgb(\${bg[0]},\${bg[1]},\${bg[2]})\`;ctx.fillRect(0,0,canvas.width,canvas.height);
  const cw=canvas.width/cols,ch=canvas.height/rows,mr=Math.min(cw,ch)*0.53;
  ctx.fillStyle=\`rgb(\${fg[0]},\${fg[1]},\${fg[2]})\`;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const v=Math.pow(Math.max(0,Math.min(1,(d[(r*cols+c)*4]/255-0.03)/0.94)),1.04);if(v<0.05)continue;
    if(CFG.mode==="ascii"){ctx.font=\`bold \${Math.max(7,Math.floor(ch*1.18))}px monospace\`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(RAMP[Math.min(11,Math.max(1,Math.round(v*11)))],(c+0.5)*cw,(r+0.5)*ch);}
    else{ctx.beginPath();ctx.arc((c+0.5)*cw,(r+0.5)*ch,Math.max(0.65,v*mr),0,6.283);ctx.fill();}}
  if(CFG.scanlines){ctx.fillStyle="rgba(0,0,0,0.34)";for(let y=0;y<canvas.height;y+=4)ctx.fillRect(0,y,canvas.width,1.6);}
  requestAnimationFrame(frame);}
img.onload=()=>{start=performance.now();requestAnimationFrame(frame);};img.src=IMG_SRC;
</script></body></html>`;
}

function buildPythonExport() {
  const e0 = state.eyes[0], e1 = state.eyes[1];
  const { bg, fg } = THEMES[state.theme];
  return `"""
Halftone Eyes — Exported Python Preset (OpenCV + NumPy + Pygame)
Generated by Halftone Eyes Studio
Place your cropped 1308x736 eyes image next to this file as 'eyes_source.jpg'
and run: python halftone_eyes_export.py
"""
import math, random, sys, time, cv2, numpy as np, pygame

IMAGE_PATH = "eyes_source.jpg"
BG_COLOR = (${bg.join(", ")})
FG_COLOR = (${fg.join(", ")})
COLS = ${state.cols}
ROWS = ${Math.round(state.cols * (9 / 16))}
GAMMA = ${state.gamma.toFixed(2)}

EYES = [
    {"cx": ${Math.round(e0.cx)}, "cy": ${Math.round(e0.cy)}, "r": ${Math.round(e0.r)}, "half_w": ${Math.round(e0.halfW)}, "half_h": ${Math.round(e0.halfH)}, "shift_x": ${Math.round(e0.shiftX)}},
    {"cx": ${Math.round(e1.cx)}, "cy": ${Math.round(e1.cy)}, "r": ${Math.round(e1.r)}, "half_w": ${Math.round(e1.halfW)}, "half_h": ${Math.round(e1.halfH)}, "shift_x": ${Math.round(e1.shiftX)}},
]

def main():
    img = cv2.imread(IMAGE_PATH)
    if img is None:
        raise FileNotFoundError(f"Save your portrait as {IMAGE_PATH}")
    img = cv2.resize(img, (1308, 736))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    p2, p98 = np.percentile(gray, (2, 98))
    base = np.power(np.clip((gray - p2) / max(1.0, p98 - p2), 0, 1), GAMMA) * 255.0

    pygame.init()
    screen = pygame.display.set_mode((1184, 666))
    pygame.display.set_caption("Halftone Eyes Export")
    clock = pygame.time.Clock()
    t0 = time.time()

    running = True
    while running:
        clock.tick(30)
        for ev in pygame.event.get():
            if ev.type == pygame.QUIT or (ev.type == pygame.KEYDOWN and ev.key == pygame.K_ESCAPE):
                running = False
        t = time.time() - t0
        gaze_x = math.sin(t * 0.85) * 0.72
        frame = base.copy()
        for e in EYES:
            x0, x1 = max(0, e["cx"] - e["half_w"]), min(1308, e["cx"] + e["half_w"])
            y0, y1 = max(0, e["cy"] - e["half_h"]), min(736, e["cy"] + e["half_h"])
            dx = int(gaze_x * e["shift_x"])
            M = np.float32([[1, 0, dx], [0, 1, 0]])
            roi = base[y0:y1, x0:x1]
            frame[y0:y1, x0:x1] = cv2.warpAffine(roi, M, (x1 - x0, y1 - y0), borderMode=cv2.BORDER_REPLICATE)

        small = cv2.resize(frame, (COLS, ROWS), interpolation=cv2.INTER_AREA) / 255.0
        screen.fill(BG_COLOR)
        cw, ch = 1184 / COLS, 666 / ROWS
        mr = min(cw, ch) * 0.53
        for r in range(ROWS):
            cy = int((r + 0.5) * ch)
            for c in range(COLS):
                v = float(small[r, c])
                if v > 0.06:
                    pygame.draw.circle(screen, FG_COLOR, (int((c + 0.5) * cw), cy), max(1, int(v * mr)))
        pygame.display.flip()
    pygame.quit()
    sys.exit(0)

if __name__ == "__main__":
    main()
`;
}

// Recording Video (tries native MP4 H.264 first for Instagram/phones, falls back to WebM)
let recording = false;
function pickVideoMime() {
  const candidates = [
    { mime: "video/mp4;codecs=avc1", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: "video/webm", ext: "webm" };
}

function recordVideo() {
  if (recording) return;
  recording = true;
  if (!state.webcamActive) replayIntro();
  const durMs = (state.recDuration || 8) * 1000;
  const chosen = pickVideoMime();
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: chosen.mime });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    recording = false; recordBadge.classList.add("hidden"); recordVideoBtn.disabled = false;
    const blob = new Blob(chunks, { type: chosen.mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `halftone-eyes-${state.aspect.replace(":", "x")}.${chosen.ext}`;
    a.click();
    showToast(`Saved .${chosen.ext.toUpperCase()} video!`);
  };
  recLabel.textContent = `REC ${chosen.ext.toUpperCase()}`;
  recordBadge.classList.remove("hidden"); recordVideoBtn.disabled = true; recorder.start();
  const endAt = performance.now() + durMs;
  const tick = () => {
    const left = Math.max(0, (endAt - performance.now()) / 1000);
    recTimer.textContent = `${left.toFixed(1)}s`;
    if (left > 0 && recording) requestAnimationFrame(tick);
    else if (recorder.state !== "inactive") recorder.stop();
  };
  tick();
}

// Pure-JS Animated GIF89a Encoder (zero external dependencies, 100% offline/CORS-free)
function encodeGifFrameLZW(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const out = [];
  let bitBuf = 0, bitCnt = 0;
  const writeBits = (code, bits) => {
    bitBuf |= code << bitCnt; bitCnt += bits;
    while (bitCnt >= 8) { out.push(bitBuf & 255); bitBuf >>= 8; bitCnt -= 8; }
  };
  let dict = new Map();
  writeBits(clearCode, codeSize);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    if (dict.has(key)) {
      prefix = dict.get(key);
    } else {
      writeBits(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        writeBits(clearCode, codeSize);
        dict = new Map();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  writeBits(prefix, codeSize);
  writeBits(eoiCode, codeSize);
  if (bitCnt > 0) out.push(bitBuf & 255);
  return out;
}

function buildGifBlob(frames, w, h, delayCs = 10, bgRgb = [4, 4, 6], fgRgb = [242, 239, 232]) {
  const bytes = [];
  const pushStr = (s) => { for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); };
  const push16 = (v) => { bytes.push(v & 255, (v >> 8) & 255); };

  // Build crisp 256-entry palette interpolating bg -> fg (smooth monochrome/theme halftone GIF!)
  pushStr("GIF89a");
  push16(w); push16(h);
  bytes.push(0xF7, 0x00, 0x00); // Global color table flag + 256 colors
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    bytes.push(
      Math.round(bgRgb[0] + (fgRgb[0] - bgRgb[0]) * t),
      Math.round(bgRgb[1] + (fgRgb[1] - bgRgb[1]) * t),
      Math.round(bgRgb[2] + (fgRgb[2] - bgRgb[2]) * t)
    );
  }
  // Netscape loop extension (infinite loop)
  bytes.push(0x21, 0xFF, 0x0B); pushStr("NETSCAPE2.0"); bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  for (const idxArr of frames) {
    bytes.push(0x21, 0xF9, 0x04, 0x04);
    push16(delayCs);
    bytes.push(0x00, 0x00);
    bytes.push(0x2C); push16(0); push16(0); push16(w); push16(h); bytes.push(0x00);
    bytes.push(0x08);
    const lzw = encodeGifFrameLZW(idxArr, 8);
    for (let i = 0; i < lzw.length; i += 255) {
      const chunk = lzw.slice(i, i + 255);
      bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0x00);
  }
  bytes.push(0x3B);
  return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
}

function exportAnimatedGif() {
  if (recording) return;
  recording = true;
  const isVert = state.aspect === "9:16";
  const gw = isVert ? 270 : 480;
  const gh = isVert ? 480 : 270;
  const totalFrames = Math.min(48, Math.max(20, Math.round((state.recDuration || 6) * 5)));
  const off = document.createElement("canvas"); off.width = gw; off.height = gh;
  const oc = off.getContext("2d", { willReadFrequently: true });
  const { bg, fg, invert } = THEMES[state.theme];
  const frames = [];

  recLabel.textContent = "GIF";
  recordBadge.classList.remove("hidden");
  exportGifBtn.disabled = true;

  let captured = 0;
  const timer = setInterval(() => {
    oc.drawImage(canvas, 0, 0, gw, gh);
    const data = oc.getImageData(0, 0, gw, gh).data;
    const idx = new Uint8Array(gw * gh);
    for (let i = 0; i < idx.length; i++) {
      const lum = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
      idx[i] = Math.round(Math.max(0, Math.min(1, invert ? 1 - lum : lum)) * 255);
    }
    frames.push(idx);
    captured++;
    recTimer.textContent = `${captured}/${totalFrames}`;
    if (captured >= totalFrames) {
      clearInterval(timer);
      const blob = buildGifBlob(frames, gw, gh, 10, bg, fg);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `halftone-eyes-${state.aspect.replace(":", "x")}.gif`;
      a.click();
      recording = false;
      recordBadge.classList.add("hidden");
      exportGifBtn.disabled = false;
      showToast("Animated GIF saved!");
    }
  }, 110);
}

// Event bindings
document.querySelectorAll("[data-aspect]").forEach((btn) => btn.addEventListener("click", () => applyAspect(btn.dataset.aspect)));
compareToggleBtn.addEventListener("click", () => {
  state.compare = !state.compare;
  compareToggleBtn.classList.toggle("active", state.compare);
  splitOverlay.classList.toggle("hidden", !state.compare);
});
quickReplayBtn.addEventListener("click", replayIntro);
quickBlinkBtn.addEventListener("click", () => { if (anim.blinkPhase === "idle") anim.blinkPhase = "closing"; });

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => { e.preventDefault(); dropzone.classList.remove("dragover"); const f = e.dataTransfer.files[0]; if (f) loadImageElement(URL.createObjectURL(f), false); });
fileInput.addEventListener("change", (e) => { const f = e.target.files[0]; if (f) loadImageElement(URL.createObjectURL(f), false); });

webcamBtn.addEventListener("click", toggleWebcam);
sampleBtn.addEventListener("click", loadSampleEyes);
rotateBtn.addEventListener("click", rotateSource90);
function syncEyeSliders() {
  const eye = state.eyes[selectedEditEye];
  if (!eye) return;
  eyeRadiusSlider.value = Math.round(eye.r);
  eyeWidthSlider.value = Math.round(eye.halfW);
  eyeHeightSlider.value = Math.round(eye.halfH);
  document.querySelectorAll("[data-edit-eye]").forEach((b) => b.classList.toggle("active", Number(b.dataset.editEye) === selectedEditEye));
}

function rebuildSelectedEyeContours() {
  const eye = state.eyes[selectedEditEye];
  if (!eye) return;
  const c = buildDefaultContours(eye);
  eye.upperPts = c.upper;
  eye.lowerPts = c.lower;
  eye.shiftX = Math.max(20, eye.halfW * 0.34);
  eye.shiftY = Math.max(8, eye.halfH * 0.24);
  eye.offsetX = 0;
}

document.querySelectorAll("[data-edit-eye]").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedEditEye = Number(btn.dataset.editEye);
    syncEyeSliders();
  });
});
eyeRadiusSlider.addEventListener("input", () => {
  state.eyes[selectedEditEye].r = Number(eyeRadiusSlider.value);
});
eyeWidthSlider.addEventListener("input", () => {
  state.eyes[selectedEditEye].halfW = Number(eyeWidthSlider.value);
  rebuildSelectedEyeContours();
});
eyeHeightSlider.addEventListener("input", () => {
  state.eyes[selectedEditEye].halfH = Number(eyeHeightSlider.value);
  rebuildSelectedEyeContours();
});

editEyesBtn.addEventListener("click", () => {
  state.editingEyes = !state.editingEyes;
  overlayHud.classList.toggle("hidden", !state.editingEyes);
  if (state.editingEyes) syncEyeSliders();
});
doneEditBtn.addEventListener("click", () => {
  state.editingEyes = false;
  state.eyesActive = true; // Enable moving eyes once the user finishes positioning them
  overlayHud.classList.add("hidden");
  rebuildBaseGray();
});

modeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn"); if (!btn) return;
  state.mode = btn.dataset.mode;
  syncControlsToState();
});
shapeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".shape-btn"); if (!btn) return;
  state.shape = btn.dataset.shape;
  shapeGrid.querySelectorAll(".shape-btn").forEach((b) => b.classList.toggle("active", b === btn));
});
customTextInput.addEventListener("input", () => { state.customText = customTextInput.value || "DREAM"; });
themeSwatches.addEventListener("click", (e) => {
  const sw = e.target.closest(".swatch"); if (!sw) return;
  state.theme = sw.dataset.theme;
  themeSwatches.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s === sw));
});

colsSlider.addEventListener("input", () => { state.cols = Number(colsSlider.value); colsVal.textContent = String(state.cols); });
sharpSlider.addEventListener("input", () => { state.sharpness = Number(sharpSlider.value); sharpVal.textContent = state.sharpness.toFixed(2); rebuildBaseGray(); });
gammaSlider.addEventListener("input", () => { state.gamma = Number(gammaSlider.value); gammaVal.textContent = state.gamma.toFixed(2); rebuildBaseGray(); });
contrastSlider.addEventListener("input", () => { state.contrast = Number(contrastSlider.value); contrastVal.textContent = state.contrast.toFixed(2); rebuildBaseGray(); });
scanlinesChk.addEventListener("change", () => (state.scanlines = scanlinesChk.checked));

mouseFollowChk.addEventListener("change", () => (state.mouseFollow = mouseFollowChk.checked));
headMotionChk.addEventListener("change", () => (state.headMotion = headMotionChk.checked));
hairStrandsChk.addEventListener("change", () => (state.hairStrands = hairStrandsChk.checked));
replayIntroBtn.addEventListener("click", replayIntro);
blinkBtn.addEventListener("click", () => { if (anim.blinkPhase === "idle") anim.blinkPhase = "closing"; });

recordVideoBtn.addEventListener("click", recordVideo);
pyEnhanceBtn.addEventListener("click", enhanceWithPython);
pyRenderMp4Btn.addEventListener("click", renderStudioMp4Python);
exportGifBtn.addEventListener("click", exportAnimatedGif);
exportPngBtn.addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `halftone-eyes-${state.aspect.replace(":", "x")}.png`;
  a.click();
  showToast("PNG saved!");
});

// New Preset, Gradient, Caption, Speed, Duration & Reset controls
presetGrid.addEventListener("click", (e) => {
  const pill = e.target.closest(".preset-pill");
  if (!pill) return;
  const p = PRESETS[pill.dataset.preset];
  if (!p) return;
  Object.assign(state, p);
  presetGrid.querySelectorAll(".preset-pill").forEach((b) => b.classList.toggle("active", b === pill));
  syncControlsToState();
  rebuildBaseGray();
  showToast(`Applied ${pill.textContent} preset`);
});

gradientChk.addEventListener("change", () => {
  state.gradient = gradientChk.checked;
  gradientPresets.classList.toggle("hidden", !state.gradient);
});
gradientPresets.addEventListener("click", (e) => {
  const chip = e.target.closest(".grad-chip");
  if (!chip) return;
  state.gradName = chip.dataset.grad;
  gradientPresets.querySelectorAll(".grad-chip").forEach((c) => c.classList.toggle("active", c === chip));
});
captionInput.addEventListener("input", () => { state.caption = captionInput.value; });
speedSlider.addEventListener("input", () => {
  state.gazeSpeed = Number(speedSlider.value);
  speedVal.textContent = `${state.gazeSpeed.toFixed(1)}×`;
});
blinkRateSlider.addEventListener("input", () => {
  state.blinkRate = Number(blinkRateSlider.value);
  blinkRateVal.textContent = state.blinkRate < 0.75 ? "Slow" : state.blinkRate > 1.35 ? "Fast" : "Normal";
});
durGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-dur]");
  if (!btn) return;
  state.recDuration = Number(btn.dataset.dur);
  durGrid.querySelectorAll("[data-dur]").forEach((b) => b.classList.toggle("active", b === btn));
  recordVideoBtn.textContent = `Record ${state.recDuration}s Video (MP4 / WebM)`;
});
resetAllBtn.addEventListener("click", () => {
  Object.assign(state, PRESETS.noir, { caption: "", gazeSpeed: 1.0, blinkRate: 1.0, recDuration: 8, mouseFollow: false, headMotion: true, hairStrands: true });
  presetGrid.querySelectorAll(".preset-pill").forEach((b) => b.classList.toggle("active", b.dataset.preset === "noir"));
  mouseFollowChk.checked = false; headMotionChk.checked = true; hairStrandsChk.checked = true;
  syncControlsToState();
  rebuildBaseGray();
  replayIntro();
  showToast("Settings reset to defaults");
});
shareUrlBtn.addEventListener("click", copyPresetLink);
exportHtmlBtn.addEventListener("click", () =>
  openCodeModal("Standalone HTML Code", "Self-contained single HTML file with your image, eye contours, and animation engine embedded.", buildStandaloneHtml(), "halftone-eyes.html", "text/html")
);
exportPyBtn.addEventListener("click", () =>
  openCodeModal("Python Script Export (.py)", "Ready-to-run OpenCV + NumPy + Pygame script pre-filled with your detected eye coordinates and contrast settings.", buildPythonExport(), "halftone_eyes_export.py", "text/x-python")
);

closeModalBtn.addEventListener("click", () => codeModal.classList.add("hidden"));
copyCodeBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(codeOutput.value);
  copyCodeBtn.textContent = "Copied ✓";
  setTimeout(() => (copyCodeBtn.textContent = "Copy Code"), 1500);
});
downloadCodeBtn.addEventListener("click", () => {
  const blob = new Blob([codeOutput.value], { type: currentExportMime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = currentExportFilename;
  a.click();
  showToast(`Downloaded ${currentExportFilename}`);
});

window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
  if (e.code === "Space") {
    e.preventDefault();
    state.mode = MODES[(MODES.indexOf(state.mode) + 1) % MODES.length];
    syncControlsToState();
  } else if (e.key === "r" || e.key === "R") replayIntro();
  else if (e.key === "b" || e.key === "B") { if (anim.blinkPhase === "idle") anim.blinkPhase = "closing"; }
  else if (e.key === "m" || e.key === "M") { state.mouseFollow = !state.mouseFollow; mouseFollowChk.checked = state.mouseFollow; }
});

// Boot with standalone sample_eyes.jpg preset + probe hybrid Python CV engine
applyPresetFromHash();
loadSampleEyes();
checkPythonBackend();
requestAnimationFrame(loop);
