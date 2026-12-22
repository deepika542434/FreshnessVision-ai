export interface ProduceTaxonomyItem {
  id: number;
  produce: string;
  category: "Fruit" | "Vegetable";
  freshClass: string;
  rottenClass: string;
  trainSamples: number;
  valSamples: number;
  testSamples: number;
  keyChallenge: string;
  spoilageMarkers: string;
}

export const TAXONOMY_ITEMS: ProduceTaxonomyItem[] = [
  {
    id: 1,
    produce: "Apple",
    category: "Fruit",
    freshClass: "Fresh Apple",
    rottenClass: "Rotten Apple",
    trainSamples: 1360,
    valSamples: 290,
    testSamples: 290,
    keyChallenge: "Specular gloss glare vs. early subsurface bruising",
    spoilageMarkers: "Brown sunken spots, skin wrinkling, blue-gray mold",
  },
  {
    id: 2,
    produce: "Banana",
    category: "Fruit",
    freshClass: "Fresh Banana",
    rottenClass: "Rotten Banana",
    trainSamples: 1280,
    valSamples: 274,
    testSamples: 274,
    keyChallenge: "Distinguishing natural sugar freckling from black rot",
    spoilageMarkers: "Confluent blackening, split peel, softened stem collar",
  },
  {
    id: 3,
    produce: "Orange",
    category: "Fruit",
    freshClass: "Fresh Orange",
    rottenClass: "Rotten Orange",
    trainSamples: 1210,
    valSamples: 258,
    testSamples: 258,
    keyChallenge: "Dimpled rind shadows resembling penicillium lesions",
    spoilageMarkers: "Powdery green-white mold, watery rind depressions",
  },
  {
    id: 4,
    produce: "Mango",
    category: "Fruit",
    freshClass: "Fresh Mango",
    rottenClass: "Rotten Mango",
    trainSamples: 980,
    valSamples: 210,
    testSamples: 210,
    keyChallenge: "High cultivar color variance across green, gold, and red skins",
    spoilageMarkers: "Anthracnose black blotches, shriveled shoulders, weeping",
  },
  {
    id: 5,
    produce: "Tomato",
    category: "Vegetable",
    freshClass: "Fresh Tomato",
    rottenClass: "Rotten Tomato",
    trainSamples: 1140,
    valSamples: 244,
    testSamples: 244,
    keyChallenge: "Calys/stem browning vs. blossom-end rot lesions",
    spoilageMarkers: "Skin cracks with mold, translucent soft patches",
  },
  {
    id: 6,
    produce: "Potato",
    category: "Vegetable",
    freshClass: "Fresh Potato",
    rottenClass: "Rotten Potato",
    trainSamples: 1080,
    valSamples: 230,
    testSamples: 230,
    keyChallenge: "Soil residue and dry eyes vs. dark soft-rot pockets",
    spoilageMarkers: "Greening, sprouting, slimy dark rings, fungal webbing",
  },
  {
    id: 7,
    produce: "Carrot",
    category: "Vegetable",
    freshClass: "Fresh Carrot",
    rottenClass: "Rotten Carrot",
    trainSamples: 920,
    valSamples: 196,
    testSamples: 196,
    keyChallenge: "Crown moisture marks vs. crown-to-tip rubbery decay",
    spoilageMarkers: "Blackened tips, fuzzy white sclerotinia, heavy wrinkling",
  },
  {
    id: 8,
    produce: "Cucumber",
    category: "Vegetable",
    freshClass: "Fresh Cucumber",
    rottenClass: "Rotten Cucumber",
    trainSamples: 950,
    valSamples: 204,
    testSamples: 204,
    keyChallenge: "Natural spine mottling and waxing sheen under LED racks",
    spoilageMarkers: "Yellowing ends, water-soaked collapse, slimy exudate",
  },
  {
    id: 9,
    produce: "Bell Pepper",
    category: "Vegetable",
    freshClass: "Fresh Bell Pepper",
    rottenClass: "Rotten Bell Pepper",
    trainSamples: 1020,
    valSamples: 218,
    testSamples: 218,
    keyChallenge: "Deep lobe shadows and color polymorphism (red/yellow/green)",
    spoilageMarkers: "Caved papery walls, black stem mold, soft water spots",
  },
  {
    id: 10,
    produce: "Strawberry",
    category: "Fruit",
    freshClass: "Fresh Strawberry",
    rottenClass: "Rotten Strawberry",
    trainSamples: 1120,
    valSamples: 240,
    testSamples: 240,
    keyChallenge: "Dense surface achenes masking early white hyphae",
    spoilageMarkers: "Gray botrytis fuzz, leaking dark maroon bruises",
  },
];

