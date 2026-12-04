import { PhotoboothLayout } from '../types/photobooth';

/**
 * Physical print-proportioned layouts capped safely under iOS Safari's
 * 16.7M pixel / 4096px canvas limit (max ~3.2M pixels here).
 */
export const PHOTOBOOTH_LAYOUTS: PhotoboothLayout[] = [
  {
    id: '1x4',
    name: '1×4 Photo Strip',
    subtitle: '2×6 in • Dải 4 tấm kinh điển',
    cols: 1,
    rows: 4,
    slotCount: 4,
    canvasWidth: 800,
    canvasHeight: 2400,
    paddingX: 56,
    paddingTop: 64,
    paddingBottom: 220,
    gapX: 0,
    gapY: 36,
    slotRadius: 12,
  },
  {
    id: '2x2',
    name: '2×2 Studio Grid',
    subtitle: '4×6 in • Khung 4 tấm',
    cols: 2,
    rows: 2,
    slotCount: 4,
    canvasWidth: 1200,
    canvasHeight: 1800,
    paddingX: 60,
    paddingTop: 72,
    paddingBottom: 190,
    gapX: 36,
    gapY: 36,
    slotRadius: 14,
  },
  {
    id: '2x3',
    name: '2×3 Postcard',
    subtitle: '4×6 in • 6 tấm',
    cols: 2,
    rows: 3,
    slotCount: 6,
    canvasWidth: 1200,
    canvasHeight: 1800,
    paddingX: 56,
    paddingTop: 64,
    paddingBottom: 170,
    gapX: 32,
    gapY: 28,
    slotRadius: 12,
  },
  {
    id: '2x4',
    name: '2×4 Party Sheet',
    subtitle: '4×6 in • 8 tấm',
    cols: 2,
    rows: 4,
    slotCount: 8,
    canvasWidth: 1200,
    canvasHeight: 1800,
    paddingX: 52,
    paddingTop: 56,
    paddingBottom: 150,
    gapX: 28,
    gapY: 24,
    slotRadius: 10,
  },
  {
    id: '1x1',
    name: '1×1 Polaroid',
    subtitle: 'Instax • Khung đơn ký tên',
    cols: 1,
    rows: 1,
    slotCount: 1,
    canvasWidth: 1080,
    canvasHeight: 1320,
    paddingX: 72,
    paddingTop: 72,
    paddingBottom: 260,
    gapX: 0,
    gapY: 0,
    slotRadius: 6,
  },
  {
    id: '1x3',
    name: '1×3 Cinema Strip',
    subtitle: '3 khung ngang điện ảnh',
    cols: 1,
    rows: 3,
    slotCount: 3,
    canvasWidth: 1000,
    canvasHeight: 2000,
    paddingX: 64,
    paddingTop: 72,
    paddingBottom: 200,
    gapX: 0,
    gapY: 40,
    slotRadius: 10,
  },
];

export function getSlotRects(layout: PhotoboothLayout) {
  const usableW =
    layout.canvasWidth - layout.paddingX * 2 - layout.gapX * (layout.cols - 1);
  const usableH =
    layout.canvasHeight -
    layout.paddingTop -
    layout.paddingBottom -
    layout.gapY * (layout.rows - 1);

  const slotW = usableW / layout.cols;
  const slotH = usableH / layout.rows;

  const rects: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      rects.push({
        x: layout.paddingX + c * (slotW + layout.gapX),
        y: layout.paddingTop + r * (slotH + layout.gapY),
        width: slotW,
        height: slotH,
      });
    }
  }
  return rects;
}
