import { Assistant } from '/ai-assistant/assistant.js';
import { FarmerApi, t, vegName } from './farmer-api.js';
import { initFarmerPortalShell } from './portal-shell.js';
import {
  classifyVegetableImage,
  closeVegetableClassifier,
  initVegetableClassifier,
} from './vegetable-classifier.js';

let activeStream = null;
let vegetablesById = new Map();
let recognitionStatus = { available: false, status: 'model_missing' };
let classifierReady = false;

const videoEl = () => document.getElementById('veg-video');
const snapshotEl = () => document.getElementById('veg-snapshot');

function stopCameraResources() {
  if (activeStream) {
    for (const track of activeStream.getTracks()) {
      try { track.stop(); } catch {}
    }
    activeStream = null;
  }
  const video = videoEl();
  if (video) {
    try { video.pause(); } catch {}
    video.srcObject = null;
  }
}

function cleanupAllScannerResources() {
  stopCameraResources();
  closeVegetableClassifier();
  classifierReady = false;
}

async function ensureClassifierReady() {
  if (classifierReady) return true;
  if (!recognitionStatus?.available) return false;
  const noticeEl = document.getElementById('recognition-notice');
  if (noticeEl) {
    noticeEl.textContent = t('farmer.scan.loading_model', {}, 'Loading local MediaPipe vegetable classifier...');
  }
  const initRes = await initVegetableClassifier({ statusInfo: recognitionStatus });
  classifierReady = initRes.initialized;
  if (noticeEl) {
    noticeEl.textContent = classifierReady
      ? t('farmer.scan.model_ready', {}, 'Local MediaPipe vegetable classifier is ready on this device.')
      : t('farmer.scan.model_runtime_error', {}, 'Local classifier could not initialize. Camera capture and manual selection remain available.');
  }
  return classifierReady;
}

async function openRearOrDefaultCamera() {
  const statusEl = document.getElementById('scan-status-text');
  const resultCard = document.getElementById('recognition-result-card');
  if (resultCard) resultCard.hidden = true;

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    statusEl.textContent = t('farmer.scan.unavailable');
    void Assistant.speak('farmer.camera_unavailable');
    return;
  }

  stopCameraResources();
  try {
    activeStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    const video = videoEl();
    const snap = snapshotEl();
    snap.hidden = true;
    snap.removeAttribute('src');
    video.hidden = false;
    video.srcObject = activeStream;
    await video.play().catch(() => {});

    document.getElementById('start-camera-btn').hidden = true;
    document.getElementById('capture-veg-btn').hidden = false;
    document.getElementById('scan-again-btn').hidden = true;
    statusEl.textContent = t('farmer.scan.position_hint');

    // Lazy-initialize local MediaPipe classifier only when Scan Vegetable camera opens
    void ensureClassifierReady();
  } catch (err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      statusEl.textContent = t('farmer.scan.permission_denied');
      void Assistant.speak('farmer.camera_permission');
    } else {
      statusEl.textContent = t('farmer.scan.unavailable');
      void Assistant.speak('farmer.camera_unavailable');
    }
  }
}

function renderClassificationResult(result) {
  const resultCard = document.getElementById('recognition-result-card');
  const imgEl = document.getElementById('rec-veg-img');
  const nameEl = document.getElementById('rec-veg-name');
  const statusLabel = document.getElementById('rec-status-label');
  const scoreBadge = document.getElementById('rec-score-badge');
  const uncertainNotice = document.getElementById('rec-uncertainty-notice');
  const confirmBtn = document.getElementById('rec-confirm-btn');

  if (!resultCard) return;
  resultCard.hidden = false;

  if (!result.available) {
    imgEl.src = '/design-system/assets/images/farmer.svg';
    nameEl.textContent = t('farmer.scan.model_missing_title', {}, 'Manual Selection Required');
    statusLabel.textContent = t('farmer.scan.model_pending');
    scoreBadge.textContent = t('farmer.scan.local_only_badge', {}, 'No Model');
    uncertainNotice.hidden = true;
    confirmBtn.hidden = true;
    Assistant.updatePageContext?.({ recognitionStatus: result.status, detectedVegetableId: null });
    return;
  }

  if (result.confident && result.vegetableId && vegetablesById.has(result.vegetableId)) {
    const veg = vegetablesById.get(result.vegetableId);
    imgEl.src = veg.image;
    nameEl.textContent = vegName(veg);
    statusLabel.textContent = t('farmer.scan.local_recognized', {}, 'Locally recognized on device (MediaPipe)');
    scoreBadge.textContent = `${Math.round(result.score * 100)}%`;
    uncertainNotice.hidden = true;
    confirmBtn.href = `/farmer/pages/market-prices.html?veg=${encodeURIComponent(veg.vegetableId)}&from=sell`;
    confirmBtn.hidden = false;
    Assistant.updatePageContext?.({
      recognitionStatus: 'matched',
      detectedVegetableId: veg.vegetableId,
      confidenceScore: Number(result.score.toFixed(3)),
    });
    void Assistant.speak('recognition.result', { crop: veg.vegetableId });
  } else {
    imgEl.src = '/design-system/assets/images/farmer.svg';
    nameEl.textContent = t('farmer.scan.uncertain_title', {}, 'Uncertain / Other');
    statusLabel.textContent = t('farmer.scan.local_uncertain_label', {}, 'Below confidence threshold or unsupported object');
    scoreBadge.textContent = result.score > 0 ? `${Math.round(result.score * 100)}%` : '—';
    uncertainNotice.textContent = t(
      'farmer.scan.uncertain_msg',
      {},
      'Unable to confidently identify this vegetable. Please scan again or select manually.',
    );
    uncertainNotice.hidden = false;
    confirmBtn.hidden = true;
    Assistant.updatePageContext?.({
      recognitionStatus: result.reason || 'low_confidence',
      detectedVegetableId: null,
      confidenceScore: Number((result.score || 0).toFixed(3)),
    });
  }
}