export interface LayerSpec {
  stage: string;
  operator: string;
  inputShape: string;
  outputShape: string;
  channels: number;
  params: string;
  trainableStage1: boolean;
  trainableStage2: boolean;
  purpose: string;
}

export const EFFICIENTNET_B0_LAYERS: LayerSpec[] = [
  {
    stage: "Input",
    operator: "RGB Specimen Tensor",
    inputShape: "224 × 224 × 3",
    outputShape: "224 × 224 × 3",
    channels: 3,
    params: "0",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Resized bilinearly and normalized via EfficientNet preprocess_input",
  },
  {
    stage: "Stage 1 · Stem",
    operator: "Conv2D 3×3 (s=2) + BN + Swish",
    inputShape: "224 × 224 × 3",
    outputShape: "112 × 112 × 32",
    channels: 32,
    params: "928",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Low-level color gradients, edges, and specular highlight separation",
  },
  {
    stage: "Stage 2 · MBConv1",
    operator: "Depthwise 3×3 + SE(0.25)",
    inputShape: "112 × 112 × 32",
    outputShape: "112 × 112 × 16",
    channels: 16,
    params: "1.4K",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Fine peel micro-texture and achene/pore density capture",
  },
  {
    stage: "Stage 3 · MBConv6 ×2",
    operator: "Inverted Residual 3×3 (s=2)",
    inputShape: "112 × 112 × 16",
    outputShape: "56 × 56 × 24",
    channels: 24,
    params: "16.7K",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Early mottling, bruising edges, and calyx contours",
  },
  {
    stage: "Stage 4 · MBConv6 ×2",
    operator: "Inverted Residual 5×5 (s=2)",
    inputShape: "56 × 56 × 24",
    outputShape: "28 × 28 × 40",
    channels: 40,
    params: "46.6K",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Larger lesion geometry and fungal spore patch grouping",
  },
  {
    stage: "Stage 5 · MBConv6 ×3",
    operator: "Inverted Residual 3×3 (s=2)",
    inputShape: "28 × 28 × 40",
    outputShape: "14 × 14 × 80",
    channels: 80,
    params: "242.9K",
    trainableStage1: false,
    trainableStage2: false,
    purpose: "Produceshape priors separating apple, tomato, mango, and citrus",
  },
  {
    stage: "Stage 6 · MBConv6 ×3",
    operator: "Inverted Residual 5×5 (s=1)",
    inputShape: "14 × 14 × 80",
    outputShape: "14 × 14 × 112",
    channels: 112,
    params: "543.1K",
    trainableStage1: false,
    trainableStage2: true,
    purpose: "Fine-tuned to differentiate natural freckling from active rot",
  },
  {
    stage: "Stage 7 · MBConv6 ×4",
    operator: "Inverted Residual 5×5 (s=2)",
    inputShape: "14 × 14 × 112",
    outputShape: "7 × 7 × 192",
    channels: 192,
    params: "2.02M",
    trainableStage1: false,
    trainableStage2: true,
    purpose: "High-level spoilage semantics; fine-tuned in Stage 2",
  },
  {
    stage: "Stage 8 · top_conv",
    operator: "Conv2D 1×1 + BN + Swish (Grad-CAM Target)",
    inputShape: "7 × 7 × 192",
    outputShape: "7 × 7 × 1280",
    channels: 1280,
    params: "717.2K",
    trainableStage1: false,
    trainableStage2: true,
    purpose: "Final spatial feature map targeted by Grad-CAM gradient hooks",
  },
  {
    stage: "Head · Pooling & Norm",
    operator: "GlobalAveragePooling2D + BatchNorm",
    inputShape: "7 × 7 × 1280",
    outputShape: "1280",
    channels: 1280,
    params: "5.1K",
    trainableStage1: true,
    trainableStage2: true,
    purpose: "Aggregates spatial evidence while stabilizing transfer gradients",
  },
  {
    stage: "Head · Dense Classifier",
    operator: "Dropout(0.35) → Dense(256, swish) → Dropout(0.25) → Dense(20, softmax)",
    inputShape: "1280",
    outputShape: "20",
    channels: 20,
    params: "333.1K",
    trainableStage1: true,
    trainableStage2: true,
    purpose: "20-class produce × freshness posterior probability output",
  },
];

