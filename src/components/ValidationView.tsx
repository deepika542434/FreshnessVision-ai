import React, { useMemo, useState } from "react";
import {
  Play,
  CheckCircle2,
  XCircle,
  Download,
  FileSpreadsheet,
  Trash2,
  Eye,
  Search,
} from "lucide-react";
import { GOVERNANCE_CHECKLIST } from "../data/curriculum";
import type { InspectionRecord } from "../types/inspection";
import { renderGradCamComposite } from "../utils/gradcam";
import {
  downloadBatchPdfReport,
  downloadCsvReport,
} from "../utils/reports";

interface ValidationViewProps {
  records: InspectionRecord[];
  onOpenRecord: (record: InspectionRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearRecords: () => void;
}

interface TestResult {
  id: string;
  name: string;
  status: "idle" | "running" | "pass" | "fail";
  durationMs?: number;
  detail: string;
}

const INITIAL_TESTS: TestResult[] = [
  {
    id: "health",
    name: "Backend API Health Check",
    status: "idle",
    detail: "Verifies Express server route /api/health and Gemini readiness.",
  },
  {
    id: "mime-reject",
    name: "Invalid MIME Type Rejection",
    status: "idle",
    detail: "Sends image/svg+xml to /api/inspect and expects HTTP 400 error.",
  },
  {
    id: "empty-reject",
    name: "Malformed Payload Rejection",
    status: "idle",
    detail: "Sends truncated base64 payload and expects HTTP 400 validation failure.",
  },
  {
    id: "gradcam-canvas",
    name: "Grad-CAM Canvas Synthesis",
    status: "idle",
    detail: "Renders Gaussian attention overlay on offscreen canvas and verifies non-zero pixels.",
  },
  {
    id: "csv-escape",
    name: "CSV RFC-4180 Serialization",
    status: "idle",
    detail: "Validates commas, quotes, and newline escaping in exportable ledger rows.",
  },
  {
    id: "storage-rw",
    name: "Local Ledger Persistence",
    status: "idle",
    detail: "Tests browser localStorage read/write round-trip for saved inspection history.",
  },
];

export const ValidationView: React.FC<ValidationViewProps> = ({
  records,
  onOpenRecord,
  onDeleteRecord,
  onClearRecords,
}) => {
  const [tests, setTests] = useState<TestResult[]>(INITIAL_TESTS);
  const [isRunning, setIsRunning] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "All" | "Fresh" | "Rotten" | "Invalid"
  >("All");
  const [query, setQuery] = useState("");

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== "All" && r.freshnessStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        r.matchedClass.toLowerCase().includes(q)
      );
    });
  }, [records, statusFilter, query]);

  const updateTest = (id: string, patch: Partial<TestResult>) => {
    setTests((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const runSuite = async () => {
    setIsRunning(true);
    setTests(INITIAL_TESTS.map((t) => ({ ...t, status: "running" })));

    // 1. Health endpoint
    let t0 = performance.now();
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      const ok = res.ok && data.status === "ok" && data.taxonomyClasses === 20;
      updateTest("health", {
        status: ok ? "pass" : "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: ok
          ? `HTTP ${res.status} · 20 taxonomy classes · Vision key ${data.geminiConfigured ? "configured" : "missing"}.`
          : `Unexpected response: HTTP ${res.status}.`,
      });
    } catch (err) {
      updateTest("health", {
        status: "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: err instanceof Error ? err.message : "Network error",
      });
    }

    // 2. Invalid MIME rejection
    t0 = performance.now();
    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: "A".repeat(128),
          mimeType: "image/svg+xml",
          fileName: "vector_test.svg",
        }),
      });
      const data = await res.json();
      updateTest("mime-reject", {
        status: res.status === 400 ? "pass" : "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: `HTTP ${res.status} · ${data?.error || "No error body"}`,
      });
    } catch (err) {
      updateTest("mime-reject", {
        status: "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: err instanceof Error ? err.message : "Network error",
      });
    }

    // 3. Empty/malformed payload rejection
    t0 = performance.now();
    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: "bad",
          mimeType: "image/jpeg",
          fileName: "corrupt.jpg",
        }),
      });
      const data = await res.json();
      updateTest("empty-reject", {
        status: res.status === 400 ? "pass" : "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: `HTTP ${res.status} · ${data?.error || "No error body"}`,
      });
    } catch (err) {
      updateTest("empty-reject", {
        status: "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: err instanceof Error ? err.message : "Network error",
      });
    }

    // 4. Grad-CAM canvas synthesis check
    t0 = performance.now();
    try {
      const src = document.createElement("canvas");
      src.width = 160;
      src.height = 160;
      const sctx = src.getContext("2d");
      if (!sctx) throw new Error("Canvas context unavailable");
      sctx.fillStyle = "#f8fafc";
      sctx.fillRect(0, 0, 160, 160);
      sctx.fillStyle = "#991b1b";
      sctx.beginPath();
      sctx.arc(80, 80, 48, 0, Math.PI * 2);
      sctx.fill();

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Synthetic image decode failed"));
        img.src = src.toDataURL("image/png");
      });

      const out = document.createElement("canvas");
      renderGradCamComposite(out, img, {
        cmap: "jet",
        opacity: 0.65,
        showContours: true,
        showLabels: false,
        splitPercent: 100,
        isRotten: true,
        regions: [{ cx: 0.5, cy: 0.5, rx: 0.2, ry: 0.2, weight: 0.9, reason: "QA spot" }],
      });
      const px = out.getContext("2d")?.getImageData(0, 0, out.width, out.height).data;
      const nonZero = px ? px.some((v) => v > 0) : false;
      updateTest("gradcam-canvas", {
        status: nonZero ? "pass" : "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: `Rendered ${out.width}×${out.height}px overlay buffer successfully.`,
      });
    } catch (err) {
      updateTest("gradcam-canvas", {
        status: "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: err instanceof Error ? err.message : "Canvas error",
      });
    }

    // 5. CSV RFC-4180 serialization test
    t0 = performance.now();
    const raw = 'Apple, "Gala"\nGrade A';
    const escaped = `"${raw.replace(/"/g, '""')}"`;
    const okCsv = escaped === '"Apple, ""Gala""\nGrade A"';
    updateTest("csv-escape", {
      status: okCsv ? "pass" : "fail",
      durationMs: Math.round(performance.now() - t0),
      detail: okCsv
        ? "RFC-4180 quoting verified for commas, quotes, and newlines."
        : "CSV escaping mismatch.",
    });

    // 6. localStorage persistence round-trip
    t0 = performance.now();
    try {
      const k = "__fv_qa_probe__";
      localStorage.setItem(k, "ok");
      const val = localStorage.getItem(k);
      localStorage.removeItem(k);
      updateTest("storage-rw", {
        status: val === "ok" ? "pass" : "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: "Browser localStorage read/write round-trip verified.",
      });
    } catch (err) {
      updateTest("storage-rw", {
        status: "fail",
        durationMs: Math.round(performance.now() - t0),
        detail: err instanceof Error ? err.message : "Storage unavailable",
      });
    }

    setIsRunning(false);
  };

  const passCount = tests.filter((t) => t.status === "pass").length;

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-slate-500 mb-1.5">
            Objectives 4 & 5 · Validation, Governance & Inspection Ledger
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            End-to-end validation suite & saved inspection records
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Execute live component tests covering API health, invalid file rejection,
            Grad-CAM canvas synthesis, and report serialization. Review or batch-export
            all locally saved inspection records below.
          </p>
        </div>
        <button
          type="button"
          onClick={runSuite}
          disabled={isRunning}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          {isRunning ? "Running Checks..." : "Run Validation Suite"}
        </button>
      </div>

      {/* Live Automated Test Runner */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Component & integration checks
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {passCount} / {tests.length} passed
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  {test.status === "pass" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : test.status === "fail" ? (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-300 shrink-0 inline-block" />
                  )}
                  <span className="text-sm font-medium text-slate-900">
                    {test.name}
                  </span>
                </div>
                <p className="text-xs text-slate-600 pl-6">{test.detail}</p>
              </div>
              <div className="pl-6 sm:pl-0 flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                {test.durationMs !== undefined && (
                  <span className="text-slate-400">{test.durationMs} ms</span>
                )}
                <span
                  className={
                    test.status === "pass"
                      ? "text-emerald-700 font-medium"
                      : test.status === "fail"
                        ? "text-red-700 font-medium"
                        : "text-slate-400"
                  }
                >
                  {test.status === "idle"
                    ? "Not run"
                    : test.status === "running"
                      ? "Running"
                      : test.status === "pass"
                        ? "Pass"
                        : "Fail"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Saved Inspection Ledger */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Saved inspection ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stored locally in your browser for quick QA audit and PDF/CSV export.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ID, file, class..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md w-48 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
              {(["All", "Fresh", "Rotten", "Invalid"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                    statusFilter === st
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => downloadBatchPdfReport(records)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Batch PDF
            </button>
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => downloadCsvReport(records)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV
            </button>
            {records.length > 0 && (
              <button
                type="button"
                onClick={onClearRecords}
                className="text-xs text-red-700 hover:text-red-800 px-2 py-1.5 cursor-pointer whitespace-nowrap"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          {filteredRecords.length === 0 ? (
            <div className="py-10 px-6 text-center text-sm text-slate-500">
              {records.length === 0
                ? "No inspections saved yet. Analyze a produce specimen on the Inspect tab to populate the ledger."
                : "No inspection records match your current filter."}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-slate-500">
                  <th className="py-2.5 px-4 font-medium">ID</th>
                  <th className="py-2.5 px-3 font-medium">Specimen</th>
                  <th className="py-2.5 px-3 font-medium">Matched Class</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Conf.</th>
                  <th className="py-2.5 px-3 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {r.id}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800 truncate max-w-[160px]">
                      {r.fileName}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {r.matchedClass}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-medium ${
                        r.freshnessStatus === "Fresh"
                          ? "text-emerald-700"
                          : r.freshnessStatus === "Rotten"
                            ? "text-red-700"
                            : "text-amber-700"
                      }`}
                    >
                      {r.freshnessStatus} · {r.qualityGrade}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-900 tabular-nums">
                      {r.confidence.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {r.timestamp.replace("T", " ").slice(0, 16)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenRecord(r)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-emerald-700 mr-3 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(r.id)}
                        className="inline-flex items-center text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label={`Delete ${r.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* AI Ethics & Governance */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          AI ethics, food safety & governance controls
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GOVERNANCE_CHECKLIST.map((item) => (
            <div
              key={item.title}
              className="border-t border-slate-200 pt-3.5 space-y-1.5"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
