import React, { useEffect, useRef } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Grid3X3,
  RefreshCw,
  Timer,
  Upload,
  Zap,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { FilterAdjustments } from '../types/photobooth';
import { CameraDevice, CameraStatus } from '../hooks/useCamera';
import { applyFilterToCanvas } from '../utils/filters';
import { drawImageCover } from '../utils/exportPhotobooth';

interface LiveViewfinderProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  status: CameraStatus;
  errorMsg: string;
  devices: CameraDevice[];
  selectedDeviceId: string;
  isMirrored: boolean;
  showGrid: boolean;
  flashMode: 'off' | 'white' | 'warm';
  countdownSec: number;
  activeCountdown: number | null;
  isShooting: boolean;
  flashActive: boolean;
  adjustments: FilterAdjustments;
  currentSlotIndex: number;
  totalSlots: number;
  uploadMode: boolean;
  onToggleMirror: () => void;
  onToggleGrid: () => void;
  onCycleFlash: () => void;
  onCycleCountdown: () => void;
  onSwitchFacing: () => void;
  onSelectDevice: (id: string) => void;
  onRetryCamera: () => void;
  onStartCapture: () => void;
  onUploadFiles: (files: FileList | null) => void;
  onToggleUploadMode: () => void;
}

export const LiveViewfinder: React.FC<LiveViewfinderProps> = ({
  videoRef,
  status,
  errorMsg,
  devices,
  selectedDeviceId,
  isMirrored,
  showGrid,
  flashMode,
  countdownSec,
  activeCountdown,
  isShooting,
  flashActive,
  adjustments,
  currentSlotIndex,
  totalSlots,
  uploadMode,
  onToggleMirror,
  onToggleGrid,
  onCycleFlash,
  onCycleCountdown,
  onSwitchFacing,
  onSelectDevice,
  onRetryCamera,
  onStartCapture,
  onUploadFiles,
  onToggleUploadMode,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Real-time WYSIWYG pixel filter preview on Canvas (works identically on iOS Safari)
  useEffect(() => {
    let animId = 0;
    let lastTime = 0;
    const offscreen = document.createElement('canvas');
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });

    const renderFrame = (now: number) => {
      animId = requestAnimationFrame(renderFrame);
      if (now - lastTime < 33) return; // ~30fps cap to preserve mobile battery
      lastTime = now;

      const video = videoRef.current;
      const canvas = previewCanvasRef.current;
      if (!video || !canvas || !offCtx) return;
      if (video.readyState < 2 || video.videoWidth === 0) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Downscale slightly when heavy pixel filters are active for smooth 30fps on mobile
      const hasHeavyFilter =
        adjustments.filterId !== 'original' ||
        adjustments.brightness !== 0 ||
        adjustments.contrast !== 0 ||
        adjustments.smoothness !== 0;

      const targetW = Math.min(hasHeavyFilter ? 480 : 720, Math.round(rect.width * 1.25));
      const targetH = Math.round((targetW * rect.height) / rect.width);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      offscreen.width = targetW;
      offscreen.height = targetH;

      offCtx.save();
      if (isMirrored) {
        offCtx.translate(targetW, 0);
        offCtx.scale(-1, 1);
      }
      // Draw center-cropped video onto offscreen canvas
      const vRatio = video.videoWidth / video.videoHeight;
      const cRatio = targetW / targetH;
      let sx = 0;
      let sy = 0;
      let sw = video.videoWidth;
      let sh = video.videoHeight;
      if (vRatio > cRatio) {
        sw = video.videoHeight * cRatio;
        sx = (video.videoWidth - sw) / 2;
      } else {
        sh = video.videoWidth / cRatio;
        sy = (video.videoHeight - sh) / 2;
      }
      offCtx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
      offCtx.restore();

      if (hasHeavyFilter) {
        applyFilterToCanvas(offCtx, targetW, targetH, adjustments);
      }

      drawImageCover(ctx, offscreen, 0, 0, targetW, targetH);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animId);
  }, [adjustments, isMirrored, videoRef]);

  return (
    <div className="relative flex flex-col w-full h-full bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-800/80 shadow-2xl">
      {/* Hidden native video element feeding the Canvas */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="hidden"
      />

      {/* Top Floating Camera Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto bg-zinc-900/75 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/10">
          <span className="inline-block w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span className="text-xs font-medium text-zinc-100">
            Ô {Math.min(currentSlotIndex + 1, totalSlots)}/{totalSlots}
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {devices.length > 1 && !uploadMode && (
            <select
              aria-label="Chọn camera"
              value={selectedDeviceId}
              onChange={(e) => onSelectDevice(e.target.value)}
              className="hidden sm:block bg-zinc-900/80 backdrop-blur-md text-xs text-zinc-100 border border-white/10 rounded-full px-2.5 py-1.5 outline-none"
            >
              <option value="">Mặc định</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label.slice(0, 24)}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onCycleCountdown}
            title="Hẹn giờ chụp"
            className="flex items-center gap-1 bg-zinc-900/75 hover:bg-zinc-800 backdrop-blur-md text-xs font-medium text-zinc-100 px-2.5 py-1.5 rounded-full border border-white/10 transition"
          >
            <Timer className="w-3.5 h-3.5 text-rose-400" />
            <span>{countdownSec === 0 ? 'Tắt' : `${countdownSec}s`}</span>
          </button>

          <button
            type="button"
            onClick={onCycleFlash}
            title="Đèn Flash màn hình"
            className={`flex items-center gap-1 backdrop-blur-md text-xs font-medium px-2.5 py-1.5 rounded-full border transition ${
              flashMode !== 'off'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-zinc-900/75 border-white/10 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {flashMode === 'off' ? 'Flash' : flashMode === 'white' ? 'Trắng' : 'Ấm'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMirror}
            title="Lật gương"
            className={`p-1.5 rounded-full backdrop-blur-md border transition ${
              isMirrored
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                : 'bg-zinc-900/75 border-white/10 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <FlipHorizontal2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleGrid}
            title="Lưới bố cục 1/3"
            className={`p-1.5 rounded-full backdrop-blur-md border transition ${
              showGrid
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                : 'bg-zinc-900/75 border-white/10 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Viewfinder Surface */}
      <div className="relative flex-1 w-full h-full bg-zinc-900 flex items-center justify-center overflow-hidden">
        {uploadMode || status === 'denied' || status === 'unavailable' ? (
          <div className="flex flex-col items-center justify-center text-center p-6 max-w-sm gap-4">
            <div className="w-14 h-14 rounded-2xl bg-zinc-800 flex items-center justify-center border border-zinc-700">
              {uploadMode ? (
                <Upload className="w-7 h-7 text-rose-400" />
              ) : (
                <AlertCircle className="w-7 h-7 text-amber-400" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-100">
                {uploadMode ? 'Chế độ Tải ảnh lên' : 'Không thể truy cập Camera'}
              </h3>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                {uploadMode
                  ? `Chọn tối đa ${totalSlots} ảnh từ thư viện thiết bị để ghép vào khung mẫu Photobooth.`
                  : errorMsg}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold shadow-lg shadow-rose-500/25 transition"
              >
                <Upload className="w-4 h-4" />
                Chọn ảnh từ máy
              </button>
              {!uploadMode && (
                <button
                  type="button"
                  onClick={onRetryCamera}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium transition"
                >
                  <RefreshCw className="w-4 h-4" />
                  Thử lại
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <canvas
              ref={previewCanvasRef}
              className="w-full h-full object-cover"
            />
            {status === 'initializing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm gap-3">
                <Sparkles className="w-7 h-7 text-rose-400 animate-spin" />
                <span className="text-xs text-zinc-300">Đang khởi động Studio Camera...</span>
              </div>
            )}
          </>
        )}

        {/* Rule of Thirds Grid Overlay */}
        {showGrid && !uploadMode && status === 'ready' && (
          <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="border border-white/15" />
            ))}
          </div>
        )}

        {/* Countdown Overlay */}
        {activeCountdown !== null && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/25 backdrop-blur-[1px] pointer-events-none">
            <span className="text-8xl font-black text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)] animate-ping">
              {activeCountdown}
            </span>
          </div>
        )}

        {/* Screen Flash Overlay */}
        {flashActive && (
          <div
            className={`fixed inset-0 z-50 pointer-events-none transition-opacity duration-150 ${
              flashMode === 'warm' ? 'bg-amber-100' : 'bg-white'
            }`}
          />
        )}
      </div>

      {/* Bottom Shutter Control Bar */}
      <div className="relative z-20 flex items-center justify-between px-5 py-3.5 bg-zinc-950/90 border-t border-zinc-800/80">
        <button
          type="button"
          onClick={onToggleUploadMode}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-2.5 py-1.5 rounded-xl transition ${
            uploadMode
              ? 'text-rose-400 bg-rose-500/15'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
          }`}
        >
          <Upload className="w-5 h-5" />
          <span>{uploadMode ? 'Dùng Cam' : 'Tải ảnh'}</span>
        </button>

        <button
          type="button"
          disabled={isShooting || (status !== 'ready' && !uploadMode)}
          onClick={() => (uploadMode ? fileInputRef.current?.click() : onStartCapture())}
          aria-label="Chụp ảnh"
          className="group relative flex items-center justify-center w-16 h-16 rounded-full border-4 border-white/90 bg-rose-500 hover:bg-rose-400 active:scale-95 disabled:opacity-40 transition shadow-lg shadow-rose-500/30"
        >
          {isShooting ? (
            <span className="w-5 h-5 rounded-sm bg-white animate-pulse" />
          ) : (
            <Camera className="w-7 h-7 text-white" />
          )}
        </button>

        <button
          type="button"
          onClick={onSwitchFacing}
          disabled={uploadMode}
          className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 px-2.5 py-1.5 rounded-xl disabled:opacity-40 transition"
        >
          <RefreshCw className="w-5 h-5" />
          <span>Đổi Cam</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
};
