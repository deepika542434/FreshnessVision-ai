# FreshVision AI

Intelligent food freshness detection and quality inspection workbench featuring live image classification across a 20-class produce taxonomy, interactive Grad-CAM visual explanations, downloadable PDF and CSV inspection reports, and step-by-step EfficientNet-B0 curriculum labs.

## Live Application

- **Working Frontend URL:** [https://ais-pre-qkrcojdha3bfepvukhdnli-391543778229.asia-northeast1.run.app](https://ais-pre-qkrcojdha3bfepvukhdnli-391543778229.asia-northeast1.run.app)

---

## Problem Statement

Traditional food freshness inspection relies on manual visual checks, which can be slow, subjective, and inconsistent across supermarkets, food processing facilities, agricultural supply chains, and cold storage. FreshVision AI provides an accessible web-based inspection system that identifies produce type, classifies freshness as **Fresh** or **Rotten**, flags non-produce/invalid uploads, generates confidence scores and Grad-CAM attention overlays, and exports structured PDF and CSV quality logs.

---

## Key Features

1. **Live Produce Inspection (`Inspect` tab)**
   - Drag-and-drop or browse JPEG, PNG, or WebP produce images (up to 7.5 MB).
   - Five built-in studio reference specimens (`Gala Apple`, `Decaying Apple`, `Banana Bunch`, `Moldy Strawberries`, `Vine Tomato`) for instant one-click testing.
   - Server-side vision inference via Express (`POST /api/inspect`) returning produce type, matched 20-class label, freshness status (`Fresh`, `Rotten`, or `Invalid`), commercial grade (`Grade A`, `Grade B`, `Reject`, or `N/A`), confidence percentage, top-5 class probabilities, defect indicators, shelf-life estimate, storage recommendation, and ethical caution notes.

2. **Interactive Grad-CAM Visual Explanation Overlay**
   - HTML5 Canvas heatmap renderer fusing model-localized focal regions with local image color/texture saliency.
   - View modes: `Overlay`, `Split Compare` (interactive wipe slider), and `Original`.
   - Selectable colormaps (`Jet`, `Viridis`, `Inferno`, `Thermal`), opacity control, contour ellipses, activation labels, and PNG snapshot export.

3. **Real PDF & CSV Report Generation**
   - **Single Inspection Certificate PDF** embedding the original specimen photograph, Grad-CAM overlay snapshot, attributes table, and top-5 probabilities.
   - **Batch Inspection Ledger PDF** summarizing all saved local inspections.
   - **UTF-8 CSV Export** with RFC-4180 escaping for Excel and inventory systems.

4. **Interactive EfficientNet-B0 Curriculum Labs**
   - **Architecture (Objective 1):** Interactive layer-by-layer EfficientNet-B0 explorer with Stage 1 (head-only) vs. Stage 2 (top-30 fine-tuning) toggle, parameter counts, and searchable 20-class produce taxonomy table.
   - **Preprocessing (Objective 2):** Live HTML5 Canvas resizing/augmentation sandbox (`224×224`, `256×256`, `300×300`), normalization modes, real-time RGB mean/std channel statistics, and downloadable Python blueprints (`train_efficientnet.py`, `gradcam.py`, `app.py`).
   - **Training & Evaluation (Objective 3):** Course benchmark reference run featuring interactive SVG two-stage accuracy and cross-entropy loss curves (Epochs 1–24), hoverable 10×10 confusion matrix, and sortable per-class precision/recall/F1 table (`n = 2,364` unseen test images).
   - **Validation & Governance (Objectives 4 & 5):** Executable in-browser QA test runner testing `/api/health`, invalid MIME rejection (`HTTP 400`), malformed payload rejection (`HTTP 400`), Grad-CAM canvas synthesis, CSV escaping, and `localStorage` persistence — alongside the filterable saved inspection ledger and AI ethics checklist.

---

## 20-Class Produce Taxonomy

| Produce | Category | Fresh Class | Rotten Class |
| :--- | :--- | :--- | :--- |
| Apple | Fruit | Fresh Apple | Rotten Apple |
| Banana | Fruit | Fresh Banana | Rotten Banana |
| Orange | Fruit | Fresh Orange | Rotten Orange |
| Mango | Fruit | Fresh Mango | Rotten Mango |
| Tomato | Vegetable | Fresh Tomato | Rotten Tomato |
| Potato | Vegetable | Fresh Potato | Rotten Potato |
| Carrot | Vegetable | Fresh Carrot | Rotten Carrot |
| Cucumber | Vegetable | Fresh Cucumber | Rotten Cucumber |
| Bell Pepper | Vegetable | Fresh Bell Pepper | Rotten Bell Pepper |
| Strawberry | Fruit | Fresh Strawberry | Rotten Strawberry |

---

## Course Curriculum Alignment

| Objective | Focus Area | Where to Explore |
| :--- | :--- | :--- |
| **01** | Requirements & EfficientNet-B0 CNN Architecture | `Architecture` tab |
| **02** | Image Preprocessing, Augmentation & Transfer Learning | `Preprocessing` tab |
| **03** | Two-Stage Training Curves, Confusion Matrix & Evaluation | `Training` tab |
| **04** | Grad-CAM Explainability, Web App & PDF/CSV Reports | `Inspect` tab |
| **05** | Component Testing, Validation Suite & Governance | `Validation` tab |

> **Implementation Note:** Live browser inspections run through the full-stack Node/Express server (`server.ts`) calling the server-side Gemini Vision API (`@google/genai`), while the `Training` metrics and downloadable Python scripts (`train_efficientnet.py`, `gradcam.py`, `app.py`) document the EfficientNet-B0 TensorFlow/Keras curriculum blueprint for local or Vertex AI execution.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, HTML5 Canvas
- **Reports:** `jspdf`, `jspdf-autotable`, RFC-4180 CSV exporter
- **Backend:** Node.js, Express 4 (`tsx server.ts`), `@google/genai` (server-side only)
- **Persistence:** Browser `localStorage` for saved inspection logs

---

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns service health, taxonomy class count, and API readiness |
| `POST` | `/api/inspect` | Validates base64 image + MIME type (`image/jpeg`, `image/png`, `image/webp`) and returns structured classification, top-5 probabilities, attention regions, defects, and recommendations |

---

## Running Locally

### Prerequisites
- Node.js 20+
- A valid `GEMINI_API_KEY` environment variable

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and configure your environment variables:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```

3. Start the full-stack development server (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## AI Ethics & Food Safety Notice

FreshVision AI is a visual decision-support tool. Optical RGB inspection detects exterior spoilage cues (mold, bruising, necrosis, wrinkling) only and **cannot** detect internal core rot, bacterial pathogens, or chemical residue. Borderline predictions and `Reject` classifications should always be verified by qualified QA staff prior to lot disposal.
