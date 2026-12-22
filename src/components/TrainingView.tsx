import React, { useMemo, useState } from "react";
import {
  CONFUSION_MATRIX_COUNTS,
  CONFUSION_MATRIX_LABELS,
  PER_CLASS_METRICS,
  TRAINING_HISTORY,
} from "../data/curriculum";

type SortKey = "produce" | "freshF1" | "rottenF1" | "precision" | "recall" | "support";

export const TrainingView: React.FC = () => {
  const [hoveredEpoch, setHoveredEpoch] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(
    null
  );
  const [sortKey, setSortKey] = useState<SortKey>("freshF1");
  const [sortDesc, setSortDesc] = useState<boolean>(true);

  const sortedMetrics = useMemo(() => {
    const copy = [...PER_CLASS_METRICS];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "string" && typeof bv === "string") {
        return sortDesc ? bv.localeCompare(av) : av.localeCompare(bv);
      }
      return sortDesc ? Number(bv) - Number(av) : Number(av) - Number(bv);
    });
    return copy;
  }, [sortKey, sortDesc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((d) => !d);
    } else {
      setSortKey(key);
      setSortDesc(key !== "produce");
    }
  };

  // SVG chart dimensions
  const W = 560;
  const H = 250;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xPos = (epoch: number) => padL + ((epoch - 1) / 23) * plotW;
  const yAcc = (acc: number) => padT + ((100 - acc) / 50) * plotH; // 50%..100%
  const yLoss = (loss: number) => padT + (loss / 1.5) * plotH; // 0..1.5

  const buildPath = (pts: [number, number][]) =>
    pts
      .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");

  const trainAccPath = buildPath(
    TRAINING_HISTORY.map((e) => [xPos(e.epoch), yAcc(e.trainAcc)])
  );
  const valAccPath = buildPath(
    TRAINING_HISTORY.map((e) => [xPos(e.epoch), yAcc(e.valAcc)])
  );
  const trainLossPath = buildPath(
    TRAINING_HISTORY.map((e) => [xPos(e.epoch), yLoss(e.trainLoss)])
  );
  const valLossPath = buildPath(
    TRAINING_HISTORY.map((e) => [xPos(e.epoch), yLoss(e.valLoss)])
  );

  const stageSplitX = xPos(12.5);
  const activeEpochData =
    hoveredEpoch !== null
      ? TRAINING_HISTORY.find((e) => e.epoch === hoveredEpoch) ?? null
      : TRAINING_HISTORY[TRAINING_HISTORY.length - 1];

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-mono text-slate-500 mb-1.5">
            Objective 3 · Two-Stage Training & Model Evaluation
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            EfficientNet-B0 training curves & unseen test metrics
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Course benchmark reference run illustrating two-stage transfer learning on
            2,364 unseen test images: Stage 1 frozen-backbone warm-up (epochs 1–12)
            followed by Stage 2 cosine-decay fine-tuning of the top 30 layers
            (epochs 13–24).
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="block text-xs text-slate-500">Test Accuracy</span>
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              96.4%
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Macro F1</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              0.962
            </span>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="block text-xs text-slate-500">Test Samples</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              2,364
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Epoch Readout */}
      {activeEpochData && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-white border border-slate-200 rounded-md text-xs">
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              Epoch {activeEpochData.epoch} / 24
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-600">
              {activeEpochData.stage === 1
                ? "Stage 1: Frozen backbone"
                : "Stage 2: Top 30 layers unfrozen"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
            <span className="text-slate-700">
              Train Acc: <strong>{activeEpochData.trainAcc.toFixed(1)}%</strong>
            </span>
            <span className="text-emerald-700">
              Val Acc: <strong>{activeEpochData.valAcc.toFixed(1)}%</strong>
            </span>
            <span className="text-slate-700">
              Val Loss: <strong>{activeEpochData.valLoss.toFixed(2)}</strong>
            </span>
            <span className="text-slate-500">LR: {activeEpochData.lr}</span>
          </div>
        </div>
      )}

      {/* Dual SVG Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Accuracy Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Classification accuracy (%)
            </h2>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-slate-900 inline-block" />
                Train
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                Validation
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto"
            onMouseLeave={() => setHoveredEpoch(null)}
          >
            {[50, 60, 70, 80, 90, 100].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  y1={yAcc(v)}
                  x2={W - padR}
                  y2={yAcc(v)}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={yAcc(v) + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {v}%
                </text>
              </g>
            ))}

            {/* Stage divider */}
            <line
              x1={stageSplitX}
              y1={padT}
              x2={stageSplitX}
              y2={H - padB}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
            <text
              x={stageSplitX - 6}
              y={padT + 10}
              textAnchor="end"
              className="fill-slate-400 text-[9px] font-mono"
            >
              Stage 1
            </text>
            <text
              x={stageSplitX + 6}
              y={padT + 10}
              textAnchor="start"
              className="fill-emerald-700 text-[9px] font-mono"
            >
              Stage 2 Unfreeze
            </text>

            <path
              d={trainAccPath}
              fill="none"
              stroke="#0f172a"
              strokeWidth={2}
            />
            <path
              d={valAccPath}
              fill="none"
              stroke="#059669"
              strokeWidth={2}
              strokeDasharray="5 3"
            />

            {activeEpochData && (
              <line
                x1={xPos(activeEpochData.epoch)}
                y1={padT}
                x2={xPos(activeEpochData.epoch)}
                y2={H - padB}
                stroke="#cbd5e1"
                strokeWidth={1}
              />
            )}

            {TRAINING_HISTORY.map((e) => (
              <rect
                key={e.epoch}
                x={xPos(e.epoch) - plotW / 48}
                y={padT}
                width={plotW / 24}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredEpoch(e.epoch)}
              />
            ))}

            {[1, 6, 12, 18, 24].map((ep) => (
              <text
                key={ep}
                x={xPos(ep)}
                y={H - 12}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                E{ep}
              </text>
            ))}
          </svg>
        </div>

        {/* Loss Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Cross-entropy loss (label smoothing 0.05)
            </h2>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-slate-900 inline-block" />
                Train
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" />
                Validation
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto"
            onMouseLeave={() => setHoveredEpoch(null)}
          >
            {[0, 0.3, 0.6, 0.9, 1.2, 1.5].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  y1={yLoss(v)}
                  x2={W - padR}
                  y2={yLoss(v)}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={yLoss(v) + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {v.toFixed(1)}
                </text>
              </g>
            ))}

            <line
              x1={stageSplitX}
              y1={padT}
              x2={stageSplitX}
              y2={H - padB}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth={1}
            />

            <path
              d={trainLossPath}
              fill="none"
              stroke="#0f172a"
              strokeWidth={2}
            />
            <path
              d={valLossPath}
              fill="none"
              stroke="#d97706"
              strokeWidth={2}
              strokeDasharray="5 3"
            />

            {activeEpochData && (
              <line
                x1={xPos(activeEpochData.epoch)}
                y1={padT}
                x2={xPos(activeEpochData.epoch)}
                y2={H - padB}
                stroke="#cbd5e1"
                strokeWidth={1}
              />
            )}

            {TRAINING_HISTORY.map((e) => (
              <rect
                key={e.epoch}
                x={xPos(e.epoch) - plotW / 48}
                y={padT}
                width={plotW / 24}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredEpoch(e.epoch)}
              />
            ))}

            {[1, 6, 12, 18, 24].map((ep) => (
              <text
                key={ep}
                x={xPos(ep)}
                y={H - 12}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                E{ep}
              </text>
            ))}
          </svg>
        </div>
      </div>

      {/* Confusion Matrix + Per-Class Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Confusion Matrix */}
        <section className="xl:col-span-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Aggregated confusion matrix
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {hoveredCell
                ? `True ${CONFUSION_MATRIX_LABELS[hoveredCell.r]} → Pred ${CONFUSION_MATRIX_LABELS[hoveredCell.c]}: ${CONFUSION_MATRIX_COUNTS[hoveredCell.r][hoveredCell.c]}`
                : "Hover any cell to inspect"}
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-[2px] text-[10px] font-mono tabular-nums min-w-[460px]">
              <thead>
                <tr>
                  <th className="text-left text-slate-400 font-normal p-1">
                    True \ Pred
                  </th>
                  {CONFUSION_MATRIX_LABELS.map((lbl) => (
                    <th
                      key={lbl}
                      className="text-center text-slate-500 font-medium p-1 truncate max-w-[42px]"
                    >
                      {lbl.slice(0, 4)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CONFUSION_MATRIX_COUNTS.map((row, r) => {
                  const rowSum = row.reduce((a, b) => a + b, 0);
                  return (
                    <tr key={CONFUSION_MATRIX_LABELS[r]}>
                      <td className="text-slate-600 font-sans font-medium pr-2 whitespace-nowrap">
                        {CONFUSION_MATRIX_LABELS[r]}
                      </td>
                      {row.map((val, c) => {
                        const isDiag = r === c;
                        const intensity = val / Math.max(1, rowSum);
                        const bg = isDiag
                          ? `rgba(5, 150, 105, ${Math.min(0.85, Math.max(0.18, intensity))})`
                          : val > 0
                            ? `rgba(220, 38, 38, ${Math.min(0.45, 0.08 + intensity * 12)})`
                            : "#f8fafc";
                        const textCol =
                          isDiag && intensity > 0.55
                            ? "#ffffff"
                            : val === 0
                              ? "#cbd5e1"
                              : "#0f172a";
                        return (
                          <td
                            key={c}
                            onMouseEnter={() => setHoveredCell({ r, c })}
                            onMouseLeave={() => setHoveredCell(null)}
                            style={{ backgroundColor: bg, color: textCol }}
                            className="text-center py-2 px-1 rounded-[2px] cursor-default transition-transform"
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Per-Class Evaluation Table */}
        <section className="xl:col-span-6 space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Per-class evaluation metrics
            </h2>
            <span className="text-xs text-slate-500">Click column to sort</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                  {(
                    [
                      { key: "produce", label: "Produce", align: "left" },
                      { key: "freshF1", label: "Fresh F1", align: "right" },
                      { key: "rottenF1", label: "Rotten F1", align: "right" },
                      { key: "precision", label: "Precision", align: "right" },
                      { key: "recall", label: "Recall", align: "right" },
                      { key: "support", label: "Support", align: "right" },
                    ] as const
                  ).map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key)}
                      className={`py-2.5 px-3 font-medium cursor-pointer hover:text-slate-900 select-none ${
                        col.align === "right" ? "text-right" : "text-left"
                      }`}
                    >
                      {col.label}
                      {sortKey === col.key ? (sortDesc ? " ↓" : " ↑") : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {sortedMetrics.map((row) => (
                  <tr key={row.produce} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-900">
                      {row.produce}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700">
                      {row.freshF1.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800">
                      {row.rottenF1.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {row.precision.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {row.recall.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {row.support}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
