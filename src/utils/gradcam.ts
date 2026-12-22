import type { AttentionRegion, ColormapName } from "../types/inspection";

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function sampleColor(t: number, cmap: ColormapName): [number, number, number] {
  const x = clamp01(t);

  if (cmap === "jet") {
    const r = clamp01(1.5 - Math.abs(4 * x - 3));
    const g = clamp01(1.5 - Math.abs(4 * x - 2));
    const b = clamp01(1.5 - Math.abs(4 * x - 1));
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  if (cmap === "viridis") {
    const stops: [number, number, number][] = [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37],
    ];
    return lerpStops(stops, x);
  }

  if (cmap === "inferno") {
    const stops: [number, number, number][] = [
      [0, 0, 4],
      [87, 16, 110],
      [188, 55, 84],
      [249, 142, 9],
      [252, 255, 164],
    ];
    return lerpStops(stops, x);
  }

  // thermal
  const stops: [number, number, number][] = [
    [16, 24, 64],
    [120, 28, 129],
    [220, 38, 38],
    [245, 158, 11],
    [255, 251, 235],
  ];
  return lerpStops(stops, x);
}

function lerpStops(
  stops: [number, number, number][],
  t: number
): [number, number, number] {
  const scaled = clamp01(t) * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * frac),
    Math.round(a[1] + (b[1] - a[1]) * frac),
    Math.round(a[2] + (b[2] - a[2]) * frac),
  ];
}

export interface GradCamRenderOptions {
  cmap: ColormapName;
  opacity: number;
  showContours: boolean;
  showLabels: boolean;
  splitPercent: number; // 0 = full original, 100 = full heatmap overlay
  isRotten: boolean;
  regions: AttentionRegion[];
}

