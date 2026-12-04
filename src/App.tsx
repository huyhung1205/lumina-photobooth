import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  X,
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
  StickerItem,
  TextOverlayConfig,
} from './types/photobooth';
import { PHOTOBOOTH_LAYOUTS } from './data/layouts';
import { FRAME_THEMES } from './data/frames';
import { DEFAULT_FILTER_ADJUSTMENTS } from './utils/filters';
import { playCountdownBeep, playShutterSound, unlockAudio } from './utils/audio';
import { useCamera } from './hooks/useCamera';
import { LiveViewfinder } from './components/LiveViewfinder';
import { PhotoboothPreview } from './components/PhotoboothPreview';
import { SidebarTab, StudioSidebar } from './components/StudioSidebar';
import { ExportModal } from './components/ExportModal';

export default function App() {
  const camera = useCamera();

  const [layout, setLayout] = useState<PhotoboothLayout>(PHOTOBOOTH_LAYOUTS[0]);
  const [theme, setTheme] = useState<FrameTheme>(FRAME_THEMES[0]);
  const [selectedTemplateFrame, setSelectedTemplateFrame] =
    useState<GeneratedFrameEntry | null>(null);
  const [customFrame, setCustomFrame] = useState<CustomFrameConfig>({
    backgroundColor: '#ffffff',
    useGradient: false,
    gradientStart: '#fbcfe8',
    gradientEnd: '#ddd6fe',
    textColor: '#18181b',
    overlayDataUrl: null,
  });

  const [adjustments, setAdjustments] = useState<FilterAdjustments>(
    DEFAULT_FILTER_ADJUSTMENTS
  );
  const [slots, setSlots] = useState<Array<CapturedSlot | null>>(
    () => Array(PHOTOBOOTH_LAYOUTS[0].slotCount).fill(null)
  );

  const [stickers, setStickers] = useState<PlacedSticker[]>([]);
  const [doodles, setDoodles] = useState<DoodleStroke[]>([]);
  const [textConfig, setTextConfig] = useState<TextOverlayConfig>({
    studioName: 'LUMINA',
    caption: '',
    showTimestamp: true,
    timestampFormat: 'film',
  });

  // Studio interaction states
  const [mode, setMode] = useState<'capture' | 'preview'>('capture');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('frame');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [showGrid, setShowGrid] = useState(false);
  const [flashMode, setFlashMode] = useState<'off' | 'white' | 'warm'>('off');
  const [countdownSec, setCountdownSec] = useState<number>(3);
  const [activeCountdown, setActiveCountdown] = useState<number | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [uploadMode, setUploadMode] = useState(false);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);

  // Decorate tool state
  const [activeTool, setActiveTool] = useState<'select' | 'doodle'>('select');
  const [brushColor, setBrushColor] = useState('#f43f5e');
  const [brushSize, setBrushSize] = useState(0.01);
  const [brushNeon, setBrushNeon] = useState(true);

  const isShootingRef = useRef(false);

  const totalSlots = selectedTemplateFrame
    ? selectedTemplateFrame.slots.length
    : layout.slotCount;
  const filledCount = slots.filter(Boolean).length;
  const allFilled = filledCount === totalSlots;

  const syncSlotsCount = (targetCount: number) => {
    setSlots((prev) => {
      const next = Array<CapturedSlot | null>(targetCount).fill(null);
      for (let i = 0; i < Math.min(prev.length, next.length); i++) {
        next[i] = prev[i];
      }
      return next;
    });
  };

  const handleSelectLayout = (nextLayout: PhotoboothLayout) => {
    setSelectedTemplateFrame(null);
    setLayout(nextLayout);
    syncSlotsCount(nextLayout.slotCount);
  };

  const handleSelectTemplateFrame = (frame: GeneratedFrameEntry) => {
    setSelectedTemplateFrame(frame);
    const matchingLayout = PHOTOBOOTH_LAYOUTS.find((l) => l.id === frame.layout);
    if (matchingLayout) {
      setLayout(matchingLayout);
    }
    syncSlotsCount(frame.slots.length);
  };

  const triggerSingleShot = useCallback(
    async (targetIndex: number) => {
      // Collect ~1.2s of motion frames (8 frames @ 150ms) during countdown for Live GIF
      const motionBuffer: string[] = [];
      let motionTimer: number | undefined;

      if (countdownSec > 0) {
        motionTimer = window.setInterval(() => {
          const snap = camera.captureSnapshot(480);
          if (snap) {
            motionBuffer.push(snap);
            if (motionBuffer.length > 8) motionBuffer.shift();
          }
        }, 150);

        for (let sec = countdownSec; sec >= 1; sec--) {
          setActiveCountdown(sec);
          playCountdownBeep(sec === 1);
          await new Promise((r) => setTimeout(r, 1000));
        }
        setActiveCountdown(null);
      }

      if (motionTimer) clearInterval(motionTimer);

      if (flashMode !== 'off') {
        setFlashActive(true);
        await new Promise((r) => setTimeout(r, 120));
      }

      playShutterSound();
      const fullSnap = camera.captureSnapshot(1440);
      setFlashActive(false);

      if (fullSnap) {
        setSlots((prev) => {
          const copy = [...prev];
          copy[targetIndex] = {
            rawDataUrl: fullSnap,
            motionFrames: motionBuffer.length > 1 ? motionBuffer : undefined,
          };
          return copy;
        });
      }
    },
    [camera, countdownSec, flashMode]
  );

  const handleStartCapture = useCallback(async () => {
    if (isShootingRef.current) return;
    unlockAudio();
    isShootingRef.current = true;
    setIsShooting(true);

    try {
      if (retakeIndex !== null) {
        await triggerSingleShot(retakeIndex);
        setRetakeIndex(null);
        setMode('preview');
      } else {
        // Auto-burst remaining empty slots (or restart if already full)
        let startIdx = slots.findIndex((s) => s === null);
        if (startIdx === -1) {
          setSlots(Array(totalSlots).fill(null));
          startIdx = 0;
        }
        for (let idx = startIdx; idx < totalSlots; idx++) {
          await triggerSingleShot(idx);
          if (idx < totalSlots - 1) {
            await new Promise((r) => setTimeout(r, 450));
          }
        }
        setMode('preview');
      }
    } finally {
      isShootingRef.current = false;
      setIsShooting(false);
    }
  }, [totalSlots, retakeIndex, slots, triggerSingleShot]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files).slice(0, totalSlots);

    const readAsDataUrl = (file: File) =>
      new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });

    const urls = await Promise.all(fileArr.map(readAsDataUrl));
    setSlots((prev) => {
      const next = [...prev];
      let insertIdx =
        retakeIndex !== null
          ? retakeIndex
          : next.findIndex((s) => s === null);
      if (insertIdx === -1) insertIdx = 0;

      for (const url of urls) {
        if (insertIdx >= totalSlots) break;
        next[insertIdx] = { rawDataUrl: url };
        insertIdx++;
      }
      return next;
    });

    setRetakeIndex(null);
    setMode('preview');
  };

  const handleRetakeSlot = (index: number) => {
    setRetakeIndex(index);
    setMode('capture');
  };

  const handleResetSession = () => {
    setSlots(Array(totalSlots).fill(null));
    setStickers([]);
    setDoodles([]);
    setRetakeIndex(null);
    setMode('capture');
  };

  const handleAddSticker = (item: StickerItem) => {
    setActiveTool('select');
    setStickers((prev) => [
      ...prev,
      {
        uid: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        stickerId: item.id,
        emoji: item.emoji,
        x: 0.5 + (Math.random() * 0.2 - 0.1),
        y: 0.45 + (Math.random() * 0.2 - 0.1),
        scale: 0.11,
        rotation: 0,
      },
    ]);
  };

  // Desktop keyboard shortcuts: Space to capture, Ctrl/Cmd+S to save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && mode === 'capture' && !uploadMode) {
        e.preventDefault();
        handleStartCapture();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (filledCount > 0) setExportOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filledCount, handleStartCapture, mode, uploadMode]);

  const currentSlotIndex =
    retakeIndex !== null ? retakeIndex : Math.min(filledCount, totalSlots - 1);

  const sidebarElement = (
    <StudioSidebar
      activeTab={sidebarTab}
      onChangeTab={setSidebarTab}
      selectedLayoutId={layout.id}
      onSelectLayout={handleSelectLayout}
      selectedThemeId={theme.id}
      onSelectTheme={(t) => {
        setSelectedTemplateFrame(null);
        setTheme(t);
      }}
      selectedTemplateFrameId={selectedTemplateFrame?.id ?? null}
      onSelectTemplateFrame={handleSelectTemplateFrame}
      customFrame={customFrame}
      onUpdateCustomFrame={(patch) =>
        setCustomFrame((prev) => ({ ...prev, ...patch }))
      }
      adjustments={adjustments}
      onUpdateAdjustments={(patch) =>
        setAdjustments((prev) => ({ ...prev, ...patch }))
      }
      onAddSticker={handleAddSticker}
      activeTool={activeTool}
      onChangeTool={setActiveTool}
      brushColor={brushColor}
      onChangeBrushColor={setBrushColor}
      brushSize={brushSize}
      onChangeBrushSize={setBrushSize}
      brushNeon={brushNeon}
      onToggleBrushNeon={() => setBrushNeon((v) => !v)}
      onUndoDoodle={() => setDoodles((prev) => prev.slice(0, -1))}
      onClearDoodles={() => setDoodles([])}
      textConfig={textConfig}
      onUpdateTextConfig={(patch) =>
        setTextConfig((prev) => ({ ...prev, ...patch }))
      }
    />
  );

  return (
    <div className="flex flex-col h-dvh w-full bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Compact Header */}
      <header className="flex-shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white leading-none">
              Lumina Photobooth
            </h1>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {selectedTemplateFrame ? selectedTemplateFrame.name : layout.name} • {filledCount}/{totalSlots} ảnh
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile Mode Switcher */}
          <div className="flex lg:hidden bg-zinc-900 rounded-xl p-0.5 border border-zinc-800">
            <button
              type="button"
              onClick={() => setMode('capture')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                mode === 'capture' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
              }`}
            >
              Chụp
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                mode === 'preview' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
              }`}
            >
              Xem khung
            </button>
          </div>

          {filledCount > 0 && (
            <button
              type="button"
              onClick={handleResetSession}
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition"
              title="Chụp lại từ đầu"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            disabled={filledCount === 0}
            onClick={() => setExportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white text-xs font-bold shadow-lg shadow-rose-500/25 transition"
          >
            <Download className="w-4 h-4" />
            <span>Lưu ảnh</span>
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 max-w-[1600px] w-full mx-auto">
        {/* Left/Center Stage */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
          {/* Camera Viewfinder */}
          <div
            className={`flex-1 min-h-0 ${
              mode === 'capture' ? 'block' : 'hidden lg:block'
            }`}
          >
            <LiveViewfinder
              videoRef={camera.videoRef}
              status={camera.status}
              errorMsg={camera.errorMsg}
              devices={camera.devices}
              selectedDeviceId={camera.selectedDeviceId}
              isMirrored={camera.isMirrored}
              showGrid={showGrid}
              flashMode={flashMode}
              countdownSec={countdownSec}
              activeCountdown={activeCountdown}
              isShooting={isShooting}
              flashActive={flashActive}
              adjustments={adjustments}
              currentSlotIndex={currentSlotIndex}
              totalSlots={totalSlots}
              uploadMode={uploadMode}
              onToggleMirror={() => camera.setIsMirrored((v) => !v)}
              onToggleGrid={() => setShowGrid((v) => !v)}
              onCycleFlash={() =>
                setFlashMode((m) =>
                  m === 'off' ? 'white' : m === 'white' ? 'warm' : 'off'
                )
              }
              onCycleCountdown={() =>
                setCountdownSec((s) => (s === 3 ? 5 : s === 5 ? 10 : s === 10 ? 0 : 3))
              }
              onSwitchFacing={camera.switchFacingMode}
              onSelectDevice={camera.selectDevice}
              onRetryCamera={camera.retryCamera}
              onStartCapture={handleStartCapture}
              onUploadFiles={handleUploadFiles}
              onToggleUploadMode={() => setUploadMode((v) => !v)}
            />
          </div>

          {/* Live Photobooth Strip/Grid Preview */}
          <div
            className={`lg:w-[340px] xl:w-[380px] min-h-0 flex-col bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-3 ${
              mode === 'preview' ? 'flex flex-1' : 'hidden lg:flex'
            }`}
          >
            <div className="flex items-center justify-between mb-1 px-1">
              <span className="text-xs font-semibold text-zinc-300">
                Xem trước bản in
              </span>
              {allFilled && (
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  className="text-[11px] font-semibold text-rose-400 hover:text-rose-300"
                >
                  Xuất ảnh →
                </button>
              )}
            </div>
            <div className="flex-1 min-h-0">
              <PhotoboothPreview
                layout={layout}
                theme={theme}
                templateFrame={selectedTemplateFrame}
                customFrame={customFrame}
                slots={slots}
                adjustments={adjustments}
                stickers={stickers}
                doodles={doodles}
                textConfig={textConfig}
                activeTool={activeTool}
                brushColor={brushColor}
                brushSize={brushSize}
                brushNeon={brushNeon}
                onAddDoodle={(stroke) => setDoodles((prev) => [...prev, stroke])}
                onUpdateSticker={(uid, patch) =>
                  setStickers((prev) =>
                    prev.map((s) => (s.uid === uid ? { ...s, ...patch } : s))
                  )
                }
                onRemoveSticker={(uid) =>
                  setStickers((prev) => prev.filter((s) => s.uid !== uid))
                }
                onRetakeSlot={handleRetakeSlot}
              />
            </div>
          </div>
        </div>

        {/* Desktop Right Sidebar */}
        <aside className="hidden lg:block w-[360px] xl:w-[390px] flex-shrink-0 min-h-0">
          {sidebarElement}
        </aside>
      </main>

      {/* Mobile Bottom Action Bar */}
      <div className="flex lg:hidden items-center justify-between gap-2 px-3 py-2 border-t border-zinc-800 bg-zinc-950/95">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200"
        >
          <SlidersHorizontal className="w-4 h-4 text-rose-400" />
          Bố cục • Khung • Màu • Sticker
        </button>

        {mode === 'preview' && (
          <button
            type="button"
            onClick={() => setMode('capture')}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 text-xs font-semibold text-white"
          >
            <Camera className="w-4 h-4" />
            Chụp tiếp
          </button>
        )}
      </div>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex flex-col justify-end bg-black/60 backdrop-blur-sm">
          <div className="h-[68dvh] bg-zinc-900 rounded-t-3xl border-t border-zinc-700 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <span className="text-xs font-bold text-zinc-200">
                Tùy chỉnh Studio
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1.5 rounded-full bg-zinc-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 p-2">{sidebarElement}</div>
          </div>
        </div>
      )}

      {/* High-Res Export Modal */}
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        layout={layout}
        theme={theme}
        templateFrame={selectedTemplateFrame}
        customFrame={customFrame}
        slots={slots}
        adjustments={adjustments}
        stickers={stickers}
        doodles={doodles}
        textConfig={textConfig}
      />
    </div>
  );
}
