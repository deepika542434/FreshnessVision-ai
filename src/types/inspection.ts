export type ActiveTab =
  | "inspect"
  | "architecture"
  | "preprocessing"
  | "training"
  | "validation";

export type FreshnessStatus = "Fresh" | "Rotten" | "Invalid";

export type QualityGrade = "Grade A" | "Grade B" | "Reject" | "N/A";

export type ColormapName = "jet" | "viridis" | "inferno" | "thermal";

export interface AttentionRegion {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  weight: number;
  reason: string;
}

export interface ClassProbability {
  label: string;
  probability: number;
}

export interface InspectionResult {
  id: string;
  timestamp: string;
  fileName: string;
  mimeType: string;
  latencyMs: number;
  isProduce: boolean;
  produceType: string;
  matchedClass: string;
  inCoreTaxonomy: boolean;
  freshnessStatus: FreshnessStatus;
  qualityGrade: QualityGrade;
  confidence: number;
  topPredictions: ClassProbability[];
  attentionRegions: AttentionRegion[];
  defects: string[];
  inspectorSummary: string;
  estimatedShelfLife: string;
  storageRecommendation: string;
  ethicalCaution: string;
}

export interface InspectionRecord extends InspectionResult {
  thumbnailDataUrl: string;
  gradCamDataUrl?: string;
}

export interface SampleSpecimen {
  id: string;
  title: string;
  expectedClass: string;
  condition: "Fresh" | "Rotten";
  imagePath: string;
  description: string;
}

export interface PreprocessConfig {
  targetSize: 224 | 256 | 300;
  normalization: "imagenet" | "unit" | "centered";
  rotationDeg: number;
  flipHorizontal: boolean;
  brightness: number;
  contrast: number;
  zoom: number;
  batchSize: 16 | 32 | 64;
}
