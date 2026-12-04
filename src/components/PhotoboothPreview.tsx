import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';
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
import { renderPhotoboothCanvas } from '../utils/exportPhotobooth';

interface PhotoboothPreviewProps {
  layout: PhotoboothLayout;
  theme: FrameTheme;
  templateFrame?: GeneratedFrameEntry | null;
  customFrame: CustomFrameConfig;
  slots: Array<CapturedSlot | null>;
  adjustments: FilterAdjustments;
  stickers: PlacedSticker[];
  doodles: DoodleStroke[];
  textConfig: TextOverlayConfig;
  activeTool: 'select' | 'doodle';
  brushColor: string;
  brushSize: number;
  brushNeon: boolean;
  onAddDoodle: (stroke: DoodleStroke) => void;
  onUpdateSticker: (uid: string, patch: Partial<PlacedSticker>) => void;
  onRemoveSticker: (uid: string) => void;
  onRetakeSlot: (index: number) => void;
}

export const PhotoboothPreview: React.FC<PhotoboothPreviewProps> = ({
  layout,
  theme,
  templateFrame,
  customFrame,
  slots,
  adjustments,
  stickers,
  doodles,
  textConfig,
  activeTool,
  brushColor,
  brushSize,
  brushNeon,
  onAddDoodle,
  onUpdateSticker,
  onRemoveSticker,
  onRetakeSlot,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const [selectedStickerUid, setSelectedStickerUid] = useState<string | null>(null);
  const [liveStroke, setLiveStroke] = useState<DoodleStroke | null>(null);
  const draggingStickerRef = useRef<{
    uid: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Render preview canvas whenever layout/theme/slots/filters/doodles/stickers change
  useEffect(() => {
    let cancelled = false;
    const baseW = templateFrame ? templateFrame.width : layout.canvasWidth;
    const previewScale = Math.min(0.55, 480 / baseW);

    renderPhotoboothCanvas({
      layout,
      theme,
      templateFrame,
      customFrame,
      slots,
      adjustments,
      stickers,
      doodles: liveStroke ? [...doodles, liveStroke] : doodles,
      textConfig,
      scale: previewScale,
    }).then((rendered) => {
      if (cancelled || !canvasRef.current) return;
      const target = canvasRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    layout,
    theme,
    templateFrame,
    customFrame,
    slots,
    adjustments,
    stickers,
    doodles,
    liveStroke,
    textConfig,
  ]);

  const getNormalizedPoint = (e: React.PointerEvent) => {
    const el = overlayRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (activeTool === 'doodle') {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const pt = getNormalizedPoint(e);
      setLiveStroke({
        id: `stroke_${Date.now()}`,
        color: brushColor,
        size: brushSize,
        neon: brushNeon,
        points: [pt],
      });
      return;
    }

    // In select mode, check if user tapped near an existing sticker
    const pt = getNormalizedPoint(e);
    let hit: PlacedSticker | null = null;
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      const dist = Math.hypot(pt.x - s.x, pt.y - s.y);
      if (dist < Math.max(0.06, s.scale * 0.7)) {
        hit = s;
        break;
      }
    }

    if (hit) {
      setSelectedStickerUid(hit.uid);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      draggingStickerRef.current = {
        uid: hit.uid,
        startX: pt.x,
        startY: pt.y,
        origX: hit.x,
        origY: hit.y,
      };
    } else {
      setSelectedStickerUid(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activeTool === 'doodle' && liveStroke) {
      const pt = getNormalizedPoint(e);
      setLiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, pt] } : null
      );
      return;
    }

    if (draggingStickerRef.current) {
      const drag = draggingStickerRef.current;
      const pt = getNormalizedPoint(e);
      onUpdateSticker(drag.uid, {
        x: Math.max(0.03, Math.min(0.97, drag.origX + (pt.x - drag.startX))),
        y: Math.max(0.03, Math.min(0.97, drag.origY + (pt.y - drag.startY))),
      });
    }
  };

  const handlePointerUp = () => {
    if (activeTool === 'doodle' && liveStroke) {
      if (liveStroke.points.length >= 2) {
        onAddDoodle(liveStroke);
      }
      setLiveStroke(null);
    }
    draggingStickerRef.current = null;
  };

  const selectedSticker = stickers.find((s) => s.uid === selectedStickerUid) || null;
  const aspectRatio = templateFrame
    ? `${templateFrame.width} / ${templateFrame.height}`
    : `${layout.canvasWidth} / ${layout.canvasHeight}`;

  return (
    <div className="flex flex-col items-center justify-center w-full h-full gap-3">
      {/* Main Photobooth Print Canvas */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center w-full p-2">
        <div
          ref={overlayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ aspectRatio }}
          className={`relative max-h-full max-w-full shadow-2xl rounded-lg overflow-hidden ring-1 ring-white/15 select-none ${
            activeTool === 'doodle' ? 'cursor-crosshair touch-none' : 'cursor-grab touch-none'
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Selection Ring for active sticker */}
          {selectedSticker && activeTool === 'select' && (
            <div
              style={{
                left: `${selectedSticker.x * 100}%`,
                top: `${selectedSticker.y * 100}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none w-12 h-12 rounded-full border-2 border-dashed border-rose-400 shadow"
            />
          )}
        </div>
      </div>

      {/* Selected Sticker Quick Controls */}
      {selectedSticker && activeTool === 'select' && (
        <div className="flex items-center gap-1.5 bg-zinc-900/95 border border-zinc-700 px-3 py-1.5 rounded-full shadow-lg">
          <span className="text-sm mr-1">{selectedSticker.emoji}</span>
          <button
            type="button"
            onClick={() =>
              onUpdateSticker(selectedSticker.uid, {
                scale: Math.max(0.05, selectedSticker.scale - 0.02),
              })
            }
            className="p-1 rounded-full hover:bg-zinc-800 text-zinc-200"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSticker(selectedSticker.uid, {
                scale: Math.min(0.28, selectedSticker.scale + 0.02),
              })
            }
            className="p-1 rounded-full hover:bg-zinc-800 text-zinc-200"
            title="Phóng to"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSticker(selectedSticker.uid, {
                rotation: (selectedSticker.rotation + 15) % 360,
              })
            }
            className="p-1 rounded-full hover:bg-zinc-800 text-zinc-200"
            title="Xoay 15°"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onRemoveSticker(selectedSticker.uid);
              setSelectedStickerUid(null);
            }}
            className="p-1 rounded-full hover:bg-rose-500/20 text-rose-400"
            title="Xóa sticker"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Individual Slot Retake Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full px-2 py-1">
        {slots.map((slot, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onRetakeSlot(idx)}
            className="group relative flex-shrink-0 w-12 h-12 rounded-lg overflow-hidden border border-zinc-700 bg-zinc-900 hover:border-rose-400 transition"
            title={`Chụp lại ô ${idx + 1}`}
          >
            {slot ? (
              <>
                <img
                  src={slot.rawDataUrl}
                  alt={`Slot ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                  <RotateCcw className="w-4 h-4 text-white" />
                </div>
              </>
            ) : (
              <span className="text-[11px] font-semibold text-zinc-500">
                #{idx + 1}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
