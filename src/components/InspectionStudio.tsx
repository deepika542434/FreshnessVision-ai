import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  Layers,
  Image as ImageIcon,
  ShieldAlert,
} from "lucide-react";
import { SAMPLE_SPECIMENS } from "../data/samples";
import type {
  ColormapName,
  InspectionRecord,
  InspectionResult,
  SampleSpecimen,
} from "../types/inspection";
import {
  getColormapGradientCss,
  renderGradCamComposite,
} from "../utils/gradcam";
import {
  downloadCsvReport,
  downloadSinglePdfReport,
} from "../utils/reports";

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 7.5 * 1024 * 1024;

interface InspectionStudioProps {
  records: InspectionRecord[];
  onSaveRecord: (record: InspectionRecord) => void;
  activeRecord: InspectionRecord | null;
  onSelectRecord: (record: InspectionRecord | null) => void;
}

function createCompactThumbnail(
  img: HTMLImageElement,
  maxEdge = 420
): string {
  const canvas = document.createElement("canvas");
  const w = img.naturalWidth || 420;
  const h = img.naturalHeight || 420;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function imageToBase64(
  img: HTMLImageElement
): { base64: string; mimeType: "image/jpeg" } {
  const canvas = document.createElement("canvas");
  const maxEdge = 1024;
  const w = img.naturalWidth || 640;
  const h = img.naturalHeight || 640;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return { base64: "", mimeType: "image/jpeg" };
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  return { base64: dataUrl.split(",")[1] || "", mimeType: "image/jpeg" };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file."));
    img.src = src;
  });
}

