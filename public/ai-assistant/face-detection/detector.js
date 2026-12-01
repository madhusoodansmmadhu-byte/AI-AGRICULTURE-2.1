import { FaceDetector, FilesetResolver } from '/vendor/mediapipe/vision_bundle.mjs';

let detectorInstance = null;

export async function initFaceDetector() {
  if (detectorInstance) return detectorInstance;
  try {
    const vision = await FilesetResolver.forVisionTasks('/vendor/mediapipe/wasm');
    detectorInstance = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/models/blaze_face_short_range.tflite',
      },
      runningMode: 'VIDEO',
      minDetectionConfidence: 0.55,
    });
    return detectorInstance;
  } catch (err) {
    const error = new Error(err?.message || 'Model initialization failed');
    error.code = 'model_failed';
    throw error;
  }
}

export function detectFacesInFrame(detector, videoElement, timestampMs) {
  if (!detector || !videoElement || videoElement.readyState < 2) {
    return { count: 0, detections: [] };
  }
  const result = detector.detectForVideo(videoElement, timestampMs);
  const detections = Array.isArray(result?.detections) ? result.detections : [];
  return { count: detections.length, detections };
}

export function closeFaceDetector() {
  if (detectorInstance) {
    try { detectorInstance.close(); } catch {}
    detectorInstance = null;
  }
}
