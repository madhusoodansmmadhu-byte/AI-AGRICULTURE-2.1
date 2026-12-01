# Vegetable Model Evaluation & Current Status

## Current Status in This Repository

- **Runtime & Backend Validation:** Implemented (`VegetableRecognitionService` in `backend/ai/vegetable-recognition/vegetable-recognition.service.js`, `public/farmer/js/vegetable-classifier.js`, `public/farmer/pages/scan-vegetable.html`).
- **Trained Model Artifact (`public/models/vegetable_classifier.tflite`):** **Not present in workspace** (`modelPresent: false`, backend status `model_missing`). Phase 8 is **partially implemented**, pending owner-supplied dataset preparation and Google Colab training export.

## Verified Automated Checks (`tests/ai/phase8.test.js`)

- Missing `.tflite` returns `available: false`, `status: 'model_missing'`, `existingFaceModelExcluded: true`.
- Valid manifest + SHA-256 match returns `status: 'model_metadata_validated'`, `available: true`; checksum mismatch returns `'checksum_mismatch'`; invalid manifests return `'invalid_manifest'`.
- `mapClassifierPrediction` correctly maps all 7 supported catalog IDs (`>= 0.65`) and rejects `other`, unsupported labels (`capsicum`), empty results, and `< 0.65` predictions.
- Lazy MediaPipe initialization skips load when unavailable and initializes cleanly against mocked runtime.

## Pending Live Metrics After Colab Export

Once the owner exports the `.tflite` from Google Colab, populate confusion matrix, per-class precision/recall (`tomato`, `onion`, `garlic`, `potato`, `carrot`, `green-chilli`, `cabbage`, `other`), and physical device frame latency here before production demonstration.
