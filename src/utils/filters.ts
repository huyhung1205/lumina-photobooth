import { FilterAdjustments, FilterId, FilterPreset } from '../types/photobooth';

export const FILTER_PRESETS: FilterPreset[] = [
  { id: 'original', name: 'Original', badge: 'RAW', previewColor: '#a1a1aa' },
  { id: 'korean-glow', name: 'Korean Glow', badge: 'SEOUL', previewColor: '#fda4af' },
  { id: 'kodak-gold', name: 'Kodak Gold', badge: 'FILM', previewColor: '#fbbf24' },
  { id: 'vintage-sepia', name: 'Vintage Sepia', badge: '1970', previewColor: '#d97706' },
  { id: 'bw-contrast', name: 'B&W Studio', badge: 'MONO', previewColor: '#27272a' },
  { id: 'cyberpunk', name: 'Cyber Neon', badge: 'Y2K', previewColor: '#22d3ee' },
  { id: 'soft-pastel', name: 'Soft Pastel', badge: 'MILK', previewColor: '#f9a8d4' },
  { id: 'retro-ccd', name: 'Retro CCD', badge: '2004', previewColor: '#60a5fa' },
  { id: 'fuji-pro', name: 'Fuji 400H', badge: 'FUJI', previewColor: '#6ee7b7' },
  { id: 'warm-sunset', name: 'Warm Sunset', badge: 'GOLD', previewColor: '#fb923c' },
  { id: 'moody-noir', name: 'Moody Noir', badge: 'NOIR', previewColor: '#52525b' },
  { id: 'dreamy-rose', name: 'Dreamy Rose', badge: 'ROSE', previewColor: '#f472b6' },
];

export const DEFAULT_FILTER_ADJUSTMENTS: FilterAdjustments = {
  filterId: 'korean-glow',
  intensity: 85,
  brightness: 4,
  contrast: 4,
  smoothness: 25,
};

function clamp(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Applies fast skin-tone-aware box smoothing directly on ImageData.
 * Avoids ctx.filter so iOS Safari produces identical output to Desktop Chrome.
 */
function applySkinSmoothness(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  smoothness: number
): void {
  if (smoothness <= 0) return;
  const amount = Math.min(1, smoothness / 100) * 0.65;
  const copy = new Uint8ClampedArray(data);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const row = y * stride;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x * 4;
      const r = copy[idx];
      const g = copy[idx + 1];
      const b = copy[idx + 2];

      // Subtle skin/midtone weighting so sharp dark edges (eyes/hair) stay crisp
      const isSkinLike = r > 70 && g > 45 && b > 30 && r >= g && r - b > 10;
      const localBlend = isSkinLike ? amount : amount * 0.35;

      const avgR =
        (copy[idx - 4] +
          copy[idx + 4] +
          copy[idx - stride] +
          copy[idx + stride] +
          r) *
        0.2;
      const avgG =
        (copy[idx - 3] +
          copy[idx + 5] +
          copy[idx - stride + 1] +
          copy[idx + stride + 1] +
          g) *
        0.2;
      const avgB =
        (copy[idx - 2] +
          copy[idx + 6] +
          copy[idx - stride + 2] +
          copy[idx + stride + 2] +
          b) *
        0.2;

      data[idx] = clamp(r + (avgR - r) * localBlend);
      data[idx + 1] = clamp(g + (avgG - g) * localBlend);
      data[idx + 2] = clamp(b + (avgB - b) * localBlend);
    }
  }
}