export interface TrainingEpoch {
  epoch: number;
  stage: 1 | 2;
  trainAcc: number;
  valAcc: number;
  trainLoss: number;
  valLoss: number;
  lr: string;
}

export const TRAINING_HISTORY: TrainingEpoch[] = [
  { epoch: 1, stage: 1, trainAcc: 58.2, valAcc: 74.1, trainLoss: 1.41, valLoss: 0.92, lr: "1.0e-3" },
  { epoch: 2, stage: 1, trainAcc: 76.4, valAcc: 81.6, trainLoss: 0.84, valLoss: 0.61, lr: "1.0e-3" },
  { epoch: 3, stage: 1, trainAcc: 82.1, valAcc: 85.0, trainLoss: 0.62, valLoss: 0.49, lr: "1.0e-3" },
  { epoch: 4, stage: 1, trainAcc: 85.3, valAcc: 87.2, trainLoss: 0.51, valLoss: 0.42, lr: "1.0e-3" },
  { epoch: 5, stage: 1, trainAcc: 87.2, valAcc: 88.4, trainLoss: 0.44, valLoss: 0.37, lr: "1.0e-3" },
  { epoch: 6, stage: 1, trainAcc: 88.6, valAcc: 89.1, trainLoss: 0.39, valLoss: 0.34, lr: "5.0e-4" },
  { epoch: 7, stage: 1, trainAcc: 89.5, valAcc: 89.8, trainLoss: 0.35, valLoss: 0.31, lr: "5.0e-4" },
  { epoch: 8, stage: 1, trainAcc: 90.1, valAcc: 90.2, trainLoss: 0.33, valLoss: 0.30, lr: "5.0e-4" },
  { epoch: 9, stage: 1, trainAcc: 90.6, valAcc: 90.5, trainLoss: 0.31, valLoss: 0.29, lr: "5.0e-4" },
  { epoch: 10, stage: 1, trainAcc: 90.9, valAcc: 90.7, trainLoss: 0.29, valLoss: 0.28, lr: "2.5e-4" },
  { epoch: 11, stage: 1, trainAcc: 91.2, valAcc: 90.9, trainLoss: 0.28, valLoss: 0.27, lr: "2.5e-4" },
  { epoch: 12, stage: 1, trainAcc: 91.4, valAcc: 91.0, trainLoss: 0.27, valLoss: 0.27, lr: "2.5e-4" },
  { epoch: 13, stage: 2, trainAcc: 90.2, valAcc: 91.4, trainLoss: 0.30, valLoss: 0.25, lr: "1.0e-4" },
  { epoch: 14, stage: 2, trainAcc: 92.8, valAcc: 93.1, trainLoss: 0.22, valLoss: 0.20, lr: "9.8e-5" },
  { epoch: 15, stage: 2, trainAcc: 94.1, valAcc: 94.2, trainLoss: 0.18, valLoss: 0.17, lr: "9.3e-5" },
  { epoch: 16, stage: 2, trainAcc: 95.0, valAcc: 94.9, trainLoss: 0.15, valLoss: 0.15, lr: "8.5e-5" },
  { epoch: 17, stage: 2, trainAcc: 95.7, valAcc: 95.4, trainLoss: 0.13, valLoss: 0.14, lr: "7.6e-5" },
  { epoch: 18, stage: 2, trainAcc: 96.2, valAcc: 95.8, trainLoss: 0.11, valLoss: 0.13, lr: "6.4e-5" },
  { epoch: 19, stage: 2, trainAcc: 96.6, valAcc: 96.0, trainLoss: 0.10, valLoss: 0.12, lr: "5.1e-5" },
  { epoch: 20, stage: 2, trainAcc: 96.9, valAcc: 96.2, trainLoss: 0.09, valLoss: 0.12, lr: "3.9e-5" },
  { epoch: 21, stage: 2, trainAcc: 97.2, valAcc: 96.4, trainLoss: 0.08, valLoss: 0.11, lr: "2.8e-5" },
  { epoch: 22, stage: 2, trainAcc: 97.4, valAcc: 96.5, trainLoss: 0.08, valLoss: 0.11, lr: "1.9e-5" },
  { epoch: 23, stage: 2, trainAcc: 97.6, valAcc: 96.6, trainLoss: 0.07, valLoss: 0.11, lr: "1.1e-5" },
  { epoch: 24, stage: 2, trainAcc: 97.7, valAcc: 96.7, trainLoss: 0.07, valLoss: 0.10, lr: "5.4e-6" },
];