export function renderGradCamComposite(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  options: GradCamRenderOptions
): void {
  const width = 560;
  const aspect = img.naturalHeight && img.naturalWidth
    ? img.naturalHeight / img.naturalWidth
    : 1;
  const height = Math.round(Math.max(360, Math.min(560, width * aspect)));

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Draw crisp original specimen
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  if (options.regions.length === 0 || options.splitPercent <= 0) {
    return;
  }

  // Compute low-resolution saliency field (84x84 -> smooth bilinear upscale)
  // Fuses model-predicted focal regions with local image color/texture variance
  const gridW = 84;
  const gridH = Math.round((gridW * height) / width);

  const probe = document.createElement("canvas");
  probe.width = gridW;
  probe.height = gridH;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return;
  pCtx.drawImage(img, 0, 0, gridW, gridH);
  const srcData = pCtx.getImageData(0, 0, gridW, gridH).data;

  // Compute simple mean background luminance from border pixels to suppress flat backdrop
  let bgR = 0, bgG = 0, bgB = 0, bgN = 0;
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      if (x < 3 || y < 3 || x >= gridW - 3 || y >= gridH - 3) {
        const i = (y * gridW + x) * 4;
        bgR += srcData[i];
        bgG += srcData[i + 1];
        bgB += srcData[i + 2];
        bgN++;
      }
    }
  }
  bgR /= Math.max(1, bgN);
  bgG /= Math.max(1, bgN);
  bgB /= Math.max(1, bgN);

  const rawField = new Float32Array(gridW * gridH);
  let maxVal = 0.0001;

  for (let y = 0; y < gridH; y++) {
    const ny = y / (gridH - 1);
    for (let x = 0; x < gridW; x++) {
      const nx = x / (gridW - 1);
      const i = (y * gridW + x) * 4;
      const r = srcData[i];
      const g = srcData[i + 1];
      const b = srcData[i + 2];

      // Foreground deviation from border backdrop (0..1)
      const distBg =
        Math.hypot(r - bgR, g - bgG, b - bgB) / 260;
      const fgGate = clamp01((distBg - 0.08) * 3.2);

      // Local edge/texture contrast
      let texture = 0;
      if (x > 0 && x < gridW - 1 && y > 0 && y < gridH - 1) {
        const il = i - 4;
        const ir = i + 4;
        const iu = i - gridW * 4;
        const id = i + gridW * 4;
        const gx = Math.abs(srcData[ir] - srcData[il]) + Math.abs(srcData[ir + 1] - srcData[il + 1]);
        const gy = Math.abs(srcData[id] - srcData[iu]) + Math.abs(srcData[id + 1] - srcData[iu + 1]);
        texture = clamp01((gx + gy) / 280);
      }

      // Brown/dark spoilage cue amplification when item is Rotten
      const darkness = 1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const lowSat = 1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      const defectCue = options.isRotten
        ? clamp01(darkness * 0.65 + texture * 0.45 + (lowSat > 0.65 ? 0.25 : 0))
        : clamp01(0.45 + (1 - darkness) * 0.25 + texture * 0.25);

      // Gaussian sum from model-localized attention regions
      let cam = 0;
      for (const reg of options.regions) {
        const dx = (nx - reg.cx) / Math.max(0.05, reg.rx);
        const dy = (ny - reg.cy) / Math.max(0.05, reg.ry);
        const gauss = Math.exp(-0.5 * (dx * dx + dy * dy));
        cam += gauss * reg.weight;
      }

      const val = cam * (0.35 + 0.65 * fgGate) * (0.55 + 0.45 * defectCue);
      rawField[y * gridW + x] = val;
      if (val > maxVal) maxVal = val;
    }
  }

  // Paint colored heatmap to low-res offscreen canvas
  const heatCanvas = document.createElement("canvas");
  heatCanvas.width = gridW;
  heatCanvas.height = gridH;
  const hCtx = heatCanvas.getContext("2d");
  if (!hCtx) return;

  const hImg = hCtx.createImageData(gridW, gridH);
  for (let i = 0; i < gridW * gridH; i++) {
    const norm = clamp01(rawField[i] / maxVal);
    // Smooth threshold so cold background stays transparent
    const alphaCurve = norm < 0.14 ? 0 : Math.pow((norm - 0.14) / 0.86, 0.9);
    const [r, g, b] = sampleColor(norm, options.cmap);
    const p = i * 4;
    hImg.data[p] = r;
    hImg.data[p + 1] = g;
    hImg.data[p + 2] = b;
    hImg.data[p + 3] = Math.round(alphaCurve * options.opacity * 255);
  }
  hCtx.putImageData(hImg, 0, 0);

  // Clip heatmap region by split-comparison slider
  const splitX = Math.round((clamp01(options.splitPercent / 100)) * width);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, splitX, height);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(heatCanvas, 0, 0, width, height);

  // Optional contour ellipses + subtle index markers
  if (options.showContours) {
    for (const reg of options.regions) {
      const x = reg.cx * width;
      const y = reg.cy * height;
      const rx = reg.rx * width * 0.82;
      const ry = reg.ry * height * 0.82;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle =
        reg.weight >= 0.72
          ? "rgba(255, 255, 255, 0.92)"
          : "rgba(255, 255, 255, 0.58)";
      ctx.lineWidth = reg.weight >= 0.72 ? 1.75 : 1.1;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (options.showLabels) {
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    options.regions.slice(0, 4).forEach((reg, idx) => {
      const x = Math.max(24, Math.min(width - 140, reg.cx * width));
      const y = Math.max(24, Math.min(height - 16, reg.cy * height - reg.ry * height * 0.55));
      const text = `${idx + 1}. ${Math.round(reg.weight * 100)}%`;
      const tw = ctx.measureText(text).width + 12;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.fillRect(x - 6, y - 13, tw, 18);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(text, x, y);
    });
  }

  ctx.restore();

  // Draw crisp vertical divider handle when split mode is active (between 1% and 99%)
  if (options.splitPercent > 2 && options.splitPercent < 98) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, height);
    ctx.stroke();
    ctx.restore();
  }
}

export function getColormapGradientCss(cmap: ColormapName): string {
  const stops: string[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const [r, g, b] = sampleColor(t, cmap);
    stops.push(`rgb(${r},${g},${b}) ${Math.round(t * 100)}%`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
