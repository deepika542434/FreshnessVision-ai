import { useEffect, useState, useCallback, useRef } from "react";
import { Menu, X } from "lucide-react";
import { InspectionStudio } from "./components/InspectionStudio";
import { ArchitectureView } from "./components/ArchitectureView";
import { PreprocessingView } from "./components/PreprocessingView";
import { TrainingView } from "./components/TrainingView";
import { ValidationView } from "./components/ValidationView";
import type { ActiveTab, InspectionRecord } from "./types/inspection";
import {
  downloadBatchPdfReport,
  downloadCsvReport,
  downloadSinglePdfReport,
} from "./utils/reports";

const STORAGE_KEY = "freshvision_inspection_records_v1";

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: "inspect", label: "Inspect" },
  { id: "architecture", label: "Architecture" },
  { id: "preprocessing", label: "Preprocessing" },
  { id: "training", label: "Training" },
  { id: "validation", label: "Validation" },
];

function loadSavedRecords(): InspectionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InspectionRecord[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("inspect");
  const [records, setRecords] = useState<InspectionRecord[]>(() =>
    loadSavedRecords()
  );
  const [activeRecord, setActiveRecord] = useState<InspectionRecord | null>(
    null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Persist records cleanly (cap at 30 items to avoid localStorage quota pressure)
  useEffect(() => {
    try {
      const compact = records.slice(0, 30);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // If quota is tight, strip gradCamDataUrl from older entries
      try {
        const trimmed = records.slice(0, 15).map((r, i) =>
          i > 3 ? { ...r, gradCamDataUrl: undefined } : r
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore storage errors gracefully
      }
    }
  }, [records]);

  // Close export menu on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleSaveRecord = useCallback((record: InspectionRecord) => {
    setRecords((prev) => [
      record,
      ...prev.filter((item) => item.id !== record.id),
    ]);
  }, []);

  const handleDeleteRecord = useCallback(
    (id: string) => {
      setRecords((prev) => prev.filter((item) => item.id !== id));
      setActiveRecord((cur) => (cur?.id === id ? null : cur));
    },
    []
  );

  const handleClearRecords = useCallback(() => {
    setRecords([]);
    setActiveRecord(null);
  }, []);

  const handleOpenRecord = useCallback((record: InspectionRecord) => {
    setActiveRecord(record);
    setActiveTab("inspect");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate("inspect")}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            FreshVision AI
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? "text-slate-900 border-emerald-700"
                      : "text-slate-500 border-transparent hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => {
                  if (records.length === 0 && !activeRecord) {
                    handleNavigate("inspect");
                  } else {
                    setExportOpen((v) => !v);
                  }
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Export Report
              </button>
              {exportOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-md shadow-lg py-1.5 z-40">
                  <button
                    type="button"
                    disabled={!activeRecord}
                    onClick={() => {
                      if (activeRecord) downloadSinglePdfReport(activeRecord);
                      setExportOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-800 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Active Certificate PDF
                  </button>
                  <button
                    type="button"
                    disabled={records.length === 0}
                    onClick={() => {
                      downloadBatchPdfReport(records);
                      setExportOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-800 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Batch Ledger PDF ({records.length})
                  </button>
                  <button
                    type="button"
                    disabled={records.length === 0}
                    onClick={() => {
                      downloadCsvReport(records);
                      setExportOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-800 hover:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Export Ledger CSV ({records.length})
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-slate-700 hover:text-slate-900 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-slate-200 bg-white px-6 py-3 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`text-left py-2 text-sm font-medium cursor-pointer ${
                  activeTab === item.id
                    ? "text-emerald-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-8 sm:py-10">
        {activeTab === "inspect" && (
          <InspectionStudio
            records={records}
            onSaveRecord={handleSaveRecord}
            activeRecord={activeRecord}
            onSelectRecord={setActiveRecord}
          />
        )}
        {activeTab === "architecture" && (
          <ArchitectureView onNavigate={handleNavigate} />
        )}
        {activeTab === "preprocessing" && <PreprocessingView />}
        {activeTab === "training" && <TrainingView />}
        {activeTab === "validation" && (
          <ValidationView
            records={records}
            onOpenRecord={handleOpenRecord}
            onDeleteRecord={handleDeleteRecord}
            onClearRecords={handleClearRecords}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            FreshVision AI · Food Freshness Detection & Quality Inspection System
          </span>
          <div className="flex flex-wrap items-center gap-5">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