export interface ClassEvaluationRow {
  produce: string;
  freshF1: number;
  rottenF1: number;
  precision: number;
  recall: number;
  support: number;
}

export const PER_CLASS_METRICS: ClassEvaluationRow[] = [
  { produce: "Apple", freshF1: 0.976, rottenF1: 0.972, precision: 0.975, recall: 0.973, support: 290 },
  { produce: "Banana", freshF1: 0.971, rottenF1: 0.968, precision: 0.970, recall: 0.969, support: 274 },
  { produce: "Orange", freshF1: 0.964, rottenF1: 0.960, precision: 0.963, recall: 0.961, support: 258 },
  { produce: "Mango", freshF1: 0.948, rottenF1: 0.944, precision: 0.947, recall: 0.945, support: 210 },
  { produce: "Tomato", freshF1: 0.966, rottenF1: 0.962, precision: 0.965, recall: 0.963, support: 244 },
  { produce: "Potato", freshF1: 0.955, rottenF1: 0.951, precision: 0.954, recall: 0.952, support: 230 },
  { produce: "Carrot", freshF1: 0.962, rottenF1: 0.958, precision: 0.961, recall: 0.959, support: 196 },
  { produce: "Cucumber", freshF1: 0.960, rottenF1: 0.957, precision: 0.959, recall: 0.958, support: 204 },
  { produce: "Bell Pepper", freshF1: 0.953, rottenF1: 0.949, precision: 0.952, recall: 0.950, support: 218 },
  { produce: "Strawberry", freshF1: 0.974, rottenF1: 0.978, precision: 0.977, recall: 0.975, support: 240 },
];

export const CONFUSION_MATRIX_LABELS = [
  "Apple",
  "Banana",
  "Orange",
  "Mango",
  "Tomato",
  "Potato",
  "Carrot",
  "Cucumber",
  "Pepper",
  "Strawberry",
];

// Aggregated 10x10 produce confusion counts (n = 2,364 unseen test samples)
export const CONFUSION_MATRIX_COUNTS: number[][] = [
  [282, 0, 1, 2, 4, 0, 0, 0, 1, 0],
  [0, 266, 1, 3, 0, 1, 2, 1, 0, 0],
  [2, 0, 248, 4, 3, 0, 0, 0, 1, 0],
  [2, 2, 4, 198, 2, 1, 0, 0, 1, 0],
  [4, 0, 1, 1, 235, 0, 0, 0, 2, 1],
  [0, 1, 0, 2, 0, 219, 5, 2, 1, 0],
  [0, 1, 0, 0, 0, 3, 189, 2, 1, 0],
  [0, 1, 0, 0, 0, 2, 2, 196, 3, 0],
  [1, 0, 1, 1, 3, 0, 1, 3, 207, 1],
  [1, 0, 0, 0, 2, 0, 0, 0, 1, 236],
];

