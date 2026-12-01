import crypto from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const defaultModelRelativePath = 'public/models/vegetable_classifier.tflite';
const defaultManifestRelativePath = 'public/models/vegetable-classifier-manifest.json';

export const SUPPORTED_VEGETABLE_IDS = Object.freeze([
  'tomato',
  'onion',
  'garlic',
  'potato',
  'carrot',
  'green-chilli',
  'cabbage',
]);

export const ALL_CLASSIFIER_LABELS = Object.freeze([
  ...SUPPORTED_VEGETABLE_IDS,
  'other',
]);

export function validateClassifierManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, reason: 'manifest_not_object' };
  }
  if (!Array.isArray(manifest.labels)) {
    return { valid: false, reason: 'missing_labels' };
  }
  const labelSet = new Set(manifest.labels);
  for (const required of ALL_CLASSIFIER_LABELS) {
    if (!labelSet.has(required)) {
      return { valid: false, reason: `missing_label_${required}` };
    }
  }
  if (!manifest.labelToCatalogMap || typeof manifest.labelToCatalogMap !== 'object') {
    return { valid: false, reason: 'missing_label_map' };
  }
  for (const vegId of SUPPORTED_VEGETABLE_IDS) {
    if (manifest.labelToCatalogMap[vegId] !== vegId) {
      return { valid: false, reason: `invalid_mapping_${vegId}` };
    }
  }
  if (manifest.labelToCatalogMap.other !== null) {
    return { valid: false, reason: 'invalid_mapping_other' };
  }
  const threshold = Number(manifest.confidenceThreshold);
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    return { valid: false, reason: 'invalid_confidence_threshold' };
  }
  return { valid: true, threshold };
}

function resolveProjectPath(targetPath) {
  if (isAbsolute(targetPath)) return targetPath;
  return resolve(repoRoot, targetPath);
}

/**
 * Local MediaPipe ImageClassifier Availability & Manifest Validator.
 * BlazeFace (`blaze_face_short_range.tflite`) is strictly excluded.
 */
export class VegetableRecognitionService {
  constructor({
    modelPath = process.env.VEGETABLE_MODEL_PATH || defaultModelRelativePath,
    manifestPath = defaultManifestRelativePath,
  } = {}) {
    this.modelPath = resolveProjectPath(modelPath);
    this.manifestPath = resolveProjectPath(manifestPath);
  }

  async getStatus() {
    let modelPresent = false;
    let modelSizeBytes = 0;
    try {
      const info = await stat(this.modelPath);
      if (info.isFile() && info.size > 0) {
        modelPresent = true;
        modelSizeBytes = info.size;
      }
    } catch {
      modelPresent = false;
    }

    let manifest = null;
    let manifestCheck = { valid: false, reason: 'manifest_missing' };
    try {
      const raw = await readFile(this.manifestPath, 'utf8');
      manifest = JSON.parse(raw);
      manifestCheck = validateClassifierManifest(manifest);
    } catch {
      manifest = null;
    }

    let checksumValid = false;
    let checksumError = null;
    if (modelPresent && manifestCheck.valid) {
      if (typeof manifest.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(manifest.sha256)) {
        try {
          const bytes = await readFile(this.modelPath);
          const actual = crypto.createHash('sha256').update(bytes).digest('hex');
          checksumValid = actual.toLowerCase() === manifest.sha256.toLowerCase();
          if (!checksumValid) checksumError = 'checksum_mismatch';
        } catch {
          checksumError = 'checksum_unreadable';
        }
      } else {
        checksumValid = true; // Manifest does not pin a hash yet
      }
    }

    let status = 'model_missing';
    if (!modelPresent) {
      status = 'model_missing';
    } else if (!manifestCheck.valid) {
      status = 'invalid_manifest';
    } else if (checksumError) {
      status = checksumError;
    } else {
      status = 'model_metadata_validated';
    }

    const available = modelPresent && manifestCheck.valid && checksumValid;

    return {
      available,
      status,
      runtime: 'mediapipe-image-classifier',
      modelPresent,
      modelSizeBytes,
      metadataValidated: manifestCheck.valid,
      browserInitializationPending: available,
      modelUrl: '/models/vegetable_classifier.tflite',
      manifestUrl: '/models/vegetable-classifier-manifest.json',
      modelVersion: manifest?.modelVersion || '0.0.0-pending',
      confidenceThreshold: manifestCheck.valid ? manifestCheck.threshold : 0.65,
      supportedVegetables: [...SUPPORTED_VEGETABLE_IDS],
      allLabels: [...ALL_CLASSIFIER_LABELS],
      hardwareProfile: '8 GB RAM / integrated graphics',
      existingFaceModelExcluded: true,
      note: available
        ? 'Local MediaPipe vegetable model metadata validated. Browser initialization occurs on the Scan Vegetable page.'
        : 'Trained vegetable_classifier.tflite model is not installed yet. Camera capture and manual selection fallback remain active.',
    };
  }
}
