import React, { useRef, useState } from 'react';
import {
  LayoutGrid,
  Palette,
  Sliders,
  Sparkles,
  Sticker,
  PenTool,
  Type,
  Undo2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomFrameConfig,
  FilterAdjustments,
  FrameCategory,
  FrameTheme,
  GeneratedFrameEntry,
  LayoutId,
  PhotoboothLayout,
  StickerItem,
  TextOverlayConfig,
} from '../types/photobooth';
import { PHOTOBOOTH_LAYOUTS } from '../data/layouts';
import { FRAME_CATEGORIES, FRAME_THEMES } from '../data/frames';
import { FILTER_PRESETS } from '../utils/filters';
import { STICKER_CATEGORIES, STICKERS } from '../data/stickers';
import { TemplateGallery } from './TemplateGallery';

export type SidebarTab = 'layout' | 'frame' | 'filter' | 'decorate';

interface StudioSidebarProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  selectedLayoutId: LayoutId;
  onSelectLayout: (layout: PhotoboothLayout) => void;
  selectedThemeId: string;
  onSelectTheme: (theme: FrameTheme) => void;
  selectedTemplateFrameId: string | null;
  onSelectTemplateFrame: (frame: GeneratedFrameEntry) => void;
  customFrame: CustomFrameConfig;
  onUpdateCustomFrame: (patch: Partial<CustomFrameConfig>) => void;
  adjustments: FilterAdjustments;
  onUpdateAdjustments: (patch: Partial<FilterAdjustments>) => void;
  onAddSticker: (item: StickerItem) => void;
  activeTool: 'select' | 'doodle';
  onChangeTool: (tool: 'select' | 'doodle') => void;
  brushColor: string;
  onChangeBrushColor: (color: string) => void;
  brushSize: number;
  onChangeBrushSize: (size: number) => void;
  brushNeon: boolean;
  onToggleBrushNeon: () => void;
  onUndoDoodle: () => void;
  onClearDoodles: () => void;
  textConfig: TextOverlayConfig;
  onUpdateTextConfig: (patch: Partial<TextOverlayConfig>) => void;
}

