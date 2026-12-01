import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../backend/app.js';
import {
  ALL_CLASSIFIER_LABELS,
  SUPPORTED_VEGETABLE_IDS,
  VegetableRecognitionService,
  validateClassifierManifest,
} from '../../backend/ai/vegetable-recognition/vegetable-recognition.service.js';
import {
  classifyVegetableImage,
  closeVegetableClassifier,
  getClassifierRuntimeState,
  initVegetableClassifier,
  mapClassifierPrediction,
} from '../../public/farmer/js/vegetable-classifier.js';

const root = new URL('../../', import.meta.url);
let tempDir;
let server;
let origin;
let prevDemoMode;

before(async () => {
  prevDemoMode = process.env.DEMO_MODE;
  process.env.DEMO_MODE = 'true';
  tempDir = await mkdtemp(join(tmpdir(), 'agri-phase8-'));

  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  origin = `http://127.0.0.1:${port}`;
});

after(async () => {
  closeVegetableClassifier();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await rm(tempDir, { recursive: true, force: true });
  if (prevDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = prevDemoMode;
});

test('Phase 8: Missing .tflite vegetable model reports model_missing and keeps BlazeFace separate', async () => {
  const missingModelPath = join(tempDir, 'missing_vegetable_classifier.tflite');
  const service = new VegetableRecognitionService({
    modelPath: missingModelPath,
    manifestPath: 'public/models/vegetable-classifier-manifest.json',
  });

  const status = await service.getStatus();
  assert.equal(status.available, false);
  assert.equal(status.status, 'model_missing');
  assert.equal(status.runtime, 'mediapipe-image-classifier');
  assert.equal(status.modelPresent, false);
  assert.equal(status.existingFaceModelExcluded, true);
  assert.deepEqual(status.supportedVegetables, [...SUPPORTED_VEGETABLE_IDS]);
  assert.deepEqual(status.allLabels, [...ALL_CLASSIFIER_LABELS]);

  const res = await fetch(`${origin}/api/agriculture/recognition-status`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.runtime, 'mediapipe-image-classifier');
  assert.equal(body.existingFaceModelExcluded, true);
  assert.equal(Object.hasOwn(body, 'modelPath'), false);
});

test('Phase 8: Validatable manifest + matching SHA-256 model validates metadata; mismatch and bad manifests fail safely', async () => {
  const modelBytes = Buffer.from('mock-tflite-model-bytes-for-checksum-verification');
  const expectedSha256 = crypto.createHash('sha256').update(modelBytes).digest('hex');

  const testModelPath = join(tempDir, 'vegetable_classifier.tflite');
  const testManifestPath = join(tempDir, 'manifest.json');
  await writeFile(testModelPath, modelBytes);

  const labelToCatalogMap = Object.fromEntries(SUPPORTED_VEGETABLE_IDS.map((id) => [id, id]));
  labelToCatalogMap.other = null;

  const validManifest = {
    modelName: 'ai-agri-vegetable-classifier',
    modelVersion: '1.0.0-test',
    runtime: 'mediapipe-image-classifier',
    confidenceThreshold: 0.65,
    labels: [...ALL_CLASSIFIER_LABELS],
    labelToCatalogMap,
    sha256: expectedSha256,
  };
  await writeFile(testManifestPath, JSON.stringify(validManifest));

  const validService = new VegetableRecognitionService({
    modelPath: testModelPath,
    manifestPath: testManifestPath,
  });
  const okStatus = await validService.getStatus();
  assert.equal(okStatus.available, true);
  assert.equal(okStatus.status, 'model_metadata_validated');
  assert.equal(okStatus.metadataValidated, true);
  assert.equal(okStatus.browserInitializationPending, true);
  assert.equal(okStatus.modelSizeBytes, modelBytes.length);

  // Checksum mismatch
  const badShaManifest = { ...validManifest, sha256: '0'.repeat(64) };
  await writeFile(testManifestPath, JSON.stringify(badShaManifest));
  const mismatchStatus = await validService.getStatus();
  assert.equal(mismatchStatus.available, false);
  assert.equal(mismatchStatus.status, 'checksum_mismatch');

  // Invalid manifest structure (missing green-chilli)
  const invalidCheck = validateClassifierManifest({
    ...validManifest,
    labels: ['tomato', 'other'],
  });
  assert.equal(invalidCheck.valid, false);
  await writeFile(testManifestPath, JSON.stringify({ ...validManifest, labels: ['tomato', 'other'] }));
  const badManifestStatus = await validService.getStatus();
  assert.equal(badManifestStatus.available, false);
  assert.equal(badManifestStatus.status, 'invalid_manifest');
});

test('Phase 8: mapClassifierPrediction maps all 7 supported vegetables and rejects low-confidence, other, and unsupported objects', () => {
  for (const vegId of SUPPORTED_VEGETABLE_IDS) {
    const res = mapClassifierPrediction([{ categoryName: vegId, score: 0.88 }]);
    assert.equal(res.confident, true);
    assert.equal(res.reason, 'matched');
    assert.equal(res.vegetableId, vegId);
    assert.equal(res.score, 0.88);
  }

  const lowConf = mapClassifierPrediction([{ categoryName: 'tomato', score: 0.42 }], { threshold: 0.65 });
  assert.equal(lowConf.confident, false);
  assert.equal(lowConf.reason, 'low_confidence');
  assert.equal(lowConf.vegetableId, 'tomato');

  const otherRes = mapClassifierPrediction([{ categoryName: 'other', score: 0.94 }]);
  assert.equal(otherRes.confident, false);
  assert.equal(otherRes.reason, 'other_class');
  assert.equal(otherRes.vegetableId, null);

  const unsupportedRes = mapClassifierPrediction([{ categoryName: 'capsicum', score: 0.91 }]);
  assert.equal(unsupportedRes.confident, false);
  assert.equal(unsupportedRes.reason, 'unsupported_label');
  assert.equal(unsupportedRes.vegetableId, null);

  const emptyRes = mapClassifierPrediction([]);
  assert.equal(emptyRes.confident, false);
  assert.equal(emptyRes.reason, 'no_predictions');
});

test('Phase 8: Browser classifier lazy-initialization skips missing model and runs cleanly with mocked MediaPipe runtime', async () => {
  closeVegetableClassifier();

  const skipped = await initVegetableClassifier({
    statusInfo: { available: false, status: 'model_missing' },
  });
  assert.equal(skipped.initialized, false);
  assert.equal(skipped.status, 'model_missing');
  assert.equal(getClassifierRuntimeState().initialized, false);

  const prevFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({
      confidenceThreshold: 0.65,
      labelToCatalogMap: {
        tomato: 'tomato',
        onion: 'onion',
        garlic: 'garlic',
        potato: 'potato',
        carrot: 'carrot',
        'green-chilli': 'green-chilli',
        cabbage: 'cabbage',
        other: null,
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

  let closed = false;
  try {
    const initOk = await initVegetableClassifier({
      statusInfo: { available: true, modelUrl: '/models/vegetable_classifier.tflite', manifestUrl: '/models/vegetable-classifier-manifest.json' },
      visionLoader: async () => ({
        FilesetResolver: { forVisionTasks: async () => ({ wasm: true }) },
        ImageClassifier: {
          createFromOptions: async () => ({
            classify: () => ({
              classifications: [{
                categories: [
                  { categoryName: 'green-chilli', score: 0.81 },
                  { categoryName: 'other', score: 0.12 },
                ],
              }],
            }),
            close: () => { closed = true; },
          }),
        },
      }),
    });

    assert.equal(initOk.initialized, true);
    assert.equal(initOk.status, 'browser_initialized');

    const pred = classifyVegetableImage({ width: 224, height: 224 });
    assert.equal(pred.available, true);
    assert.equal(pred.confident, true);
    assert.equal(pred.vegetableId, 'green-chilli');
    assert.equal(pred.score, 0.81);
  } finally {
    globalThis.fetch = prevFetch;
    closeVegetableClassifier();
  }

  assert.equal(closed, true);
  assert.equal(getClassifierRuntimeState().initialized, false);
});

test('Phase 8: HTTP routes, Scan Vegetable HTML, CSP wasm-unsafe-eval, and private training artifacts', async () => {
  const manifestRes = await fetch(`${origin}/models/vegetable-classifier-manifest.json`);
  assert.equal(manifestRes.status, 200);
  const manifest = await manifestRes.json();
  assert.equal(manifest.runtime, '@mediapipe/tasks-vision@^1.2.3 ImageClassifier');
  assert.equal(manifest.modelPresent, false);
  assert.deepEqual([...manifest.labels].sort(), [...ALL_CLASSIFIER_LABELS].sort());

  const scanRes = await fetch(`${origin}/farmer/pages/scan-vegetable.html`);
  assert.equal(scanRes.status, 200);
  const csp = scanRes.headers.get('content-security-policy') || '';
  assert.match(csp, /script-src 'self' 'wasm-unsafe-eval'/);
  const html = await scanRes.text();
  assert.equal(/\sstyle="/i.test(html), false);
  assert.match(html, /id="recognition-result-card"/);
  assert.match(html, /id="rec-confirm-btn"/);

  // Training pipeline exists on disk outside public/ and returns 404 over HTTP
  const readmeDisk = await readFile(new URL('./training/vegetable-classifier/README.md', root), 'utf8');
  assert.match(readmeDisk, /Capsicum/i);
  const privateHttp = await fetch(`${origin}/training/vegetable-classifier/prepare-dataset.py`);
  assert.equal(privateHttp.status, 404);
});
