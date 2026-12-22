import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { InspectionRecord } from "../types/inspection";

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvReport(records: InspectionRecord[]): void {
  const headers = [
    "Inspection ID",
    "Timestamp (UTC)",
    "File Name",
    "Produce Type",
    "Matched Class",
    "In 20-Class Taxonomy",
    "Freshness Status",
    "Quality Grade",
    "Confidence (%)",
    "Latency (ms)",
    "Estimated Shelf Life",
    "Defects",
    "Storage Recommendation",
    "Inspector Summary",
  ];

  const rows = records.map((r) => [
    r.id,
    r.timestamp,
    r.fileName,
    r.produceType,
    r.matchedClass,
    r.inCoreTaxonomy ? "Yes" : "No",
    r.freshnessStatus,
    r.qualityGrade,
    r.confidence.toFixed(1),
    r.latencyMs,
    r.estimatedShelfLife,
    r.defects.join("; ") || "None detected",
    r.storageRecommendation,
    r.inspectorSummary,
  ]);

  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  // UTF-8 BOM for clean spreadsheet import
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerDownload(
    blob,
    `freshvision-inspection-log-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function downloadSinglePdfReport(
  record: InspectionRecord,
  originalDataUrl?: string,
  gradCamDataUrl?: string
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("FreshVision AI — Quality Inspection Report", 14, 11.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Record ${record.id}  |  Generated ${new Date().toUTCString()}`,
    14,
    18
  );

  // Verdict summary block
  const isFresh = record.freshnessStatus === "Fresh";
  const isRotten = record.freshnessStatus === "Rotten";
  doc.setFillColor(
    isFresh ? 240 : isRotten ? 254 : 248,
    isFresh ? 253 : isRotten ? 242 : 250,
    isFresh ? 244 : isRotten ? 242 : 252
  );
  doc.setDrawColor(
    isFresh ? 187 : isRotten ? 254 : 226,
    isFresh ? 247 : isRotten ? 202 : 232,
    isFresh ? 208 : isRotten ? 202 : 240
  );
  doc.roundedRect(14, 30, pageW - 28, 22, 2, 2, "FD");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(
    `${record.matchedClass}  —  ${record.freshnessStatus.toUpperCase()} (${record.qualityGrade})`,
    19,
    39
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Confidence: ${record.confidence.toFixed(1)}%   |   Shelf life: ${record.estimatedShelfLife}   |   File: ${record.fileName}`,
    19,
    46
  );

  // Visual comparison images
  let y = 58;
  const imgW = 84;
  const imgH = 72;
  const leftUrl = originalDataUrl || record.thumbnailDataUrl;
  const rightUrl = gradCamDataUrl || record.gradCamDataUrl;

  if (leftUrl) {
    try {
      const fmt = leftUrl.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(leftUrl, fmt, 14, y, imgW, imgH, undefined, "FAST");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("Original Specimen Photograph", 14, y + imgH + 4.5);
    } catch {
      // ignore image encode error cleanly
    }
  }

  if (rightUrl) {
    try {
      const fmt = rightUrl.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(rightUrl, fmt, 14 + imgW + 14, y, imgW, imgH, undefined, "FAST");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "Grad-CAM Saliency & Attention Overlay",
        14 + imgW + 14,
        y + imgH + 4.5
      );
    } catch {
      // ignore image encode error cleanly
    }
  }

  y += imgH + 12;

  // Assessment prose
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Inspector Assessment & Handling Guidance", 14, y);
  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(record.inspectorSummary, pageW - 28);
  doc.text(summaryLines, 14, y);
  y += summaryLines.length * 4.5 + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["Attribute", "Observation"]],
    body: [
      ["Produce Type", record.produceType],
      ["Taxonomy Coverage", record.inCoreTaxonomy ? "Included in 20-Class Core Taxonomy" : "Out-of-Taxonomy / General Assessment"],
      ["Detected Defects", record.defects.length ? record.defects.join(", ") : "None detected"],
      ["Storage Recommendation", record.storageRecommendation || "Standard cold-chain inspection protocol"],
      ["Estimated Shelf Life", record.estimatedShelfLife],
      ["Governance Note", record.ethicalCaution || "Optical inspection does not detect internal rot or chemical residue."],
    ],
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 48, fontStyle: "bold" } },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? y + 50;

  if (record.topPredictions.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Top-5 Class Probability Distribution", 14, nextY + 9);

    autoTable(doc, {
      startY: nextY + 12,
      margin: { left: 14, right: 14 },
      head: [["Rank", "Class Label", "Probability (%)"]],
      body: record.topPredictions.map((p, i) => [
        String(i + 1),
        p.label,
        `${p.probability.toFixed(1)}%`,
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255 },
      columnStyles: { 0: { cellWidth: 16 }, 2: { halign: "right", cellWidth: 34 } },
    });
  }

  // Footer
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "FreshVision AI · Decision-support screening report; verify critical food safety rejections with certified QA staff.",
    14,
    288
  );

  doc.save(`freshvision-report-${record.id}.pdf`);
}

export function downloadBatchPdfReport(records: InspectionRecord[]): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 20, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("FreshVision AI — Batch Quality Inspection Ledger", 14, 12.5);

  const freshCount = records.filter((r) => r.freshnessStatus === "Fresh").length;
  const rottenCount = records.filter((r) => r.freshnessStatus === "Rotten").length;
  const invalidCount = records.filter((r) => r.freshnessStatus === "Invalid").length;
  const avgConf = records.length
    ? records.reduce((s, r) => s + r.confidence, 0) / records.length
    : 0;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Total Records: ${records.length}   |   Fresh: ${freshCount}   |   Rotten: ${rottenCount}   |   Invalid/Non-Produce: ${invalidCount}   |   Mean Confidence: ${avgConf.toFixed(1)}%   |   Exported: ${new Date().toUTCString()}`,
    14,
    28
  );

  autoTable(doc, {
    startY: 33,
    margin: { left: 14, right: 14 },
    head: [
      [
        "ID",
        "Timestamp",
        "Specimen File",
        "Matched Class",
        "Status",
        "Grade",
        "Conf.",
        "Shelf Life",
        "Handling Action",
      ],
    ],
    body: records.map((r) => [
      r.id,
      r.timestamp.replace("T", " ").slice(0, 16),
      r.fileName.slice(0, 26),
      r.matchedClass,
      r.freshnessStatus,
      r.qualityGrade,
      `${r.confidence.toFixed(1)}%`,
      r.estimatedShelfLife,
      r.storageRecommendation.slice(0, 44),
    ]),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(
    `freshvision-batch-ledger-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/x-python;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
