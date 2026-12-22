import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB raw image

const PRODUCE_CLASSES = [
  "Fresh Apple",
  "Rotten Apple",
  "Fresh Banana",
  "Rotten Banana",
  "Fresh Orange",
  "Rotten Orange",
  "Fresh Mango",
  "Rotten Mango",
  "Fresh Tomato",
  "Rotten Tomato",
  "Fresh Potato",
  "Rotten Potato",
  "Fresh Carrot",
  "Rotten Carrot",
  "Fresh Cucumber",
  "Rotten Cucumber",
  "Fresh Bell Pepper",
  "Rotten Bell Pepper",
  "Fresh Strawberry",
  "Rotten Strawberry",
] as const;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const INSPECTION_SCHEMA = {
  type: "object",
  properties: {
    isProduce: {
      type: "boolean",
      description:
        "True if the image clearly depicts a fruit or vegetable specimen suitable for freshness inspection. False for non-produce items, documents, people, or unreadable images.",
    },
    produceType: {
      type: "string",
      description:
        "Common name of the fruit or vegetable (e.g., Apple, Banana, Orange, Mango, Tomato, Potato, Carrot, Cucumber, Bell Pepper, Strawberry, or another produce name if outside the 10 core types).",
    },
    matchedClass: {
      type: "string",
      description:
        "Closest label from the 20-class taxonomy (e.g. 'Fresh Apple', 'Rotten Strawberry') or 'Out-of-Distribution / Non-Produce' if not produce.",
    },
    inCoreTaxonomy: {
      type: "boolean",
      description:
        "True if the produce belongs to one of the 10 core types: Apple, Banana, Orange, Mango, Tomato, Potato, Carrot, Cucumber, Bell Pepper, Strawberry.",
    },
    freshnessStatus: {
      type: "string",
      enum: ["Fresh", "Rotten", "Invalid"],
      description:
        "Binary freshness classification. Use 'Invalid' if isProduce is false.",
    },
    qualityGrade: {
      type: "string",
      enum: ["Grade A", "Grade B", "Reject", "N/A"],
      description:
        "Commercial inspection grade based on surface integrity, color, firmness cues, and spoilage.",
    },
    confidence: {
      type: "number",
      description:
        "Calibrated confidence percentage from 0 to 100 reflecting visual clarity and certainty.",
    },
    topPredictions: {
      type: "array",
      description:
        "Top 5 class probability candidates summing approximately to 100.",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          probability: { type: "number" },
        },
        required: ["label", "probability"],
      },
    },
    attentionRegions: {
      type: "array",
      description:
        "Up to 6 normalized elliptical focal regions (coordinates 0.0 to 1.0) highlighting the exact visual areas that drove the freshness decision (e.g., mold patches, bruises, shriveled skin, glossy surface, fresh calyx, stem). For Rotten items concentrate high weight (0.75-1.0) directly on spoilage/mold/bruising spots. For Fresh items focus on representative healthy peel, luster, and stem regions.",
      items: {
        type: "object",
        properties: {
          cx: { type: "number", description: "Normalized center X (0..1)" },
          cy: { type: "number", description: "Normalized center Y (0..1)" },
          rx: { type: "number", description: "Normalized radius X (0.06..0.32)" },
          ry: { type: "number", description: "Normalized radius Y (0.06..0.32)" },
          weight: {
            type: "number",
            description: "Grad-CAM activation importance from 0.25 to 1.0",
          },
          reason: {
            type: "string",
            description: "Short visual cue seen in this region (max 6 words).",
          },
        },
        required: ["cx", "cy", "rx", "ry", "weight", "reason"],
      },
    },
    defects: {
      type: "array",
      items: { type: "string" },
      description:
        "Specific visible surface defects or quality indicators observed (empty or 'None detected' if spotless).",
    },
    inspectorSummary: {
      type: "string",
      description:
        "Concise 2-sentence objective quality assessment describing visual evidence and classification rationale.",
    },
    estimatedShelfLife: {
      type: "string",
      description:
        "Estimated remaining shelf life under proper refrigeration or ambient storage (e.g., '5–7 days chilled', '0 days — discard immediately', 'N/A').",
    },
    storageRecommendation: {
      type: "string",
      description:
        "Practical handling action for retail/warehouse staff (e.g., 'Approve for ambient display', 'Quarantine and remove from lot').",
    },
    ethicalCaution: {
      type: "string",
      description:
        "One short governance note when applicable (e.g., lighting glare, partial occlusion, internal rot caveat, or out-of-distribution warning).",
    },
  },
  required: [
    "isProduce",
    "produceType",
    "matchedClass",
    "inCoreTaxonomy",
    "freshnessStatus",
    "qualityGrade",
    "confidence",
    "topPredictions",
    "attentionRegions",
    "defects",
    "inspectorSummary",
    "estimatedShelfLife",
    "storageRecommendation",
    "ethicalCaution",
  ],
};