export const InspectionStudio: React.FC<InspectionStudioProps> = ({
  records,
  onSaveRecord,
  activeRecord,
  onSelectRecord,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  const [previewSrc, setPreviewSrc] = useState<string>(
    activeRecord?.thumbnailDataUrl || SAMPLE_SPECIMENS[1].imagePath
  );
  const [currentFileName, setCurrentFileName] = useState<string>(
    activeRecord?.fileName || "sample_rotten_apple.jpg"
  );
  const [currentMime, setCurrentMime] = useState<string>(
    activeRecord?.mimeType || "image/jpeg"
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  // Grad-CAM display controls
  const [viewMode, setViewMode] = useState<"overlay" | "split" | "original">(
    "overlay"
  );
  const [colormap, setColormap] = useState<ColormapName>("jet");
  const [opacity, setOpacity] = useState<number>(0.62);
  const [showContours, setShowContours] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [splitPercent, setSplitPercent] = useState<number>(52);

  // Keep preview synced if user selects a historical record from Validation ledger
  useEffect(() => {
    if (activeRecord?.thumbnailDataUrl) {
      setPreviewSrc(activeRecord.thumbnailDataUrl);
      setCurrentFileName(activeRecord.fileName);
      setCurrentMime(activeRecord.mimeType);
    }
  }, [activeRecord?.id, activeRecord?.thumbnailDataUrl, activeRecord?.fileName, activeRecord?.mimeType]);

  const redrawCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !previewSrc) return;
    try {
      let img = loadedImgRef.current;
      if (!img || img.getAttribute("data-src") !== previewSrc) {
        img = await loadImageElement(previewSrc);
        img.setAttribute("data-src", previewSrc);
        loadedImgRef.current = img;
      }
      const effectiveSplit =
        viewMode === "original" ? 0 : viewMode === "overlay" ? 100 : splitPercent;
      renderGradCamComposite(canvas, img, {
        cmap: colormap,
        opacity,
        showContours,
        showLabels,
        splitPercent: effectiveSplit,
        isRotten: activeRecord?.freshnessStatus === "Rotten",
        regions: activeRecord?.attentionRegions ?? [],
      });
    } catch {
      // Leave canvas clean if image failed to load
    }
  }, [
    previewSrc,
    viewMode,
    splitPercent,
    colormap,
    opacity,
    showContours,
    showLabels,
    activeRecord,
  ]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  const runInspection = useCallback(
    async (src: string, fileName: string, mimeType: string) => {
      setIsAnalyzing(true);
      setErrorMsg(null);
      try {
        const img = await loadImageElement(src);
        loadedImgRef.current = img;
        img.setAttribute("data-src", src);

        const { base64 } = imageToBase64(img);
        if (!base64) {
          throw new Error("Unable to encode specimen image for analysis.");
        }

        const response = await fetch("/api/inspect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: ACCEPTED_TYPES.has(mimeType) ? mimeType : "image/jpeg",
            fileName,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `Request failed (${response.status}).`);
        }

        const result = payload as InspectionResult;
        const thumbnailDataUrl = createCompactThumbnail(img, 420);

        // Render Grad-CAM snapshot for PDF export embedding
        const offCanvas = document.createElement("canvas");
        renderGradCamComposite(offCanvas, img, {
          cmap: colormap,
          opacity,
          showContours: true,
          showLabels: true,
          splitPercent: 100,
          isRotten: result.freshnessStatus === "Rotten",
          regions: result.attentionRegions,
        });
        const gradCamDataUrl = offCanvas.toDataURL("image/jpeg", 0.84);

        const saved: InspectionRecord = {
          ...result,
          thumbnailDataUrl,
          gradCamDataUrl,
        };
        onSelectRecord(saved);
        onSaveRecord(saved);
        if (viewMode === "original") setViewMode("overlay");
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Inspection failed. Please retry with another image."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [colormap, opacity, onSaveRecord, onSelectRecord, viewMode]
  );

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);

    if (!ACCEPTED_TYPES.has(file.type)) {
      setErrorMsg(
        `Unsupported format "${file.type || file.name.split(".").pop()}". Upload JPEG (.jpg), PNG (.png), or WebP (.webp).`
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(
        `File size ${(file.size / (1024 * 1024)).toFixed(1)} MB exceeds the 7.5 MB upload limit.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setPreviewSrc(dataUrl);
      setCurrentFileName(file.name);
      setCurrentMime(file.type);
      void runInspection(dataUrl, file.name, file.type);
    };
    reader.onerror = () => {
      setErrorMsg("Failed to read local file. Please select another image.");
    };
    reader.readAsDataURL(file);
  };

  const handleSampleClick = (sample: SampleSpecimen) => {
    const fileName = `${sample.id}.jpg`;
    setPreviewSrc(sample.imagePath);
    setCurrentFileName(fileName);
    setCurrentMime("image/jpeg");
    setErrorMsg(null);
    void runInspection(sample.imagePath, fileName, "image/jpeg");
  };

  const handleSaveCompositePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `gradcam-${activeRecord?.id || "specimen"}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadPdf = () => {
    if (!activeRecord) return;
    const canvasSnapshot = canvasRef.current?.toDataURL("image/jpeg", 0.88);
    downloadSinglePdfReport(
      activeRecord,
      activeRecord.thumbnailDataUrl || previewSrc,
      canvasSnapshot || activeRecord.gradCamDataUrl
    );
  };

  const freshStatusTone =
    activeRecord?.freshnessStatus === "Fresh"
      ? "text-emerald-700"
      : activeRecord?.freshnessStatus === "Rotten"
        ? "text-red-700"
        : "text-amber-700";

  return (
    <div className="space-y-8">
      {/* Intro heading row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-slate-500 mb-1.5">
            Objective 4 · Live Inspection & Explainability
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
            Food freshness inspection workbench
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Upload a fruit or vegetable photograph or choose a studio specimen below to
            classify freshness across the 20-class produce taxonomy, inspect Grad-CAM
            attention regions, and export PDF or CSV inspection reports.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="block text-xs text-slate-500">Taxonomy</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              20 classes
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Saved Logs</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {records.length} records
            </span>
          </div>
        </div>
      </div>

      {/* Asymmetric Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Control Column */}
        <section className="lg:col-span-4 space-y-6">
          {/* Upload Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-lg border border-dashed p-5 transition-colors ${
              isDragging
                ? "border-emerald-600 bg-emerald-50/50"
                : "border-slate-300 bg-white hover:border-slate-400"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-2.5 text-slate-900 font-medium text-sm">
                <Upload className="w-4 h-4 text-slate-600" />
                <span>Upload specimen image</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                Drop a photograph here or browse from disk. Accepts JPEG, PNG, or
                WebP up to 7.5 MB. Non-produce and invalid files are flagged cleanly.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Choose Image
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runInspection(previewSrc, currentFileName, currentMime)
                  }
                  disabled={isAnalyzing || !previewSrc}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
                  />
                  {isAnalyzing ? "Inspecting..." : "Analyze Active"}
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Studio Sample Specimens */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Studio reference specimens
              </h2>
              <span className="text-xs text-slate-500">Click to inspect</span>
            </div>
            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {SAMPLE_SPECIMENS.map((sample) => {
                const isSelected = previewSrc === sample.imagePath;
                const failed = failedThumbs[sample.id];
                return (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleSampleClick(sample)}
                    className={`w-full flex items-center gap-3.5 py-3 px-2 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      isSelected ? "bg-slate-100" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="w-12 h-12 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center">
                      {!failed ? (
                        <img
                          src={sample.imagePath}
                          alt={sample.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbs((prev) => ({
                              ...prev,
                              [sample.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {sample.title}
                        </span>
                        <span
                          className={`text-xs font-mono shrink-0 ${
                            sample.condition === "Fresh"
                              ? "text-emerald-700"
                              : "text-red-700"
                          }`}
                        >
                          {sample.condition}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {sample.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Export Actions */}
          <div className="space-y-2.5 pt-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Inspection report exports
            </h2>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={!activeRecord}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Certificate PDF
              </button>
              <button
                type="button"
                onClick={() => downloadCsvReport(records)}
                disabled={records.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Ledger CSV ({records.length})
              </button>
            </div>
          </div>
        </section>

        {/* Right Dominant Viewport Stage */}
        <section className="lg:col-span-8 space-y-6">
          {/* Grad-CAM Canvas Panel */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Compact Canvas Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                {(
                  [
                    { id: "overlay", label: "Overlay" },
                    { id: "split", label: "Split Compare" },
                    { id: "original", label: "Original" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      viewMode === mode.id
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <label className="inline-flex items-center gap-2 whitespace-nowrap">
                  <span>Ramp</span>
                  <select
                    value={colormap}
                    onChange={(e) => setColormap(e.target.value as ColormapName)}
                    className="bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  >
                    <option value="jet">Jet</option>
                    <option value="viridis">Viridis</option>
                    <option value="inferno">Inferno</option>
                    <option value="thermal">Thermal</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setShowContours((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-xs transition-colors whitespace-nowrap cursor-pointer ${
                    showContours
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  Contours
                </button>

                <button
                  type="button"
                  onClick={handleSaveCompositePng}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
            </div>

            {/* Canvas Stage */}
            <div className="relative bg-slate-950/95 flex items-center justify-center min-h-[360px] max-h-[520px] p-4">
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[480px] rounded-sm object-contain cursor-crosshair"
                aria-label="Specimen inspection view with Grad-CAM attention overlay"
              />
              {isAnalyzing && (
                <div className="absolute inset-0 bg-slate-950/60 flex flex-col items-center justify-center gap-2 text-white">
                  <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                  <p className="text-sm font-medium">
                    Running freshness classification & attention mapping
                  </p>
                  <p className="text-xs text-slate-300 font-mono">
                    {currentFileName}
                  </p>
                </div>
              )}
            </div>

            {/* Opacity + Split Controls & Scientific Color Legend */}
            <div className="px-4 py-3 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
                <label className="inline-flex items-center gap-2.5">
                  <span className="whitespace-nowrap">Opacity</span>
                  <input
                    type="range"
                    min={0.15}
                    max={0.92}
                    step={0.05}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-24 accent-slate-900"
                  />
                  <span className="font-mono tabular-nums w-9 text-right text-slate-800">
                    {Math.round(opacity * 100)}%
                  </span>
                </label>

                {viewMode === "split" && (
                  <label className="inline-flex items-center gap-2.5">
                    <span className="whitespace-nowrap">Split</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPercent}
                      onChange={(e) => setSplitPercent(Number(e.target.value))}
                      className="w-24 accent-emerald-700"
                    />
                    <span className="font-mono tabular-nums w-9 text-right text-slate-800">
                      {splitPercent}%
                    </span>
                  </label>
                )}

                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={(e) => setShowLabels(e.target.checked)}
                    className="accent-slate-900"
                  />
                  <span>Labels</span>
                </label>
              </div>

              {/* Color scale legend */}
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                <span>Low</span>
                <div
                  className="w-28 h-2.5 rounded-sm border border-slate-200"
                  style={{ background: getColormapGradientCss(colormap) }}
                  aria-label="Grad-CAM activation intensity legend"
                />
                <span>High</span>
              </div>
            </div>
          </div>

          {/* Result Telemetry & Detailed Analysis */}
          {!activeRecord ? (
            <div className="py-10 px-6 bg-white border border-slate-200 rounded-lg text-center space-y-3">
              <Eye className="w-5 h-5 text-slate-400 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900">
                Ready to inspect specimen
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Click <strong>Analyze Active</strong> to run the loaded decaying apple
                specimen, select any reference sample on the left, or upload your own
                produce photo.
              </p>
              <button
                type="button"
                onClick={() =>
                  void runInspection(previewSrc, currentFileName, currentMime)
                }
                disabled={isAnalyzing}
                className="mt-1 px-5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Analyze Active Specimen
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Verdict Header */}
              <div className="border-b border-slate-200 pb-5 grid grid-cols-1 sm:grid-cols-4 gap-5 items-baseline">
                <div className="sm:col-span-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-500 mb-1">
                    <span>{activeRecord.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.latencyMs} ms</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeRecord.inCoreTaxonomy ? "20-class core" : "Extended produce"}
                    </span>
                  </div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    {activeRecord.matchedClass}
                  </h2>
                  <p
                    className={`mt-1 inline-flex items-center gap-1.5 text-sm font-medium ${freshStatusTone}`}
                  >
                    {activeRecord.freshnessStatus === "Fresh" ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : activeRecord.freshnessStatus === "Rotten" ? (
                      <XCircle className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    <span>
                      {activeRecord.freshnessStatus} — {activeRecord.qualityGrade}
                    </span>
                  </p>
                </div>

                <div>
                  <span className="block text-xs text-slate-500">Confidence</span>
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {activeRecord.confidence.toFixed(1)}%
                  </span>
                </div>

                <div>
                  <span className="block text-xs text-slate-500">Shelf Life</span>
                  <span className="text-sm font-medium text-slate-900">
                    {activeRecord.estimatedShelfLife}
                  </span>
                </div>
              </div>

              {/* Two-column Assessment & Probabilities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Summary & Defect Notes */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                      Inspector summary
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {activeRecord.inspectorSummary}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                      Storage & handling action
                    </h3>
                    <p className="text-sm text-slate-700">
                      {activeRecord.storageRecommendation}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                      Visible surface indicators
                    </h3>
                    <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
                      {activeRecord.defects.length > 0 ? (
                        activeRecord.defects.map((defect, i) => (
                          <li key={i}>{defect}</li>
                        ))
                      ) : (
                        <li>None detected on visible exterior</li>
                      )}
                    </ul>
                  </div>

                  {activeRecord.ethicalCaution && (
                    <div className="pt-3 border-t border-slate-200 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
                      <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{activeRecord.ethicalCaution}</span>
                    </div>
                  )}
                </div>

                {/* Top-5 Class Probabilities & Attention Table */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      Top-5 class probabilities
                    </h3>
                    <div className="space-y-2.5">
                      {activeRecord.topPredictions.map((pred, i) => (
                        <div key={`${pred.label}-${i}`} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800 truncate pr-3">
                              {pred.label}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 shrink-0">
                              {pred.probability.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-200 rounded-sm overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                i === 0
                                  ? activeRecord.freshnessStatus === "Rotten"
                                    ? "bg-red-600"
                                    : activeRecord.freshnessStatus === "Fresh"
                                      ? "bg-emerald-600"
                                      : "bg-amber-600"
                                  : "bg-slate-400"
                              }`}
                              style={{
                                width: `${Math.max(2, Math.min(100, pred.probability))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {activeRecord.attentionRegions.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 mb-2">
                        Grad-CAM focal regions
                      </h3>
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-slate-500">
                            <th className="py-1.5 font-medium w-8">#</th>
                            <th className="py-1.5 font-medium">Visual Cue</th>
                            <th className="py-1.5 font-medium text-right w-16">
                              Weight
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeRecord.attentionRegions.map((reg, idx) => (
                            <tr key={idx}>
                              <td className="py-2 font-mono text-slate-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2 text-slate-700">
                                {reg.reason}
                              </td>
                              <td className="py-2 font-mono text-right text-slate-900 tabular-nums">
                                {Math.round(reg.weight * 100)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-[11px] text-slate-400">
                        Overlay combines localized attention regions with pixel-level
                        surface contrast saliency on the uploaded image.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
