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
import { getSlotRects } from '../data/layouts';
import { applyFilterToCanvas } from './filters';
import { drawFrameForegroundArtwork } from './frameArtworks';
import { encodeAnimatedGif } from './gifEncoder';

export interface RenderOptions {
  layout: PhotoboothLayout;
  theme: FrameTheme;
  customFrame: CustomFrameConfig;
  slots: Array<CapturedSlot | null>;
  adjustments: FilterAdjustments;
  stickers: PlacedSticker[];
  doodles: DoodleStroke[];
  textConfig: TextOverlayConfig;
  /** Scale factor (1 = layout.canvasWidth x layout.canvasHeight) */
  scale?: number;
  /** Optional override slot image URLs (used for GIF animation frames) */
  slotFrameOverrides?: Array<string | null>;
  /** Optional PNG/SVG template from generatedFrames.json */
  templateFrame?: GeneratedFrameEntry | null;
}

export function resolveAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
  return `${cleanBase}${cleanPath}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Center-crop (object-fit: cover) math so portrait mobile photos or landscape
 * desktop webcam shots fill any slot aspect ratio without stretching/distortion.
 */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!sw || !sh) return;

  const targetRatio = dw / dh;
  const sourceRatio = sw / sh;

  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (sourceRatio > targetRatio) {
    sWidth = sh * targetRatio;
    sx = (sw - sWidth) / 2;
  } else {
    sHeight = sw / targetRatio;
    sy = (sh - sHeight) / 2;
  }

  ctx.drawImage(source, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
}

function drawFramePattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: FrameTheme
) {
  const color = theme.patternColor || 'rgba(255,255,255,0.25)';
  ctx.save();

  switch (theme.pattern) {
    case 'none':
      break;

    case 'dots': {
      ctx.fillStyle = color;
      const step = Math.round(w * 0.055);
      const r = Math.max(2, w * 0.006);
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'grid': {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, w * 0.002);
      const step = Math.round(w * 0.06);
      for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }

    case 'cyber-lines': {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      const step = Math.round(w * 0.08);
      for (let y = -h; y < h * 2; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + w * 0.5);
        ctx.stroke();
      }
      break;
    }

    case 'checkerboard': {
      ctx.fillStyle = color;
      const size = Math.round(w * 0.06);
      for (let y = 0; y < h; y += size) {
        for (let x = 0; x < w; x += size) {
          if (((x / size + y / size) | 0) % 2 === 0) {
            ctx.fillRect(x, y, size, size);
          }
        }
      }
      break;
    }

    case 'gingham': {
      ctx.fillStyle = color;
      const size = Math.round(w * 0.055);
      for (let x = 0; x < w; x += size * 2) {
        ctx.fillRect(x, 0, size, h);
      }
      for (let y = 0; y < h; y += size * 2) {
        ctx.fillRect(0, y, w, size);
      }
      break;
    }

    case 'stars': {
      ctx.fillStyle = color;
      const step = Math.round(w * 0.11);
      ctx.font = `${Math.round(w * 0.028)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const offsetX = ((y / step) | 0) % 2 === 0 ? 0 : step * 0.45;
          ctx.fillText('✦', (x + offsetX) % w, y);
        }
      }
      break;
    }

    case 'hearts': {
      ctx.fillStyle = color;
      const step = Math.round(w * 0.1);
      ctx.font = `${Math.round(w * 0.026)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const offsetX = ((y / step) | 0) % 2 === 0 ? 0 : step * 0.45;
          ctx.fillText('♥', (x + offsetX) % w, y);
        }
      }
      break;
    }

    case 'confetti': {
      const colors = ['#f43f5e', '#fbbf24', '#38bdf8', '#a855f7', '#4ade80'];
      const step = Math.round(w * 0.085);
      let idx = 0;
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          ctx.fillStyle = colors[idx % colors.length];
          ctx.save();
          ctx.translate(x + ((idx * 17) % 18) - 9, y + ((idx * 13) % 16) - 8);
          ctx.rotate((idx * 0.7) % Math.PI);
          ctx.fillRect(-w * 0.007, -w * 0.003, w * 0.014, w * 0.006);
          ctx.restore();
          idx++;
        }
      }
      break;
    }

    case 'film-sprockets': {
      ctx.fillStyle = color;
      const holeW = Math.round(w * 0.022);
      const holeH = Math.round(w * 0.032);
      const margin = Math.round(w * 0.014);
      const step = Math.round(w * 0.062);
      for (let y = margin * 2; y < h - margin * 2; y += step) {
        drawRoundedRectPath(ctx, margin, y, holeW, holeH, 4);
        ctx.fill();
        drawRoundedRectPath(ctx, w - margin - holeW, y, holeW, holeH, 4);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

export function formatTimestamp(format: 'film' | 'iso', date = new Date()): string {
  const yy = String(date.getFullYear()).slice(-2);
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  if (format === 'film') {
    return `'${yy} ${mm} ${dd}`;
  }
  return `${yyyy}.${mm}.${dd}`;
}