function sanitizeRegions(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).map((item: Record<string, unknown>) => ({
    cx: Math.min(0.95, Math.max(0.05, Number(item.cx) || 0.5)),
    cy: Math.min(0.95, Math.max(0.05, Number(item.cy) || 0.5)),
    rx: Math.min(0.38, Math.max(0.06, Number(item.rx) || 0.16)),
    ry: Math.min(0.38, Math.max(0.06, Number(item.ry) || 0.16)),
    weight: Math.min(1, Math.max(0.2, Number(item.weight) || 0.7)),
    reason: String(item.reason || "Key visual feature").slice(0, 64),
  }));
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "FreshVision AI",
      taxonomyClasses: PRODUCE_CLASSES.length,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/api/inspect", async (req, res) => {
    const startMs = Date.now();
    try {
      const { imageBase64, mimeType, fileName } = req.body ?? {};

      if (typeof imageBase64 !== "string" || imageBase64.trim().length < 64) {
        res.status(400).json({
          error:
            "Invalid image payload. Please upload a valid JPEG, PNG, or WebP produce photograph.",
        });
        return;
      }

      if (typeof mimeType !== "string" || !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error:
            "Unsupported file format. Accepted formats are JPEG (.jpg), PNG (.png), and WebP (.webp).",
        });
        return;
      }

      const cleanedBase64 = imageBase64.includes(",")
        ? imageBase64.split(",")[1].trim()
        : imageBase64.trim();

      if (cleanedBase64.length > MAX_BASE64_LENGTH) {
        res.status(400).json({
          error: "Image file exceeds the 7.5 MB inspection upload limit.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "Vision inference service is not configured. Check GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const promptText = `Inspect this uploaded image carefully for automated food quality control.
The target 20-class EfficientNet-B0 taxonomy is:
${PRODUCE_CLASSES.join(", ")}.

Tasks:
1. Determine whether this image depicts real fruit or vegetable produce (set isProduce=false for unrelated objects, text screenshots, diagrams, people, or corrupted/blank images).
2. Identify the produce type and classify freshness strictly as "Fresh", "Rotten", or "Invalid". Look closely for mold, fungal growth (botrytis), dark sunken bruising, necrosis, bacterial soft rot, severe wrinkling, leaking fluids, or discoloration.
3. Produce calibrated top-5 probabilities across the 20-class taxonomy (rounded to 1 decimal, summing near 100).
4. Localize up to 6 precise normalized elliptical attentionRegions (cx, cy, rx, ry in 0..1) corresponding to the pixels that most strongly influence your freshness prediction so we can generate an accurate Grad-CAM visual explanation overlay.
5. Report concise defects, objective inspectorSummary, estimatedShelfLife, storageRecommendation, and one brief ethicalCaution (e.g., noting that optical inspection cannot detect internal decay or pesticide residue).`;

      let interaction;
      let lastErr: unknown;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          interaction = await ai.interactions.create({
            model: "gemini-helium",
            system_instruction:
              "You are a precision agricultural computer vision inspection engine trained for supermarket and cold-chain quality control. Be objective, accurate, and conservative on food safety: flag visible mold, soft rot, or severe bruising strictly as Rotten / Reject. Never fabricate produce when an image shows non-produce.",
            input: [
              {
                type: "image",
                mime_type: mimeType,
                data: cleanedBase64,
              },
              {
                type: "text",
                text: promptText,
              },
            ],
            generation_config: {
              thinking_level: "low",
            },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: INSPECTION_SCHEMA,
            },
            store: false,
          });
          break;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 450));
          }
        }
      }

      if (!interaction) {
        throw lastErr ?? new Error("Vision inference failed after retry.");
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Model returned an empty inspection response.");
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const topPredictions = Array.isArray(parsed.topPredictions)
        ? parsed.topPredictions.slice(0, 5).map((p: Record<string, unknown>) => ({
            label: String(p.label || "Unknown"),
            probability: Math.min(100, Math.max(0, Number(p.probability) || 0)),
          }))
        : [];

      const result = {
        id: `INS-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`,
        timestamp: new Date().toISOString(),
        fileName: typeof fileName === "string" ? fileName.slice(0, 120) : "specimen.jpg",
        mimeType,
        latencyMs: Date.now() - startMs,
        isProduce: Boolean(parsed.isProduce),
        produceType: String(parsed.produceType || "Unknown"),
        matchedClass: String(parsed.matchedClass || "Unknown"),
        inCoreTaxonomy: Boolean(parsed.inCoreTaxonomy),
        freshnessStatus:
          parsed.freshnessStatus === "Fresh" ||
          parsed.freshnessStatus === "Rotten" ||
          parsed.freshnessStatus === "Invalid"
            ? parsed.freshnessStatus
            : "Invalid",
        qualityGrade:
          parsed.qualityGrade === "Grade A" ||
          parsed.qualityGrade === "Grade B" ||
          parsed.qualityGrade === "Reject" ||
          parsed.qualityGrade === "N/A"
            ? parsed.qualityGrade
            : "N/A",
        confidence: Math.min(
          100,
          Math.max(0, Number(Number(parsed.confidence || 0).toFixed(1)))
        ),
        topPredictions,
        attentionRegions: sanitizeRegions(parsed.attentionRegions),
        defects: Array.isArray(parsed.defects)
          ? parsed.defects.map((d) => String(d)).slice(0, 8)
          : [],
        inspectorSummary: String(parsed.inspectorSummary || ""),
        estimatedShelfLife: String(parsed.estimatedShelfLife || "N/A"),
        storageRecommendation: String(parsed.storageRecommendation || ""),
        ethicalCaution: String(parsed.ethicalCaution || ""),
      };

      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unexpected inspection error.";
      const lower = message.toLowerCase();
      if (
        lower.includes("api_key_invalid") ||
        lower.includes("permission_denied") ||
        lower.includes("403")
      ) {
        res.status(403).json({
          error:
            "API key authorization failed. Verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      if (lower.includes("resource_exhausted") || lower.includes("429")) {
        res.status(429).json({
          error:
            "Vision API quota temporarily reached. Please retry shortly or check Settings > Secrets.",
        });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FreshVision AI server listening on http://localhost:${PORT}`);
  });
}

createApp();
