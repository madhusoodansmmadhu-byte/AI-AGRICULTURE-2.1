# Phase 8: Vegetable Recognition Requirements

## Selected Architecture

- **Runtime:** `@mediapipe/tasks-vision@^1.2.3` `ImageClassifier` with local WebAssembly runtime (`/vendor/mediapipe/wasm`), running strictly inside the browser on Farmer Portal `scan-vegetable.html`.
- **Model Artifact Path:** `public/models/vegetable_classifier.tflite` (optional override via `VEGETABLE_MODEL_PATH`).
- **Manifest Path:** `public/models/vegetable-classifier-manifest.json`.
- **No Cloud Upload:** Captured camera frames remain transient in-memory canvas buffers and are never uploaded to `/api/` or saved to disk.

## Supported Classes (8 Labels)

| Classifier Label | Maps to Catalog `vegetableId` | Auto-Preselect Threshold |
| --- | --- | --- |
| `tomato` | `tomato` | `>= 0.65` |
| `onion` | `onion` | `>= 0.65` |
| `garlic` | `garlic` | `>= 0.65` |
| `potato` | `potato` | `>= 0.65` |
| `carrot` | `carrot` | `>= 0.65` |
| `green-chilli` | `green-chilli` | `>= 0.65` |
| `cabbage` | `cabbage` | `>= 0.65` |
| `other` | `null` (rejected) | Triggers uncertainty fallback |

## Confidence & Fallback Rules

- Predictions below `0.65`, mapped to `other`, or unmapped labels never auto-fill a vegetable; the scanner displays a localized uncertainty message (`farmer.scan.uncertain_msg`) and directs the farmer to scan again or select manually.
- When `GET /api/agriculture/recognition-status` reports `available: false` (`model_missing`, `invalid_manifest`, or `checksum_mismatch`), the browser skips loading `vision_bundle.mjs` and keeps manual selection active.
- `BlazeFace` remains isolated for identity camera verification (`existingFaceModelExcluded: true`).
