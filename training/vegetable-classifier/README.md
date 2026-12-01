# AI Agriculture — Vegetable Image Classifier Training Guide (Phase 8)

This folder provides a reproducible dataset preparation, validation, and Google Colab transfer-learning workflow for **MediaPipe Tasks Vision `ImageClassifier`** (`@mediapipe/tasks-vision@^1.2.3`).

> **Important Status:** No trained `.tflite` vegetable classification model is currently shipped in `public/models/`. `public/models/blaze_face_short_range.tflite` is strictly for human face detection and MUST NOT be used for vegetables.

## 1. Supported Classification Labels (8 Classes)

| Class Folder / Label | Catalog ID (`data/agriculture/vegetables.json`) | Notes |
| --- | --- | --- |
| `tomato` | `tomato` | Ripe & semi-ripe tomatoes |
| `onion` | `onion` | Red/white onions (whole & grouped bulbs) |
| `potato` | `potato` | Whole potatoes (avoid cooked dishes) |
| `green-chilli` | `green-chilli` | Indian green chillies (**not** bell peppers / capsicum) |
| `cabbage` | `cabbage` | Whole green cabbage heads |
| `carrot` | `carrot` | Whole carrots (with or without tops) |
| `garlic` | `garlic` | Whole garlic bulbs & cloves |
| `other` | *(non-sellable fallback)* | Unsupported vegetables, fruits, hands, empty crates, backgrounds |

## 2. Dataset Sourcing & Licensing Notes

Verify actual class coverage and license terms before importing any public dataset:
1. **Owner-captured local farm/market photos (Recommended for Indian produce):** Capture 100–200 diverse photos per class (800–1,600 total) across varied lighting, angles, backgrounds, and quantities. Avoid identifiable faces or private personal data.
2. **Public open-licensed datasets (Optional supplement — verify license & class match):**
   - *Vegetable Image Dataset (Kaggle / Mendeley Data — Ahmed et al., CC BY 4.0):* Verify exact class names (`Tomato`, `Potato`, `Carrot`, `Cabbage`, etc.) — **note** it typically lacks `onion`, `garlic`, and `green-chilli` (often has `Capsicum` instead of `green-chilli`; map `Capsicum` to `other` or exclude, never mislabel as `green-chilli`).
   - *Open Images Dataset v7 (Google, CC BY 4.0 / Apache-2.0 annotations):* Contains `Tomato`, `Potato`, `Carrot`, `Cabbage`, `Onion`, `Garlic`, `Pepper` (filter carefully so bell peppers go to `other`, not `green-chilli`).

## 3. Dataset Folder Layout

Place raw images under:
```
training/vegetable-classifier/dataset/
  tomato/
  onion/
  potato/
  green-chilli/
  cabbage/
  carrot/
  garlic/
  other/
```

## 4. Validate & Split Locally (`prepare-dataset.py`)

Run with Python 3.10+ (`pip install pillow`):
```bash
python training/vegetable-classifier/prepare-dataset.py --dataset-dir training/vegetable-classifier/dataset --output-dir training/vegetable-classifier/evaluation
```
- Checks supported image formats (`.jpg`, `.jpeg`, `.png`, `.webp`), corrupted files, minimum dimensions (`>= 64x64`), exact SHA-256 duplicates, and average-hash near-duplicates.
- Produces a deterministic **70% train / 15% validation / 15% test** split (`seed=42`) grouped by filename prefix when session prefixes are used (`session01_img1.jpg`), preventing augmentation leakage across splits.

## 5. Train & Export in Google Colab (`training-notebook.ipynb`)

1. Open `training/vegetable-classifier/training-notebook.ipynb` in [Google Colab](https://colab.research.google.com/) (Free CPU or T4 GPU runtime).
2. Upload your validated `dataset/` folder or zip archive.
3. Run all notebook cells to:
   - Train a lightweight **MobileNetV2** (or **EfficientNet-Lite0**) transfer-learning classifier via `mediapipe-model-maker` / TensorFlow Lite with embedded MediaPipe ImageClassifier metadata (`labels.txt` + normalization metadata `[0, 1]` / `[-1, 1]`).
   - Evaluate held-out test accuracy, per-class precision/recall, confusion matrix, `other`/unknown handling, and confidence threshold calibration.
   - Export `vegetable_classifier.tflite` and `vegetable-classifier-manifest.json`.
4. Download the exported files and place them at:
   - `public/models/vegetable_classifier.tflite`
   - `public/models/vegetable-classifier-manifest.json` (update `sha256`, `modelPresent: true`, `evaluation`, and `confidenceThreshold`).
5. Restart `npm start` and verify `GET /api/agriculture/recognition-status` reports `status: "model_metadata_validated"`.
