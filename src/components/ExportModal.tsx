import React, { useEffect, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  Share2,
  X,
  Loader2,
  Check,
} from 'lucide-react';
import {
  CapturedSlot,
  CustomFrameConfig,
  DoodleStroke,
  FilterAdjustments,
  FrameTheme,
  GeneratedFrameEntry,
  PhotoboothLayout,
  PlacedSticker,
  TextOverlayConfig,
} from '../types/photobooth';
import {
  buildExportFilename,
  canvasToBlob,
  exportAnimatedStripGif,
  renderPhotoboothCanvas,
  triggerBlobDownload,
} from '../utils/exportPhotobooth';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  layout: PhotoboothLayout;
  theme: FrameTheme;
  templateFrame?: GeneratedFrameEntry | null;
  customFrame: CustomFrameConfig;
  slots: Array<CapturedSlot | null>;
  adjustments: FilterAdjustments;
  stickers: PlacedSticker[];
  doodles: DoodleStroke[];
  textConfig: TextOverlayConfig;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  layout,
  theme,
  templateFrame,
  customFrame,
  slots,
  adjustments,
  stickers,
  doodles,
  textConfig,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isExportingGif, setIsExportingGif] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const hasMotionFrames = slots.some((s) => (s?.motionFrames?.length ?? 0) > 1);

  useEffect(() => {
    if (!isOpen) return;
    let revoked = false;
    let objectUrl = '';

    setIsRendering(true);
    // Pixel ratio ~1.5x–2x on base layout (capped safely under 3600px in renderPhotoboothCanvas)
    const exportScale = templateFrame
      ? 1.5
      : layout.canvasHeight > 2000
        ? 1.5
        : 2;

    renderPhotoboothCanvas({
      layout,
      theme,
      templateFrame,
      customFrame,
      slots,
      adjustments,
      stickers,
      doodles,
      textConfig,
      scale: exportScale,
    })
      .then((canvas) => canvasToBlob(canvas, 'image/png'))
      .then((blob) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(blob);
        setPngBlob(blob);
        setPreviewUrl(objectUrl);
      })
      .finally(() => {
        if (!revoked) setIsRendering(false);
      });

    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [
    isOpen,
    layout,
    theme,
    templateFrame,
    customFrame,
    slots,
    adjustments,
    stickers,
    doodles,
    textConfig,
  ]);

  if (!isOpen) return null;

  const filename = buildExportFilename(layout.id, 'png');
  const canWebShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  const handleSavePng = () => {
    if (!pngBlob) return;
    triggerBlobDownload(pngBlob, filename);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleShareIos = async () => {
    if (!pngBlob) return;
    const file = new File([pngBlob], filename, { type: 'image/png' });
    if (canWebShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Lumina Photobooth',
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      handleSavePng();
    }
  };

  const handleExportGif = async () => {
    setIsExportingGif(true);
    try {
      const gifBlob = await exportAnimatedStripGif({
        layout,
        theme,
        templateFrame,
        customFrame,
        slots,
        adjustments,
        stickers,
        doodles,
        textConfig,
      });
      triggerBlobDownload(gifBlob, buildExportFilename(layout.id, 'gif'));
    } finally {
      setIsExportingGif(false);
    }
  };

  const handleDownloadIndividual = async () => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s) continue;
      const res = await fetch(s.rawDataUrl);
      const blob = await res.blob();
      triggerBlobDownload(blob, `Lumina_Shot_${i + 1}.jpg`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div>
            <h2 className="text-base font-bold text-white">Bản in Photobooth</h2>
            <p className="text-xs text-zinc-400">
              {templateFrame ? templateFrame.name : `${layout.name} • ${theme.name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center gap-4">
          {isRendering ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
              <span className="text-xs text-zinc-400">Đang kết xuất ảnh chất lượng cao...</span>
            </div>
          ) : (
            <>
              <img
                src={previewUrl}
                alt="Photobooth Export Preview"
                className="max-h-[46dvh] w-auto rounded-xl shadow-2xl ring-1 ring-white/15 object-contain"
              />
              <p className="text-[11px] text-zinc-400 text-center">
                Mẹo iPhone/iPad: Nhấn giữ trực tiếp vào ảnh phía trên để chọn{' '}
                <strong className="text-zinc-200">Lưu vào Ảnh</strong> hoặc dùng nút Chia sẻ bên dưới.
              </p>
            </>
          )}
        </div>

        <div className="p-4 bg-zinc-950/90 border-t border-zinc-800 flex flex-col gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!pngBlob || isRendering}
              onClick={handleSavePng}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold text-sm shadow-lg shadow-rose-500/25 transition"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  Đã tải xuống!
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Lưu ảnh PNG
                </>
              )}
            </button>

            {canWebShare && (
              <button
                type="button"
                disabled={!pngBlob || isRendering}
                onClick={handleShareIos}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white font-semibold text-sm transition"
              >
                <Share2 className="w-4 h-4 text-rose-400" />
                Lưu vào Ảnh / Chia sẻ
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadIndividual}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 transition"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Lưu từng ảnh gốc
            </button>

            <button
              type="button"
              disabled={!hasMotionFrames || isExportingGif}
              onClick={handleExportGif}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 disabled:opacity-40 transition"
              title={
                hasMotionFrames
                  ? 'Xuất dải ảnh GIF động từ khoảnh khắc trước khi bấm máy'
                  : 'Chỉ khả dụng khi chụp bằng Camera trực tiếp'
              }
            >
              {isExportingGif ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Film className="w-3.5 h-3.5 text-amber-400" />
              )}
              Xuất Live GIF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