async function captureTransientFrame() {
  const video = videoEl();
  const snap = snapshotEl();
  const statusEl = document.getElementById('scan-status-text');
  if (!video || !video.videoWidth || !video.videoHeight) return;

  // Transient in-memory canvas capture; never persisted or uploaded externally.
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  snap.src = canvas.toDataURL('image/jpeg', 0.82);
  snap.hidden = false;
  video.hidden = true;

  stopCameraResources();
  document.getElementById('capture-veg-btn').hidden = true;
  document.getElementById('scan-again-btn').hidden = false;

  if (recognitionStatus?.available) {
    statusEl.textContent = t('farmer.scan.processing', {}, 'Classifying captured image locally...');
    const ready = await ensureClassifierReady();
    if (ready) {
      const result = classifyVegetableImage(canvas);
      statusEl.textContent = t('farmer.scan.captured_hint');
      renderClassificationResult(result);
      return;
    }
  }

  statusEl.textContent = t('farmer.scan.captured_hint');
  renderClassificationResult({ available: false, status: recognitionStatus?.status || 'model_missing' });
  void Assistant.speak('farmer.scan.notice');
  document.getElementById('manual-fallback-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function initScanner() {
  const farmer = await initFarmerPortalShell({ activeNav: 'sell', backHref: '/farmer/pages/sell-vegetables.html' });
  if (!farmer) return;

  const grid = document.getElementById('scan-veg-grid');
  try {
    const [{ vegetables }, recStatus] = await Promise.all([
      FarmerApi.vegetables(),
      FarmerApi.recognitionStatus().catch(() => ({ available: false, status: 'unavailable' })),
    ]);
    recognitionStatus = recStatus;
    vegetablesById = new Map((vegetables || []).map((v) => [v.vegetableId, v]));

    const noticeEl = document.getElementById('recognition-notice');
    if (noticeEl) {
      noticeEl.textContent = recStatus.available
        ? t('farmer.scan.model_available_hint', {}, 'Local MediaPipe vegetable model is available. Tap Start Camera to scan.')
        : t('farmer.scan.model_pending');
    }

    grid.replaceChildren();
    for (const veg of vegetables) {
      const link = document.createElement('a');
      link.className = 'veg-card';
      link.href = `/farmer/pages/market-prices.html?veg=${encodeURIComponent(veg.vegetableId)}&from=sell`;
      link.style.textDecoration = 'none';
      const img = document.createElement('img');
      img.src = veg.image;
      img.alt = '';
      const name = document.createElement('span');
      name.className = 'veg-card-name';
      name.textContent = vegName(veg);
      link.append(img, name);
      link.addEventListener('click', cleanupAllScannerResources);
      grid.append(link);
    }
  } catch {}

  document.getElementById('start-camera-btn')?.addEventListener('click', () => void openRearOrDefaultCamera());
  document.getElementById('capture-veg-btn')?.addEventListener('click', () => void captureTransientFrame());
  document.getElementById('scan-again-btn')?.addEventListener('click', () => void openRearOrDefaultCamera());
  document.getElementById('rec-retry-btn')?.addEventListener('click', () => void openRearOrDefaultCamera());
  document.getElementById('rec-confirm-btn')?.addEventListener('click', cleanupAllScannerResources);
  document.getElementById('rec-manual-btn')?.addEventListener('click', () => {
    document.getElementById('manual-fallback-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  window.addEventListener('pagehide', cleanupAllScannerResources);
  window.addEventListener('beforeunload', cleanupAllScannerResources);
}

void initScanner();
