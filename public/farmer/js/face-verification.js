import { Assistant } from '/ai-assistant/assistant.js';
import { message } from '/ai-assistant/voice/language-manager.js';
import { startCamera, stopCamera } from '/ai-assistant/face-detection/camera.js';
import { closeFaceDetector, detectFacesInFrame, initFaceDetector } from '/ai-assistant/face-detection/detector.js';
import { AuthApi, loadChallengeState, saveChallengeState } from './auth-api.js';

const challenge = loadChallengeState();
if (!challenge?.challengeId || challenge.method !== 'camera') {
  location.replace('/farmer/pages/register.html');
}

const videoEl = document.getElementById('camera-video');
const guidesEl = document.getElementById('camera-guides');
const statusEl = document.getElementById('camera-status');
const startBtn = document.getElementById('camera-start-btn');
const verifyBtn = document.getElementById('face-verify-btn');

let activeStream = null;
let detector = null;
let loopId = null;
let lastFrameTime = 0;
let stableFrames = 0;
let lastAnnouncementState = '';
let isActive = true;

function setStatus(key, fallback, styleClass = 'notice') {
  if (!statusEl) return;
  const localized = message(key, {}, 'farmer')?.text;
  statusEl.textContent = localized || fallback;
  statusEl.className = styleClass;
}

function speakOnce(stateKey, voiceKey) {
  if (lastAnnouncementState === stateKey) return;
  lastAnnouncementState = stateKey;
  if (voiceKey) void Assistant.speak(voiceKey);
}

function cleanupCamera() {
  isActive = false;
  if (loopId) {
    cancelAnimationFrame(loopId);
    loopId = null;
  }
  stopCamera(activeStream, videoEl);
  activeStream = null;
  closeFaceDetector();
  detector = null;
}

async function runDetectionLoop(now) {
  if (!isActive || !activeStream || !detector) return;
  if (now - lastFrameTime >= 160) {
    lastFrameTime = now;
    try {
      const { count } = detectFacesInFrame(detector, videoEl, now);
      if (count === 0) {
        stableFrames = 0;
        guidesEl?.classList.remove('is-ready');
        if (verifyBtn) verifyBtn.disabled = true;
        setStatus('farmer.face.status_no_face', 'No face detected. Position your face in the frame.', 'notice');
        speakOnce('no_face', 'farmer.no_face');
      } else if (count > 1) {
        stableFrames = 0;
        guidesEl?.classList.remove('is-ready');
        if (verifyBtn) verifyBtn.disabled = true;
        setStatus('farmer.face.status_multiple', 'Multiple faces detected. Keep only one face visible.', 'notice notice-error');
        speakOnce('multiple', 'farmer.multiple_faces');
      } else {
        stableFrames += 1;
        if (stableFrames >= 4) {
          guidesEl?.classList.add('is-ready');
          if (verifyBtn) verifyBtn.disabled = false;
          setStatus('farmer.face.status_ready', 'Face detected. Ready for demo verification.', 'notice notice-success');
          speakOnce('ready', 'farmer.face_ready');
        } else {
          setStatus('farmer.face.status_detecting', 'Face detected. Hold still...', 'notice');
        }
      }
    } catch {
      stableFrames = 0;
    }
  }
  if (isActive) {
    loopId = requestAnimationFrame(runDetectionLoop);
  }
}

async function beginCameraSession() {
  cleanupCamera();
  isActive = true;
  stableFrames = 0;
  lastAnnouncementState = '';
  if (verifyBtn) verifyBtn.disabled = true;
  if (startBtn) startBtn.disabled = true;

  setStatus('farmer.face.status_starting', 'Starting camera...', 'notice');
  try {
    activeStream = await startCamera(videoEl);
  } catch (error) {
    if (error.code === 'permission_denied') {
      setStatus('farmer.face.status_permission', 'Camera permission is required to continue.', 'notice notice-error');
      speakOnce('permission', 'farmer.camera_permission');
    } else {
      setStatus('farmer.face.status_unavailable', 'Camera is unavailable on this device.', 'notice notice-error');
      speakOnce('unavailable', 'farmer.camera_unavailable');
    }
    if (startBtn) startBtn.disabled = false;
    return;
  }

  setStatus('farmer.face.status_loading_model', 'Loading face detector...', 'notice');
  try {
    detector = await initFaceDetector();
  } catch {
    setStatus('farmer.face.status_model_error', 'Face detection model failed to load.', 'notice notice-error');
    cleanupCamera();
    if (startBtn) startBtn.disabled = false;
    return;
  }

  if (startBtn) startBtn.disabled = false;
  setStatus('farmer.face.status_position', 'Position your face inside the frame.', 'notice');
  loopId = requestAnimationFrame(runDetectionLoop);
}

startBtn?.addEventListener('click', () => {
  void beginCameraSession();
});

verifyBtn?.addEventListener('click', async () => {
  if (!challenge?.challengeId) return;
  verifyBtn.disabled = true;
  try {
    await AuthApi.verifyFace(challenge.challengeId, true, 1);
    cleanupCamera();
    saveChallengeState({ ...challenge, verified: true });
    await Assistant.speak('farmer.camera_verified');
    location.href = '/farmer/pages/registration-details.html';
  } catch (error) {
    setStatus('farmer.error.generic', 'Unable to complete demo verification.', 'notice notice-error');
    verifyBtn.disabled = false;
  }
});

window.addEventListener('pagehide', cleanupCamera);
window.addEventListener('beforeunload', cleanupCamera);