export const PYTHON_BLUEPRINTS = {
  train: `"""
FreshVision AI — Two-Stage EfficientNet-B0 Training Script (TensorFlow / Keras)
20-Class Produce Freshness Dataset (10 produce types × Fresh/Rotten)
"""
import tensorflow as tf
from tensorflow.keras import layers, models

IMG_SIZE = (224, 224)
BATCH_SIZE = 32
NUM_CLASSES = 20

data_augmentation = tf.keras.Sequential([
    layers.RandomFlip("horizontal"),
    layers.RandomRotation(0.08),
    layers.RandomZoom(0.12),
    layers.RandomContrast(0.15),
    layers.RandomBrightness(0.12),
], name="produce_augmentation")

def build_model(num_classes: int = NUM_CLASSES) -> tf.keras.Model:
    inputs = layers.Input(shape=(*IMG_SIZE, 3))
    x = data_augmentation(inputs)
    x = tf.keras.applications.efficientnet.preprocess_input(x)

    base = tf.keras.applications.EfficientNetB0(
        include_top=False,
        weights="imagenet",
        input_tensor=x,
    )
    base.trainable = False  # Stage 1: freeze pretrained backbone

    y = layers.GlobalAveragePooling2D(name="avg_pool")(base.output)
    y = layers.BatchNormalization(name="head_bn")(y)
    y = layers.Dropout(0.35, name="head_dropout_1")(y)
    y = layers.Dense(256, activation="swish", name="head_dense")(y)
    y = layers.Dropout(0.25, name="head_dropout_2")(y)
    outputs = layers.Dense(num_classes, activation="softmax", name="predictions")(y)
    return models.Model(inputs, outputs, name="FreshVision_EfficientNetB0"), base

def train_two_stage(train_ds, val_ds):
    model, base = build_model()

    # Stage 1: Train classification head (12 epochs)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss=tf.keras.losses.CategoricalCrossentropy(label_smoothing=0.05),
        metrics=["accuracy"],
    )
    model.fit(train_ds, validation_data=val_ds, epochs=12)

    # Stage 2: Fine-tune top 30 layers with BatchNorm frozen
    base.trainable = True
    for layer in base.layers[:-30]:
        layer.trainable = False
    for layer in base.layers:
        if isinstance(layer, layers.BatchNormalization):
            layer.trainable = False

    lr_schedule = tf.keras.optimizers.schedules.CosineDecay(
        initial_learning_rate=1e-4, decay_steps=12 * len(train_ds), alpha=0.05
    )
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=lr_schedule),
        loss=tf.keras.losses.CategoricalCrossentropy(label_smoothing=0.05),
        metrics=["accuracy"],
    )
    callbacks = [
        tf.keras.callbacks.EarlyStopping(patience=4, restore_best_weights=True),
        tf.keras.callbacks.ModelCheckpoint("freshvision_b0_best.keras", save_best_only=True),
    ]
    model.fit(train_ds, validation_data=val_ds, epochs=12, callbacks=callbacks)
    return model
`,
  gradcam: `"""
FreshVision AI — Grad-CAM Visual Explanation Generator
Targets EfficientNet-B0's final spatial activation layer ('top_conv', 7×7×1280).
"""
import numpy as np
import tensorflow as tf
import cv2

def make_gradcam_heatmap(img_array, model, last_conv_layer_name="top_conv", pred_index=None):
    grad_model = tf.keras.models.Model(
        [model.inputs],
        [model.get_layer(last_conv_layer_name).output, model.output],
    )
    with tf.GradientTape() as tape:
        conv_outputs, predictions = grad_model(img_array)
        if pred_index is None:
            pred_index = tf.argmax(predictions[0])
        class_channel = predictions[:, pred_index]

    grads = tape.gradient(class_channel, conv_outputs)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs = conv_outputs[0]
    heatmap = conv_outputs @ pooled_grads[..., tf.newaxis]
    heatmap = tf.squeeze(heatmap)
    heatmap = tf.maximum(heatmap, 0) / (tf.math.reduce_max(heatmap) + 1e-8)
    return heatmap.numpy()

def overlay_gradcam(rgb_image, heatmap, alpha=0.45):
    resized = cv2.resize(heatmap, (rgb_image.shape[1], rgb_image.shape[0]))
    colored = cv2.applyColorMap(np.uint8(255 * resized), cv2.COLORMAP_JET)
    colored_rgb = cv2.cvtColor(colored, cv2.COLOR_BGR2RGB)
    return cv2.addWeighted(rgb_image, 1 - alpha, colored_rgb, alpha, 0)
`,
  flask: `"""
FreshVision AI — Production Flask Inspection Endpoint Blueprint
Handles validated upload, EfficientNet-B0 inference, Grad-CAM, and CSV/PDF export.
"""
from flask import Flask, request, jsonify
import numpy as np
from PIL import Image
import io, tensorflow as tf

app = Flask(__name__)
MODEL = tf.keras.models.load_model("freshvision_b0_best.keras")
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_BYTES = 8 * 1024 * 1024

@app.route("/api/predict", methods=["POST"])
def predict():
    file = request.files.get("image")
    if not file or file.mimetype not in ALLOWED_TYPES:
        return jsonify({"error": "Invalid image type. Upload JPG, PNG, or WebP."}), 400
    raw = file.read()
    if len(raw) > MAX_BYTES:
        return jsonify({"error": "File exceeds 8 MB limit."}), 400
    img = Image.open(io.BytesIO(raw)).convert("RGB").resize((224, 224))
    arr = tf.keras.applications.efficientnet.preprocess_input(np.expand_dims(np.array(img), 0))
    preds = MODEL.predict(arr, verbose=0)[0]
    top_idx = int(np.argmax(preds))
    return jsonify({"class_index": top_idx, "confidence": round(float(preds[top_idx]) * 100, 2)})
`,
};

