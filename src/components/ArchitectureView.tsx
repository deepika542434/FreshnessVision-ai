import React, { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import {
  CURRICULUM_OBJECTIVES,
  EFFICIENTNET_B0_LAYERS,
  TAXONOMY_ITEMS,
} from "../data/curriculum";
import type { ActiveTab } from "../types/inspection";

interface ArchitectureViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({
  onNavigate,
}) => {
  const [trainingStage, setTrainingStage] = useState<1 | 2>(2);
  const [categoryFilter, setCategoryFilter] = useState<"All" | "Fruit" | "Vegetable">(
    "All"
  );
  const [query, setQuery] = useState("");
  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(8);

  const filteredTaxonomy = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TAXONOMY_ITEMS.filter((item) => {
      if (categoryFilter !== "All" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.produce.toLowerCase().includes(q) ||
        item.keyChallenge.toLowerCase().includes(q) ||
        item.spoilageMarkers.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, query]);

  const totals = useMemo(() => {
    return TAXONOMY_ITEMS.reduce(
      (acc, r) => ({
        train: acc.train + r.trainSamples,
        val: acc.val + r.valSamples,
        test: acc.test + r.testSamples,
      }),
      { train: 0, val: 0, test: 0 }
    );
  }, []);

  const selectedLayer = EFFICIENTNET_B0_LAYERS[selectedStageIdx];

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-slate-500 mb-1.5">
            Objective 1 · Requirements & CNN Architecture
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            EfficientNet-B0 system design & 20-class taxonomy
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Explore the five-stage project curriculum, compound-scaled EfficientNet-B0
            layer progression, and the 20-class fruit and vegetable inspection dataset
            specification.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="block text-xs text-slate-500">Total Images</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {(totals.train + totals.val + totals.test).toLocaleString()}
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Input Tensor</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              224 × 224 × 3
            </span>
          </div>
        </div>
      </div>

      {/* 5-Objective Curriculum Roadmap */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Course curriculum roadmap
        </h2>
        <div className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white">
          {CURRICULUM_OBJECTIVES.map((obj) => (
            <div
              key={obj.number}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 px-4 hover:bg-slate-50 transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    0{obj.number}.
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {obj.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 sm:pl-7 leading-relaxed">
                  {obj.summary}
                </p>
                <p className="text-[11px] text-slate-500 sm:pl-7">
                  {obj.skills.join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(obj.tab)}
                className="self-start sm:self-center inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:text-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open module
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* EfficientNet-B0 Layer Architecture Explorer */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              EfficientNet-B0 backbone & classification head
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Toggle training stage to inspect which layers remain frozen versus
              trainable during transfer learning.
            </p>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md shrink-0 self-start">
            <button
              type="button"
              onClick={() => setTrainingStage(1)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                trainingStage === 1
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Stage 1 · Head Only
            </button>
            <button
              type="button"
              onClick={() => setTrainingStage(2)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                trainingStage === 2
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Stage 2 · Fine-Tune Top 30
            </button>
          </div>
        </div>

        {/* Visual Flow Ribbon */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 overflow-x-auto">
          <div className="flex items-stretch gap-2 min-w-[780px]">
            {EFFICIENTNET_B0_LAYERS.map((layer, idx) => {
              const isTrainable =
                trainingStage === 1 ? layer.trainableStage1 : layer.trainableStage2;
              const isActive = idx === selectedStageIdx;
              return (
                <button
                  key={layer.stage}
                  type="button"
                  onClick={() => setSelectedStageIdx(idx)}
                  className={`flex-1 text-left p-2.5 rounded border transition-colors cursor-pointer ${
                    isActive
                      ? "border-slate-900 bg-slate-900 text-white"
                      : isTrainable
                        ? "border-emerald-300 bg-emerald-50/70 text-slate-900 hover:border-emerald-500"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
                  }`}
                >
                  <span
                    className={`block text-[10px] font-mono truncate ${
                      isActive ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {layer.stage.split(" · ")[0]}
                  </span>
                  <span className="block text-xs font-semibold font-mono tabular-nums mt-1">
                    {layer.outputShape}
                  </span>
                  <span
                    className={`block text-[10px] mt-1.5 ${
                      isActive
                        ? "text-emerald-300"
                        : isTrainable
                          ? "text-emerald-700"
                          : "text-slate-400"
                    }`}
                  >
                    {isTrainable ? "Trainable" : "Frozen"}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedLayer && (
            <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="sm:col-span-2">
                <span className="block text-slate-500 mb-0.5">Selected Stage</span>
                <p className="font-semibold text-slate-900">
                  {selectedLayer.stage} — {selectedLayer.operator}
                </p>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  {selectedLayer.purpose}
                </p>
              </div>
              <div>
                <span className="block text-slate-500 mb-0.5">Parameters</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {selectedLayer.params}
                </span>
              </div>
              <div>
                <span className="block text-slate-500 mb-0.5">Status (Stage {trainingStage})</span>
                <span
                  className={`font-medium ${
                    (
                      trainingStage === 1
                        ? selectedLayer.trainableStage1
                        : selectedLayer.trainableStage2
                    )
                      ? "text-emerald-700"
                      : "text-slate-600"
                  }`}
                >
                  {(
                    trainingStage === 1
                      ? selectedLayer.trainableStage1
                      : selectedLayer.trainableStage2
                  )
                    ? "Updated by Adam"
                    : "Frozen ImageNet weights"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Architecture Key Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1 text-xs">
          <div className="border border-slate-200 bg-white rounded-md p-3.5">
            <span className="text-slate-500 block">Total Parameters</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              4.38M
            </span>
          </div>
          <div className="border border-slate-200 bg-white rounded-md p-3.5">
            <span className="text-slate-500 block">Trainable (Stage {trainingStage})</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {trainingStage === 1 ? "338K" : "2.41M"}
            </span>
          </div>
          <div className="border border-slate-200 bg-white rounded-md p-3.5">
            <span className="text-slate-500 block">Grad-CAM Hook</span>
            <span className="font-mono text-lg font-semibold text-slate-900">
              top_conv
            </span>
          </div>
          <div className="border border-slate-200 bg-white rounded-md p-3.5">
            <span className="text-slate-500 block">Split Ratio</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              70 / 15 / 15
            </span>
          </div>
        </div>
      </section>

      {/* 20-Class Produce Taxonomy Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              20-class produce taxonomy & visual challenges
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each produce type splits into balanced Fresh and Rotten inspection classes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search produce or defect..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600/30 w-52"
              />
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
              {(["All", "Fruit", "Vegetable"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-slate-500">
                <th className="py-2.5 px-4 font-medium w-10">#</th>
                <th className="py-2.5 px-3 font-medium">Produce</th>
                <th className="py-2.5 px-3 font-medium">Category</th>
                <th className="py-2.5 px-3 font-medium text-right">Train</th>
                <th className="py-2.5 px-3 font-medium text-right">Val</th>
                <th className="py-2.5 px-3 font-medium text-right">Test</th>
                <th className="py-2.5 px-3 font-medium">Classification Challenge</th>
                <th className="py-2.5 px-4 font-medium">Primary Spoilage Markers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTaxonomy.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-slate-400 tabular-nums">
                    {row.id}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {row.produce}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{row.category}</td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-700 tabular-nums">
                    {row.trainSamples}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-700 tabular-nums">
                    {row.valSamples}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right text-slate-700 tabular-nums">
                    {row.testSamples}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-[230px]">
                    {row.keyChallenge}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 max-w-[230px]">
                    {row.spoilageMarkers}
                  </td>
                </tr>
              ))}
              {filteredTaxonomy.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No produce classes match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
