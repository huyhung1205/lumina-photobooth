import { useCallback, useEffect, useRef, useState } from 'react';

export interface CameraDevice {
  deviceId: string;
  label: string;
}

export type CameraStatus = 'initializing' | 'ready' | 'denied' | 'unavailable';

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState<CameraStatus>('initializing');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isMirrored, setIsMirrored] = useState<boolean>(true);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
        }));
      setDevices(videoInputs);
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  const startCamera = useCallback(
    async (opts?: { facing?: 'user' | 'environment'; deviceId?: string }) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unavailable');
        setErrorMsg('Trình duyệt hoặc kết nối không hỗ trợ Camera API (cần HTTPS).');
        return;
      }

      setStatus('initializing');
      setErrorMsg('');
      stopStream();

      const targetFacing = opts?.facing ?? facingMode;
      const targetDeviceId = opts?.deviceId;

      const videoConstraints: MediaTrackConstraints = targetDeviceId
        ? {
            deviceId: { exact: targetDeviceId },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          }
        : {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setStatus('ready');
        await refreshDevices();
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('denied');
          setErrorMsg(
            'Bạn đã từ chối quyền truy cập Camera. Vui lòng cấp quyền hoặc dùng chế độ Tải ảnh lên.'
          );
        } else {
          setStatus('unavailable');
          setErrorMsg(
            'Không tìm thấy Camera khả dụng trên thiết bị này. Bạn có thể chuyển sang chế độ Tải ảnh lên.'
          );
        }
      }
    },
    [facingMode, refreshDevices, stopStream]
  );

  useEffect(() => {
    startCamera({ facing: facingMode });
    return () => {
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchFacingMode = useCallback(() => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    setSelectedDeviceId('');
    setIsMirrored(next === 'user');
    startCamera({ facing: next });
  }, [facingMode, startCamera]);

  const selectDevice = useCallback(
    (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      startCamera({ deviceId });
    },
    [startCamera]
  );

  /**
   * Captures a high-resolution snapshot from the live video stream,
   * respecting mirror setting and preserving natural video aspect ratio.
   */
  const captureSnapshot = useCallback(
    (maxWidth = 1440): string | null => {
      const video = videoRef.current;
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
        return null;
      }

      const scale = Math.min(1, maxWidth / video.videoWidth);
      const w = Math.round(video.videoWidth * scale);
      const h = Math.round(video.videoHeight * scale);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.save();
      if (isMirrored) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();

      return canvas.toDataURL('image/jpeg', 0.94);
    },
    [isMirrored]
  );

  return {
    videoRef,
    status,
    errorMsg,
    facingMode,
    devices,
    selectedDeviceId,
    isMirrored,
    setIsMirrored,
    switchFacingMode,
    selectDevice,
    retryCamera: () => startCamera({ facing: facingMode, deviceId: selectedDeviceId || undefined }),
    captureSnapshot,
  };
}
