export async function startCamera(videoElement) {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    const error = new Error('Camera API unavailable');
    error.code = 'camera_unavailable';
    throw error;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
  } catch (err) {
    const error = new Error(err?.message || 'Camera access failed');
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      error.code = 'permission_denied';
    } else {
      error.code = 'camera_unavailable';
    }
    throw error;
  }

  videoElement.srcObject = stream;
  await videoElement.play().catch(() => {});
  return stream;
}

export function stopCamera(stream, videoElement) {
  if (stream) {
    for (const track of stream.getTracks()) {
      try { track.stop(); } catch {}
    }
  }
  if (videoElement) {
    try { videoElement.pause(); } catch {}
    videoElement.srcObject = null;
  }
}