const BRUSH_COLORS = [
  '#ffffff',
  '#18181b',
  '#f43f5e',
  '#fbbf24',
  '#4ade80',
  '#22d3ee',
  '#c084fc',
  '#f472b6',
];

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  activeTab,
  onChangeTab,
  selectedLayoutId,
  onSelectLayout,
  selectedThemeId,
  onSelectTheme,
  selectedTemplateFrameId,
  onSelectTemplateFrame,
  customFrame,
  onUpdateCustomFrame,
  adjustments,
  onUpdateAdjustments,
  onAddSticker,
  activeTool,
  onChangeTool,
  brushColor,
  onChangeBrushColor,
  brushSize,
  onChangeBrushSize,
  brushNeon,
  onToggleBrushNeon,
  onUndoDoodle,
  onClearDoodles,
  textConfig,
  onUpdateTextConfig,
}) => {
  const [frameMode, setFrameMode] = useState<'gallery' | 'vector'>('gallery');
  const [frameCategory, setFrameCategory] = useState<FrameCategory | 'all'>('all');
  const [stickerCategory, setStickerCategory] =
    useState<StickerItem['category']>('cute');
  const overlayInputRef = useRef<HTMLInputElement | null>(null);

  const visibleFrames =
    frameCategory === 'all'
      ? FRAME_THEMES
      : FRAME_THEMES.filter((f) => f.category === frameCategory);

  const visibleStickers = STICKERS.filter((s) => s.category === stickerCategory);

  const handleOverlayUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCustomFrame({ overlayDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-900/95 border border-zinc-800/90 rounded-2xl overflow-hidden">
      {/* Tab Navigation */}
      <div className="grid grid-cols-4 border-b border-zinc-800 bg-zinc-950/60 p-1 gap-1">
        {(
          [
            { id: 'layout', label: 'Bố cục', icon: LayoutGrid },
            { id: 'frame', label: 'Khung', icon: Palette },
            { id: 'filter', label: 'Màu ảnh', icon: Sliders },
            { id: 'decorate', label: 'Trang trí', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-rose-500 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {activeTab === 'layout' && (
          <div className="grid grid-cols-2 gap-2.5">
            {PHOTOBOOTH_LAYOUTS.map((layout) => {
              const selected = layout.id === selectedLayoutId;
              return (
                <button
                  key={layout.id}
                  type="button"
                  onClick={() => onSelectLayout(layout)}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition ${
                    selected
                      ? 'bg-rose-500/15 border-rose-500 text-white'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1.5">
                    <span className="text-xs font-bold">{layout.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {layout.slotCount} ảnh
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">{layout.subtitle}</span>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'frame' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setFrameMode('gallery')}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  frameMode === 'gallery'
                    ? 'bg-rose-500 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Kho 255+ Mẫu PNG/SVG
              </button>
              <button
                type="button"
                onClick={() => setFrameMode('vector')}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  frameMode === 'vector'
                    ? 'bg-rose-500 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Khung Vector &amp; Custom
              </button>
            </div>

            {frameMode === 'gallery' ? (
              <TemplateGallery
                selectedId={selectedTemplateFrameId}
                onSelect={onSelectTemplateFrame}
              />
            ) : (
              <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {FRAME_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFrameCategory(cat.id)}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                    frameCategory === cat.id
                      ? 'bg-white text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {visibleFrames.map((theme) => {
                const selected = theme.id === selectedThemeId;
                const bgStyle = theme.gradient
                  ? `linear-gradient(135deg, ${theme.gradient[0]}, ${theme.gradient[1]})`
                  : theme.backgroundColor;

                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTheme(theme)}
                    className={`flex flex-col items-center p-2 rounded-xl border transition ${
                      selected
                        ? 'border-rose-500 bg-rose-500/10'
                        : 'border-zinc-800 bg-zinc-950/50 hover:border-zinc-700'
                    }`}
                  >
                    <div
                      style={{ background: bgStyle }}
                      className="w-full h-10 rounded-lg border border-white/15 mb-1.5 flex items-center justify-center text-[10px] font-bold"
                    >
                      <span style={{ color: theme.textColor }}>
                        {theme.id === 'custom-frame' ? '✦' : 'Aa'}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-zinc-200 truncate w-full text-center">
                      {theme.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedThemeId === 'custom-frame' && (
              <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    Tùy chỉnh Khung riêng
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customFrame.useGradient}
                      onChange={(e) =>
                        onUpdateCustomFrame({ useGradient: e.target.checked })
                      }
                      className="accent-rose-500"
                    />
                    Gradient
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {!customFrame.useGradient ? (
                    <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      Nền khung
                      <input
                        type="color"
                        value={customFrame.backgroundColor}
                        onChange={(e) =>
                          onUpdateCustomFrame({ backgroundColor: e.target.value })
                        }
                        className="w-full h-8 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                  ) : (
                    <>
                      <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                        Màu đầu
                        <input
                          type="color"
                          value={customFrame.gradientStart}
                          onChange={(e) =>
                            onUpdateCustomFrame({ gradientStart: e.target.value })
                          }
                          className="w-full h-8 rounded cursor-pointer bg-transparent"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                        Màu cuối
                        <input
                          type="color"
                          value={customFrame.gradientEnd}
                          onChange={(e) =>
                            onUpdateCustomFrame({ gradientEnd: e.target.value })
                          }
                          className="w-full h-8 rounded cursor-pointer bg-transparent"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
                    Màu chữ
                    <input
                      type="color"
                      value={customFrame.textColor}
                      onChange={(e) =>
                        onUpdateCustomFrame({ textColor: e.target.value })
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => overlayInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Tải khung PNG trong suốt
                  </button>
                  {customFrame.overlayDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateCustomFrame({ overlayDataUrl: null })}
                      className="p-2 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500/30"
                      title="Gỡ khung PNG"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <input
                  ref={overlayInputRef}
                  type="file"
                  accept="image/png"
                  className="hidden"
                  onChange={(e) => handleOverlayUpload(e.target.files?.[0])}
                />
              </div>
            )}
              </>
            )}
          </div>
        )}

        {activeTab === 'filter' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {FILTER_PRESETS.map((preset) => {
                const selected = preset.id === adjustments.filterId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateAdjustments({ filterId: preset.id })}
                    className={`flex flex-col items-center p-2 rounded-xl border transition ${
                      selected
                        ? 'border-rose-500 bg-rose-500/15 text-white'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div
                      style={{ backgroundColor: preset.previewColor }}
                      className="w-full h-7 rounded-md mb-1.5 flex items-center justify-center text-[9px] font-bold text-zinc-950/80"
                    >
                      {preset.badge}
                    </div>
                    <span className="text-[11px] font-medium truncate w-full text-center">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
              <SliderControl
                label="Cường độ màu"
                value={adjustments.intensity}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => onUpdateAdjustments({ intensity: v })}
              />
              <SliderControl
                label="Độ mịn da"
                value={adjustments.smoothness}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => onUpdateAdjustments({ smoothness: v })}
              />
              <SliderControl
                label="Độ sáng"
                value={adjustments.brightness}
                min={-50}
                max={50}
                onChange={(v) => onUpdateAdjustments({ brightness: v })}
              />
              <SliderControl
                label="Độ tương phản"
                value={adjustments.contrast}
                min={-50}
                max={50}
                onChange={(v) => onUpdateAdjustments({ contrast: v })}
              />
            </div>
          </div>
        )}

        {activeTab === 'decorate' && (
          <div className="space-y-4">
            {/* Mode Switch: Sticker vs Doodle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeTool('select')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  activeTool === 'select'
                    ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                    : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                }`}
              >
                <Sticker className="w-3.5 h-3.5" />
                Chọn / Kéo Sticker
              </button>
              <button
                type="button"
                onClick={() => onChangeTool('doodle')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  activeTool === 'doodle'
                    ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                    : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                Bút vẽ tay
              </button>
            </div>

            {activeTool === 'doodle' ? (
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-200">Màu bút</span>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={brushNeon}
                      onChange={onToggleBrushNeon}
                      className="accent-rose-500"
                    />
                    Dạ quang Neon
                  </label>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {BRUSH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onChangeBrushColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border-2 transition ${
                        brushColor === c ? 'border-rose-500 scale-110' : 'border-zinc-700'
                      }`}
                    />
                  ))}
                </div>

                <SliderControl
                  label="Cỡ nét"
                  value={Math.round(brushSize * 1000)}
                  min={4}
                  max={24}
                  onChange={(v) => onChangeBrushSize(v / 1000)}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onUndoDoodle}
                    className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Hoàn tác
                  </button>
                  <button
                    type="button"
                    onClick={onClearDoodles}
                    className="flex-1 flex items-center justify-center gap-1 py-2 rounded-lg bg-zinc-800 hover:bg-rose-500/20 text-xs text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa nét vẽ
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {STICKER_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setStickerCategory(cat.id)}
                      className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                        stickerCategory === cat.id
                          ? 'bg-white text-zinc-950'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {visibleStickers.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onAddSticker(st)}
                      className="flex items-center justify-center h-11 rounded-xl bg-zinc-950/70 border border-zinc-800 hover:border-rose-400 text-2xl active:scale-95 transition"
                      title={st.label}
                    >
                      {st.emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Text & Timestamp Footer */}
            <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Type className="w-3.5 h-3.5 text-rose-400" />
                Chữ & Dấu thời gian chân khung
              </div>

              <input
                type="text"
                placeholder="Tên Studio (vd: LUMINA)"
                value={textConfig.studioName}
                onChange={(e) => onUpdateTextConfig({ studioName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 outline-none focus:border-rose-500"
              />

              <input
                type="text"
                placeholder="Lời nhắn / Caption (tuỳ chọn)"
                value={textConfig.caption}
                onChange={(e) => onUpdateTextConfig({ caption: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 outline-none focus:border-rose-500"
              />

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={textConfig.showTimestamp}
                    onChange={(e) =>
                      onUpdateTextConfig({ showTimestamp: e.target.checked })
                    }
                    className="accent-rose-500"
                  />
                  In ngày tháng
                </label>

                <select
                  value={textConfig.timestampFormat}
                  onChange={(e) =>
                    onUpdateTextConfig({
                      timestampFormat: e.target.value as 'film' | 'iso',
                    })
                  }
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-[11px] text-zinc-200 outline-none"
                >
                  <option value="film">&apos;26 12 04 (Film)</option>
                  <option value="iso">2026.12.04</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function SliderControl({
  label,
  value,
  min,
  max,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-zinc-400">
          {value > 0 && min < 0 ? `+${value}` : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-rose-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
      />
    </div>
  );
}
