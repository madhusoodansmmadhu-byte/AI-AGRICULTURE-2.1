const CATALOG_IDS = new Set([
  'tomato',
  'onion',
  'garlic',
  'potato',
  'carrot',
  'green-chilli',
  'cabbage',
]);

let classifierInstance = null;
let initPromise = null;
let loadedManifest = null;
let lastRuntimeStatus = 'browser_initialization_pending';

export function mapClassifierPrediction(categories, {
  threshold = 0.65,
  labelMap = null,
} = {}) {
  if (!Array.isArray(categories) || categories.length === 0) {
    return {
      confident: false,
      reason: 'no_predictions',
      vegetableId: null,
      rawLabel: null,
      score: 0,
    };
  }

  const top = categories[0];
  const rawLabel = String(top?.categoryName || top?.displayName || '').trim().toLowerCase();
  const score = Number(top?.score ?? 0);

  if (!rawLabel || rawLabel === 'other' || rawLabel === 'unknown') {
    return {
      confident: false,
      reason: 'other_class',
      vegetableId: null,
      rawLabel: rawLabel || 'other',
      score,
    };
  }

  const mapped = labelMap && Object.hasOwn(labelMap, rawLabel)
    ? labelMap[rawLabel]
    : (CATALOG_IDS.has(rawLabel) ? rawLabel : null);

  if (!mapped || !CATALOG_IDS.has(mapped)) {
    return {
      confident: false,
      reason: 'unsupported_label',
      vegetableId: null,
      rawLabel,
      score,
    };
  }

  if (!Number.isFinite(score) || score < threshold) {
    return {
      confident: false,
      reason: 'low_confidence',
      vegetableId: mapped,
      rawLabel,
      score,
    };
  }

  return {
    confident: true,
    reason: 'matched',
    vegetableId: mapped,
    rawLabel,
    score,
  };
}

export function getClassifierRuntimeState() {
  return {
    initialized: Boolean(classifierInstance),
    status: lastRuntimeStatus,
    threshold: loadedManifest?.confidenceThreshold ?? 0.65,
  };
}

export async function initVegetableClassifier({
  statusInfo,
  wasmRoot = '/vendor/mediapipe/wasm',
  visionLoader = null,
} = {}) {
  if (classifierInstance) {
    lastRuntimeStatus = 'browser_initialized';
    return { initialized: true, status: 'browser_initialized', manifest: loadedManifest };
  }
  if (!statusInfo?.available) {
    lastRuntimeStatus = statusInfo?.status || 'model_missing';
    return { initialized: false, status: lastRuntimeStatus };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const manifestRes = await fetch(statusInfo.manifestUrl || '/models/vegetable-classifier-manifest.json');
      if (!manifestRes.ok) {
        lastRuntimeStatus = 'invalid_manifest';
        return { initialized: false, status: 'invalid_manifest' };
      }
      loadedManifest = await manifestRes.json();

      const visionMod = typeof visionLoader === 'function'
        ? await visionLoader()
        : await import('/vendor/mediapipe/vision_bundle.mjs');
      const vision = await visionMod.FilesetResolver.forVisionTasks(wasmRoot);
      classifierInstance = await visionMod.ImageClassifier.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: statusInfo.modelUrl || '/models/vegetable_classifier.tflite',
        },
        runningMode: 'IMAGE',
        maxResults: 3,
      });

      lastRuntimeStatus = 'browser_initialized';
      return { initialized: true, status: 'browser_initialized', manifest: loadedManifest };
    } catch (err) {
      classifierInstance = null;
      lastRuntimeStatus = 'runtime_error';
      return {
        initialized: false,
        status: 'runtime_error',
        error: err?.message || 'classifier_init_failed',
      };
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function classifyVegetableImage(imageSource) {
  if (!classifierInstance) {
    return {
      available: false,
      status: lastRuntimeStatus,
      confident: false,
      reason: 'classifier_not_initialized',
      vegetableId: null,
      score: 0,
    };
  }

  try {
    const result = classifierInstance.classify(imageSource);
    const categories = result?.classifications?.[0]?.categories || [];
    const mapped = mapClassifierPrediction(categories, {
      threshold: loadedManifest?.confidenceThreshold ?? 0.65,
      labelMap: loadedManifest?.labelToCatalogMap || null,
    });
    return {
      available: true,
      status: 'classified',
      ...mapped,
      topCategories: categories.slice(0, 3).map((c) => ({
        label: c.categoryName || c.displayName || '',
        score: Number(c.score ?? 0),
      })),
    };
  } catch (err) {
    return {
      available: false,
      status: 'inference_error',
      confident: false,
      reason: 'inference_error',
      error: err?.message || 'inference_failed',
      vegetableId: null,
      score: 0,
    };
  }
}

export function closeVegetableClassifier() {
  if (classifierInstance) {
    try { classifierInstance.close(); } catch {}
    classifierInstance = null;
  }
  if (lastRuntimeStatus === 'browser_initialized') {
    lastRuntimeStatus = 'browser_initialization_pending';
  }
}