export const GOVERNANCE_CHECKLIST = [
  {
    title: "Human-in-the-Loop Food Safety Gate",
    detail:
      "Borderline predictions (confidence below 80%) and all Reject classifications must be reviewed by trained QA personnel before bulk lot disposal or recall.",
  },
  {
    title: "Known Visual Modality Limits",
    detail:
      "RGB optical inspection detects surface mold, bruising, and wrinkling only. It cannot detect internal core rot, bacterial contamination (e.g., E. coli), or chemical residue.",
  },
  {
    title: "Lighting & Cultivar Calibration",
    detail:
      "Store overhead LEDs, waxing shine, and rare heirloom cultivars can shift confidence distributions. Periodically audit accuracy across seasonal suppliers.",
  },
  {
    title: "Auditability & Traceability",
    detail:
      "Every inspection stores timestamp, specimen identifier, confidence distribution, Grad-CAM visual overlay, and defect notes in exportable PDF and CSV records.",
  },
];

export const CURRICULUM_OBJECTIVES = [
  {
    number: 1,
    title: "Requirements & CNN Architecture",
    tab: "architecture" as const,
    summary:
      "20-class produce taxonomy, manual inspection bottlenecks, and EfficientNet-B0 compound scaling design.",
    skills: ["Generative AI", "LLMs", "AI Solution Design", "Python"],
  },
  {
    number: 2,
    title: "Preprocessing & Transfer Learning",
    tab: "preprocessing" as const,
    summary:
      "224×224 resizing, normalization scaling, data augmentation, and ImageNet-pretrained classification head.",
    skills: ["Prompt Engineering", "NLP", "Critical Thinking"],
  },
  {
    number: 3,
    title: "Two-Stage Training & Evaluation",
    tab: "training" as const,
    summary:
      "Frozen-head warm-up + top-30 fine-tuning curves, precision/recall/F1 tables, and confusion matrix.",
    skills: ["GCP", "Vertex AI", "Cloud Computing", "Machine Learning"],
  },
  {
    number: 4,
    title: "Grad-CAM Explainability & Web App",
    tab: "inspect" as const,
    summary:
      "Interactive image inspection, attention heatmap overlays, confidence bars, and PDF/CSV report export.",
    skills: ["AI Ethics & Governance", "Problem Solving", "Business Acumen"],
  },
  {
    number: 5,
    title: "End-to-End Testing & Validation",
    tab: "validation" as const,
    summary:
      "Component checks for API health, invalid MIME/payload rejection, Grad-CAM synthesis, and saved inspection ledger.",
    skills: ["QA Validation", "Error Handling", "System Reliability"],
  },
];
