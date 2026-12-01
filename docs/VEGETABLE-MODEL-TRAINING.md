# Vegetable Model Training Guide

## Environment Selection

- The local Windows workspace is constrained (`8 GB RAM / integrated graphics`), so model training runs in **Google Colab** using `training/vegetable-classifier/training-notebook.ipynb`.

## Workflow

1. Run `python training/vegetable-classifier/prepare-dataset.py` locally to verify image integrity, remove duplicates, and produce deterministic `train/`, `val/`, and `test/` splits alongside `dataset/prepared/split-summary.json`.
2. Archive `training/vegetable-classifier/dataset/prepared/` and upload it to Google Colab.
3. Open `training/vegetable-classifier/training-notebook.ipynb` in Colab and execute all cells:
   - MobileNetV2 (`224x224`, `alpha=1.0`) transfer learning + fine-tuning on the 8 classes.
   - INT8 / Float16 TensorFlow Lite export with MediaPipe-compatible TFLite Metadata Writer (`labels.txt` attached inside the `.tflite` bundle).
   - Export `vegetable_classifier.tflite` and updated `vegetable-classifier-manifest.json` (including SHA-256 digest and per-class evaluation summary).
4. Place the exported `.tflite` file at `public/models/vegetable_classifier.tflite` and update `public/models/vegetable-classifier-manifest.json` (setting `modelPresent: true` and the matching `sha256`).
5. Restart or reload the server and verify `GET /api/agriculture/recognition-status` returns `status: "model_metadata_validated"` and `available: true`.
