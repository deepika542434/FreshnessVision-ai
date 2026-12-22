import React, { useEffect, useRef, useState } from "react";
import { Copy, Check, Download, Shuffle, RotateCcw } from "lucide-react";
import { SAMPLE_SPECIMENS } from "../data/samples";
import { PYTHON_BLUEPRINTS } from "../data/curriculum";
import type { PreprocessConfig } from "../types/inspection";
import { downloadTextFile } from "../utils/reports";

const DEFAULT_CONFIG: PreprocessConfig = {
  targetSize: 224,
  normalization: "imagenet",
  rotationDeg: 0,
  flipHorizontal: false,
  brightness: 100,
  contrast: 100,
  zoom: 1,
  batchSize: 32,
};

interface ChannelStats {
  mean: [number, number, number];
  std: [number, number, number];
  minVal: number;
  maxVal: number;
}

export const PreprocessingView: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sampleId, setSampleId] = useState(SAMPLE_SPECIMENS[0].id);
  const [config, setConfig] = useState<PreprocessConfig>(DEFAULT_CONFIG);
  const [stats, setStats] = useState<ChannelStats>({
    mean: [0, 0, 0],
    std: [0, 0, 0],
    minVal: 0,
    maxVal: 255,
  });
  const [activeScript, setActiveScript] = useState<"train" | "gradcam" | "flask">(
    "train"
  );
  const [copied, setCopied] = useState(false);

  const selectedSample =
    SAMPLE_SPECIMENS.find((s) => s.id === sampleId) || SAMPLE_SPECIMENS[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = config.targetSize;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.save();
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, size, size);

      ctx.translate(size / 2, size / 2);
      ctx.rotate((config.rotationDeg * Math.PI) / 180);
      ctx.scale(
        config.flipHorizontal ? -config.zoom : config.zoom,
        config.zoom
      );
      ctx.filter = `brightness(${config.brightness}%) contrast(${config.contrast}%)`;
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();

      // Calculate real RGB tensor statistics under selected normalization mode
      const data = ctx.getImageData(0, 0, size, size).data;
      const n = size * size;
      const sum = [0, 0, 0];
      const sumSq = [0, 0, 0];
      let minVal = Infinity;
      let maxVal = -Infinity;

      const scaleVal = (raw: number): number => {
        if (config.normalization === "unit") return raw / 255;
        if (config.normalization === "centered") return raw / 127.5 - 1;
        return raw; // EfficientNet-B0 Keras internal Rescaling expects [0, 255]
      };

      for (let i = 0; i < data.length; i += 4) {
        const vals = [scaleVal(data[i]), scaleVal(data[i + 1]), scaleVal(data[i + 2])];
        for (let c = 0; c < 3; c++) {
          sum[c] += vals[c];
          sumSq[c] += vals[c] * vals[c];
          if (vals[c] < minVal) minVal = vals[c];
          if (vals[c] > maxVal) maxVal = vals[c];
        }
      }

      const mean: [number, number, number] = [
        sum[0] / n,
        sum[1] / n,
        sum[2] / n,
      ];
      const std: [number, number, number] = [
        Math.sqrt(Math.max(0, sumSq[0] / n - mean[0] * mean[0])),
        Math.sqrt(Math.max(0, sumSq[1] / n - mean[1] * mean[1])),
        Math.sqrt(Math.max(0, sumSq[2] / n - mean[2] * mean[2])),
      ];
      setStats({ mean, std, minVal, maxVal });
    };
    img.src = selectedSample.imagePath;
  }, [config, selectedSample.imagePath]);

  const randomizeAugmentation = () => {
    setConfig((prev) => ({
      ...prev,
      rotationDeg: Math.round((Math.random() - 0.5) * 44),
      flipHorizontal: Math.random() > 0.5,
      brightness: Math.round(82 + Math.random() * 36),
      contrast: Math.round(85 + Math.random() * 35),
      zoom: Number((0.92 + Math.random() * 0.28).toFixed(2)),
    }));
  };

  const memoryMb = (
    (config.batchSize * config.targetSize * config.targetSize * 3 * 4) /
    (1024 * 1024)
  ).toFixed(1);

  const scriptMap = {
    train: { name: "train_efficientnet.py", code: PYTHON_BLUEPRINTS.train },
    gradcam: { name: "gradcam.py", code: PYTHON_BLUEPRINTS.gradcam },
    flask: { name: "app.py", code: PYTHON_BLUEPRINTS.flask },
  };

  const activeFile = scriptMap[activeScript];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-slate-500 mb-1.5">
            Objective 2 · Image Preprocessing & Transfer Learning
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Augmentation sandbox & Keras transfer-learning pipeline
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Test resizing, normalization scaling, and real-time geometric/photometric
            augmentations directly on studio specimens, then inspect tensor channel
            statistics and download the Python implementation scripts.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="block text-xs text-slate-500">Batch Shape</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              ({config.batchSize}, {config.targetSize}, {config.targetSize}, 3)
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Float32 Batch</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {memoryMb} MB
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Augmentation Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Controls */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Pipeline parameters
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={randomizeAugmentation}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                Randomize
              </button>
              <button
                type="button"
                onClick={() => setConfig(DEFAULT_CONFIG)}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <label className="block space-y-1.5">
              <span className="text-slate-600 font-medium">Source specimen</span>
              <select
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-2 text-xs text-slate-900"
              >
                {SAMPLE_SPECIMENS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.condition})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-slate-600 font-medium">Target size</span>
                <select
                  value={config.targetSize}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      targetSize: Number(e.target.value) as 224 | 256 | 300,
                    }))
                  }
                  className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-2 text-xs font-mono text-slate-900"
                >
                  <option value={224}>224 × 224 (B0)</option>
                  <option value={256}>256 × 256</option>
                  <option value={300}>300 × 300 (B3)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-slate-600 font-medium">Batch size</span>
                <select
                  value={config.batchSize}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      batchSize: Number(e.target.value) as 16 | 32 | 64,
                    }))
                  }
                  className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-2 text-xs font-mono text-slate-900"
                >
                  <option value={16}>16 images</option>
                  <option value={32}>32 images</option>
                  <option value={64}>64 images</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-slate-600 font-medium">Normalization range</span>
              <select
                value={config.normalization}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    normalization: e.target.value as
                      | "imagenet"
                      | "unit"
                      | "centered",
                  }))
                }
                className="w-full bg-white border border-slate-300 rounded-md px-2.5 py-2 text-xs text-slate-900"
              >
                <option value="imagenet">
                  EfficientNet preprocess_input [0, 255]
                </option>
                <option value="unit">Unit Rescale [0.0, 1.0]</option>
                <option value="centered">Zero-Centered [-1.0, +1.0]</option>
              </select>
            </label>

            <div className="space-y-3 pt-2 border-t border-slate-200">
              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Rotation</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {config.rotationDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={config.rotationDeg}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      rotationDeg: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Zoom factor</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {config.zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.35}
                  step={0.01}
                  value={config.zoom}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, zoom: Number(e.target.value) }))
                  }
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Brightness</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {config.brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={135}
                  value={config.brightness}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      brightness: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-600">Contrast</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {config.contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={145}
                  value={config.contrast}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      contrast: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-slate-900"
                />
              </label>

              <label className="inline-flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.flipHorizontal}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      flipHorizontal: e.target.checked,
                    }))
                  }
                  className="accent-slate-900"
                />
                <span className="text-slate-700">Apply Random Horizontal Flip</span>
              </label>
            </div>
          </div>
        </section>

        {/* Live Preprocessed Tensor Preview */}
        <section className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center gap-2.5">
              <div className="border border-slate-200 bg-slate-100 rounded overflow-hidden">
                <canvas
                  ref={canvasRef}
                  className="w-[240px] h-[240px] object-contain"
                  aria-label="Preprocessed tensor preview"
                />
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Resized tensor output · {config.targetSize}×{config.targetSize}×3
              </span>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Live channel statistics
              </h3>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 font-medium">Channel</th>
                    <th className="py-1.5 font-medium text-right">Mean (μ)</th>
                    <th className="py-1.5 font-medium text-right">Std (σ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {(["Red (R)", "Green (G)", "Blue (B)"] as const).map((label, c) => (
                    <tr key={label}>
                      <td className="py-2 font-sans text-slate-700">{label}</td>
                      <td className="py-2 text-right text-slate-900">
                        {stats.mean[c].toFixed(2)}
                      </td>
                      <td className="py-2 text-right text-slate-700">
                        {stats.std[c].toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-xs font-mono tabular-nums text-slate-600">
                <span>Min: {stats.minVal.toFixed(2)}</span>
                <span>Max: {stats.maxVal.toFixed(2)}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                Keras <code className="font-mono text-slate-700">EfficientNetB0</code>{" "}
                includes an internal <code className="font-mono text-slate-700">Rescaling</code>{" "}
                layer, so passing raw [0, 255] values avoids double-scaling gradients.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Downloadable Python / Keras / Flask Implementation Blueprints */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Executable Python & Keras curriculum blueprints
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Copy or download production reference scripts for local training, Vertex AI,
              and Grad-CAM inspection.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
              {(
                [
                  { id: "train", label: "train_efficientnet.py" },
                  { id: "gradcam", label: "gradcam.py" },
                  { id: "flask", label: "app.py" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveScript(t.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                    activeScript === t.id
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900">
            <span className="text-xs font-mono text-slate-300">
              {activeFile.name}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(activeFile.name, activeFile.code)
                }
                className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download .py
              </button>
            </div>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed text-slate-200 overflow-x-auto max-h-[380px]">
            <code>{activeFile.code}</code>
          </pre>
        </div>
      </section>
    </div>
  );
};