export async function renderPhotoboothCanvas(
  options: RenderOptions
): Promise<HTMLCanvasElement> {
  const {
    layout,
    theme,
    customFrame,
    slots,
    adjustments,
    stickers,
    doodles,
    textConfig,
    scale = 1,
    slotFrameOverrides,
    templateFrame,
  } = options;

  // If a scanned PNG/SVG template frame is active, use its exact geometry and alpha cutouts
  if (templateFrame) {
    // Cap max dimension at 3600px for iOS Safari memory safety
    const maxDim = Math.max(templateFrame.width, templateFrame.height);
    const safeScale =
      maxDim * scale > 3600 ? 3600 / maxDim : scale;
    const width = Math.max(1, Math.round(templateFrame.width * safeScale));
    const height = Math.max(1, Math.round(templateFrame.height * safeScale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not initialize 2D canvas');

    // White base behind transparent slots so empty slots look clean
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, width, height);

    // 1. Draw each photo slot underneath the PNG/SVG frame
    for (let i = 0; i < templateFrame.slots.length; i++) {
      const r = templateFrame.slots[i];
      const rx = r.x * safeScale;
      const ry = r.y * safeScale;
      const rw = r.width * safeScale;
      const rh = r.height * safeScale;

      const srcUrl = slotFrameOverrides?.[i] ?? slots[i]?.rawDataUrl ?? null;
      if (srcUrl) {
        try {
          const img = await loadImage(srcUrl);
          const slotCanvas = document.createElement('canvas');
          slotCanvas.width = Math.max(1, Math.round(rw));
          slotCanvas.height = Math.max(1, Math.round(rh));
          const slotCtx = slotCanvas.getContext('2d', { willReadFrequently: true });
          if (slotCtx) {
            drawImageCover(slotCtx, img, 0, 0, slotCanvas.width, slotCanvas.height);
            applyFilterToCanvas(
              slotCtx,
              slotCanvas.width,
              slotCanvas.height,
              adjustments
            );
            ctx.drawImage(slotCanvas, rx, ry, rw, rh);
          }
        } catch {
          ctx.fillStyle = '#27272a';
          ctx.fillRect(rx, ry, rw, rh);
        }
      } else {
        ctx.fillStyle = '#27272a';
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    // 2. Overlay the PNG/SVG frame on top
    try {
      const frameImg = await loadImage(resolveAssetUrl(templateFrame.imageUrl));
      ctx.drawImage(frameImg, 0, 0, width, height);
    } catch {
      // Ignore if asset failed to load
    }

    // 3. Doodles & Stickers on top
    for (const stroke of doodles) {
      if (stroke.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = Math.max(2, stroke.size * width);
      if (stroke.neon) {
        ctx.shadowColor = stroke.color;
        ctx.shadowBlur = Math.max(8, stroke.size * width * 2.2);
      }
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
      }
      ctx.stroke();
      ctx.restore();
    }

    for (const st of stickers) {
      ctx.save();
      const px = st.x * width;
      const py = st.y * height;
      const fontSize = Math.max(16, st.scale * width);
      ctx.translate(px, py);
      ctx.rotate((st.rotation * Math.PI) / 180);
      ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.emoji, 0, 0);
      ctx.restore();
    }

    return canvas;
  }

  const width = Math.round(layout.canvasWidth * scale);
  const height = Math.round(layout.canvasHeight * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not initialize 2D canvas');

  // 1. Background fill
  const isCustom = theme.id === 'custom-frame';
  if (isCustom) {
    if (customFrame.useGradient) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, customFrame.gradientStart);
      grad.addColorStop(1, customFrame.gradientEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = customFrame.backgroundColor;
    }
  } else if (theme.gradient) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, theme.gradient[0]);
    grad.addColorStop(1, theme.gradient[1]);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = theme.backgroundColor;
  }
  ctx.fillRect(0, 0, width, height);

  // 2. Pattern overlay
  if (!isCustom) {
    drawFramePattern(ctx, width, height, theme);
  }

  // 3. Draw photo slots with center-crop + pixel filter
  const rects = getSlotRects(layout);
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const rx = r.x * scale;
    const ry = r.y * scale;
    const rw = r.width * scale;
    const rh = r.height * scale;
    const radius = layout.slotRadius * scale;

    const srcUrl = slotFrameOverrides?.[i] ?? slots[i]?.rawDataUrl ?? null;

    ctx.save();
    drawRoundedRectPath(ctx, rx, ry, rw, rh, radius);
    ctx.clip();

    if (srcUrl) {
      try {
        const img = await loadImage(srcUrl);
        // Render & filter into an offscreen slot canvas so filters only affect the photo
        const slotCanvas = document.createElement('canvas');
        slotCanvas.width = Math.max(1, Math.round(rw));
        slotCanvas.height = Math.max(1, Math.round(rh));
        const slotCtx = slotCanvas.getContext('2d', { willReadFrequently: true });
        if (slotCtx) {
          drawImageCover(slotCtx, img, 0, 0, slotCanvas.width, slotCanvas.height);
          applyFilterToCanvas(
            slotCtx,
            slotCanvas.width,
            slotCanvas.height,
            adjustments
          );
          ctx.drawImage(slotCanvas, rx, ry, rw, rh);
        }
      } catch {
        ctx.fillStyle = '#27272a';
        ctx.fillRect(rx, ry, rw, rh);
      }
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.restore();

    if (theme.slotBorderWidth && theme.slotBorderColor) {
      ctx.save();
      drawRoundedRectPath(ctx, rx, ry, rw, rh, radius);
      ctx.strokeStyle = theme.slotBorderColor;
      ctx.lineWidth = theme.slotBorderWidth * scale;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3.5. Foreground Graphic Frame Artwork Overlay (Layer 3)
  if (!isCustom && theme.artworkId !== 'none') {
    drawFrameForegroundArtwork(theme.artworkId, {
      ctx,
      w: width,
      h: height,
      scale,
      paddingBottom: layout.paddingBottom,
      slotRects: rects,
    });
  }

  // 4. Custom PNG Frame Overlay (if uploaded)
  if (isCustom && customFrame.overlayDataUrl) {
    try {
      const overlayImg = await loadImage(customFrame.overlayDataUrl);
      ctx.drawImage(overlayImg, 0, 0, width, height);
    } catch {
      // Ignore invalid overlay
    }
  }

  // 5. Doodles (PointerEvents freehand strokes)
  for (const stroke of doodles) {
    if (stroke.points.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = Math.max(2, stroke.size * width);
    if (stroke.neon) {
      ctx.shadowColor = stroke.color;
      ctx.shadowBlur = Math.max(8, stroke.size * width * 2.2);
    }
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 6. Stickers
  for (const st of stickers) {
    ctx.save();
    const px = st.x * width;
    const py = st.y * height;
    const fontSize = Math.max(16, st.scale * width);
    ctx.translate(px, py);
    ctx.rotate((st.rotation * Math.PI) / 180);
    ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.emoji, 0, 0);
    ctx.restore();
  }

  // 7. Footer Studio Name, Caption & Film Timestamp
  const footerTop = height - layout.paddingBottom * scale;
  const footerCenterY = footerTop + (layout.paddingBottom * scale) / 2;
  const textColor = isCustom ? customFrame.textColor : theme.textColor;
  const fontFamily =
    theme.fontStyle === 'mono'
      ? '"JetBrains Mono", monospace'
      : theme.fontStyle === 'serif'
        ? 'Georgia, serif'
        : 'Inter, system-ui, sans-serif';

  ctx.save();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleText =
    textConfig.caption.trim() ||
    textConfig.studioName.trim() ||
    theme.badgeText ||
    'LUMINA PHOTOBOOTH';

  const titleSize = Math.round(width * 0.038);
  ctx.font = `700 ${titleSize}px ${fontFamily}`;
  ctx.fillText(
    titleText,
    width / 2,
    textConfig.showTimestamp ? footerCenterY - titleSize * 0.55 : footerCenterY
  );

  if (textConfig.showTimestamp) {
    const stamp = formatTimestamp(textConfig.timestampFormat);
    const subSize = Math.round(width * 0.025);
    ctx.globalAlpha = 0.8;
    ctx.font = `600 ${subSize}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `${textConfig.studioName.trim() || 'LUMINA'}  •  ${stamp}`,
      width / 2,
      footerCenterY + titleSize * 0.6
    );
  }
  ctx.restore();

  return canvas;
}

export function buildExportFilename(layoutId: string, ext: 'png' | 'gif'): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '_',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
  return `Lumina_${layoutId}_${stamp}.${ext}`;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export canvas blob'));
    }, type, 0.95);
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportAnimatedStripGif(
  options: RenderOptions
): Promise<Blob> {
  // Determine max motion frames available across slots
  const frameCount = Math.max(
    1,
    ...options.slots.map((s) => s?.motionFrames?.length ?? 0)
  );
  // Render at compact width (360px) for fast GIF generation & small file size
  const baseWidth = options.templateFrame
    ? options.templateFrame.width
    : options.layout.canvasWidth;
  const gifScale = 360 / baseWidth;
  const frames: ImageData[] = [];

  for (let f = 0; f < frameCount; f++) {
    const overrides = options.slots.map((s) => {
      if (!s) return null;
      if (s.motionFrames && s.motionFrames.length > 0) {
        return s.motionFrames[f % s.motionFrames.length];
      }
      return s.rawDataUrl;
    });

    const c = await renderPhotoboothCanvas({
      ...options,
      scale: gifScale,
      slotFrameOverrides: overrides,
    });
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      frames.push(ctx.getImageData(0, 0, c.width, c.height));
    }
  }

  return encodeAnimatedGif(frames, 160);
}