function transformPresetPixel(
  r: number,
  g: number,
  b: number,
  filterId: FilterId
): [number, number, number] {
  switch (filterId) {
    case 'original':
      return [r, g, b];

    case 'korean-glow': {
      // Bright airy highlights + soft rosy warmth
      const nr = r * 1.06 + 10;
      const ng = g * 1.04 + 7;
      const nb = b * 1.03 + 9;
      return [nr, ng, nb];
    }

    case 'kodak-gold': {
      const nr = r * 1.1 + 10;
      const ng = g * 1.03 + 4;
      const nb = b * 0.88 - 2;
      return [nr, ng, nb];
    }

    case 'vintage-sepia': {
      const nr = r * 0.393 + g * 0.769 + b * 0.189;
      const ng = r * 0.349 + g * 0.686 + b * 0.168;
      const nb = r * 0.272 + g * 0.534 + b * 0.131;
      return [nr, ng, nb];
    }

    case 'bw-contrast': {
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const c = (lum - 128) * 1.28 + 128;
      return [c, c, c];
    }

    case 'cyberpunk': {
      const lum = (r + g + b) / 3;
      const nr = lum < 120 ? r * 0.8 + 18 : r * 1.14 + 8;
      const ng = g * 0.92 + 6;
      const nb = lum < 130 ? b * 1.22 + 22 : b * 1.1 + 10;
      return [nr, ng, nb];
    }

    case 'soft-pastel': {
      // Lifted shadows + gentle milky contrast
      const nr = r * 0.92 + 22;
      const ng = g * 0.92 + 20;
      const nb = b * 0.94 + 24;
      return [nr, ng, nb];
    }

    case 'retro-ccd': {
      // Early 2000s digital camera cool tint & punchy midtones
      const nr = (r - 128) * 1.12 + 126;
      const ng = (g - 128) * 1.12 + 129;
      const nb = (b - 128) * 1.15 + 136;
      return [nr, ng, nb];
    }

    case 'fuji-pro': {
      const nr = r * 0.98 + 6;
      const ng = g * 1.05 + 8;
      const nb = b * 1.04 + 10;
      return [nr, ng, nb];
    }

    case 'warm-sunset': {
      const nr = r * 1.15 + 12;
      const ng = g * 0.98 + 4;
      const nb = b * 0.82;
      return [nr, ng, nb];
    }

    case 'moody-noir': {
      const lum = r * 0.25 + g * 0.6 + b * 0.15;
      const nr = (lum * 0.65 + r * 0.35 - 128) * 1.22 + 116;
      const ng = (lum * 0.65 + g * 0.35 - 128) * 1.22 + 118;
      const nb = (lum * 0.65 + b * 0.35 - 128) * 1.22 + 124;
      return [nr, ng, nb];
    }

    case 'dreamy-rose': {
      const nr = r * 1.09 + 14;
      const ng = g * 0.96 + 6;
      const nb = b * 1.04 + 12;
      return [nr, ng, nb];
    }
  }
}

/**
 * Pure pixel-buffer filter pipeline compatible with every browser including iOS Safari.
 */
export function applyFilterToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adjustments: FilterAdjustments
): void {
  const { filterId, intensity, brightness, contrast, smoothness } = adjustments;
  const isNoOp =
    filterId === 'original' &&
    brightness === 0 &&
    contrast === 0 &&
    smoothness === 0;

  if (isNoOp) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  if (smoothness > 0) {
    applySkinSmoothness(data, width, height, smoothness);
  }

  const mix = Math.max(0, Math.min(1, intensity / 100));
  const brightOffset = brightness * 1.6;
  const contrastFactor = (259 * (contrast * 1.8 + 255)) / (255 * (259 - contrast * 1.8));

  for (let i = 0; i < data.length; i += 4) {
    const r0 = data[i];
    const g0 = data[i + 1];
    const b0 = data[i + 2];

    let r = r0;
    let g = g0;
    let b = b0;

    if (filterId !== 'original' && mix > 0) {
      const [fr, fg, fb] = transformPresetPixel(r0, g0, b0, filterId);
      r = r0 + (fr - r0) * mix;
      g = g0 + (fg - g0) * mix;
      b = b0 + (fb - b0) * mix;
    }

    if (brightness !== 0) {
      r += brightOffset;
      g += brightOffset;
      b += brightOffset;
    }

    if (contrast !== 0) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;
    }

    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }

  ctx.putImageData(imgData, 0, 0);
}
