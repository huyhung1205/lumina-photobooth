import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SOURCE_DIR = path.join(ROOT, 'PhotoXinhh_Templates');
const PUBLIC_FRAMES_ORIG = path.join(ROOT, 'public', 'frames', 'original');
const PUBLIC_FRAMES_GEN = path.join(ROOT, 'public', 'frames', 'generated');
const OUTPUT_MANIFEST = path.join(ROOT, 'src', 'data', 'generatedFrames.json');

// ============================================================================
// Pure Node.js PNG Decoder (supports Color Types 0, 2, 3, 4, 6; 8-bit & 16-bit)
// ============================================================================

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngAlpha(buffer) {
  // Verify PNG signature
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buffer[i] !== sig[i]) {
      throw new Error('Invalid PNG signature');
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  let interlace = 0;
  let paletteAlpha = null;
  const idatChunks = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (type === 'IHDR') {
      width = buffer.readUInt32BE(dataStart);
      height = buffer.readUInt32BE(dataStart + 4);
      bitDepth = buffer[dataStart + 8];
      colorType = buffer[dataStart + 9];
      interlace = buffer[dataStart + 12];
    } else if (type === 'tRNS') {
      paletteAlpha = buffer.subarray(dataStart, dataEnd);
    } else if (type === 'IDAT') {
      idatChunks.push(buffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4; // skip CRC
  }

  if (!width || !height || interlace !== 0) {
    // Fallback for interlaced or malformed PNGs
    return { width, height, alpha: null };
  }

  const compressed = Buffer.concat(idatChunks);
  const raw = zlib.inflateSync(compressed);

  const channelsMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsMap[colorType] ?? 4;
  const bytesPerPixel = Math.max(1, (channels * bitDepth) / 8);
  const stride = Math.ceil((width * channels * bitDepth) / 8);

  const pixels = new Uint8Array(height * stride);
  let rawIdx = 0;

  for (let y = 0; y < height; y++) {
    const filterType = raw[rawIdx++];
    const rowStart = y * stride;
    const prevRowStart = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rawIdx++];
      const a = x >= bytesPerPixel ? pixels[rowStart + x - bytesPerPixel] : 0;
      const b = y > 0 ? pixels[prevRowStart + x] : 0;
      const c =
        y > 0 && x >= bytesPerPixel ? pixels[prevRowStart + x - bytesPerPixel] : 0;

      let recon = val;
      if (filterType === 1) recon = (val + a) & 0xff;
      else if (filterType === 2) recon = (val + b) & 0xff;
      else if (filterType === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;

      pixels[rowStart + x] = recon;
    }
  }

  const alpha = new Uint8Array(width * height);
  if (colorType === 6) {
    const step = bitDepth === 16 ? 8 : 4;
    const alphaOffset = bitDepth === 16 ? 6 : 3;
    for (let y = 0; y < height; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        alpha[y * width + x] = pixels[row + x * step + alphaOffset];
      }
    }
  } else if (colorType === 4) {
    const step = bitDepth === 16 ? 4 : 2;
    const alphaOffset = bitDepth === 16 ? 2 : 1;
    for (let y = 0; y < height; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        alpha[y * width + x] = pixels[row + x * step + alphaOffset];
      }
    }
  } else if (colorType === 3 && paletteAlpha) {
    for (let y = 0; y < height; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        const idx = pixels[row + x];
        alpha[y * width + x] = idx < paletteAlpha.length ? paletteAlpha[idx] : 255;
      }
    }
  } else {
    alpha.fill(255);
  }

  return { width, height, alpha };
}

// ============================================================================
// Alpha Channel Slot Detection (Connected-Component Bounding Box on Grid)
// ============================================================================

function detectTransparentSlots(width, height, alpha) {
  if (!alpha) return [];

  // Downsample to ~200px wide grid for fast, noise-resistant connected-component detection
  const step = Math.max(1, Math.floor(width / 220));
  const gw = Math.floor(width / step);
  const gh = Math.floor(height / step);
  const visited = new Uint8Array(gw * gh);
  const isTransparent = (gx, gy) => {
    const px = gx * step;
    const py = gy * step;
    return alpha[py * width + px] < 120;
  };

  const rawBoxes = [];
  const queue = new Int32Array(gw * gh);

  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const gi = gy * gw + gx;
      if (visited[gi] || !isTransparent(gx, gy)) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = gi;
      visited[gi] = 1;

      let minX = gx;
      let maxX = gx;
      let minY = gy;
      let maxY = gy;
      let count = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % gw;
        const cy = (cur / gw) | 0;
        count++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          cx > 0 ? cur - 1 : -1,
          cx + 1 < gw ? cur + 1 : -1,
          cy > 0 ? cur - gw : -1,
          cy + 1 < gh ? cur + gw : -1,
        ];

        for (const n of neighbors) {
          if (n >= 0 && !visited[n]) {
            const nx = n % gw;
            const ny = (n / gw) | 0;
            if (isTransparent(nx, ny)) {
              visited[n] = 1;
              queue[tail++] = n;
            }
          }
        }
      }

      const bw = (maxX - minX + 1) * step;
      const bh = (maxY - minY + 1) * step;
      const areaRatio = (bw * bh) / (width * height);

      // Filter out tiny transparent specks, edge margins, or full-canvas empty frames
      const touchesOuterEdge =
        minX === 0 && minY === 0 && maxX >= gw - 2 && maxY >= gh - 2;

      if (
        !touchesOuterEdge &&
        areaRatio > 0.025 &&
        bw > width * 0.14 &&
        bh > height * 0.08 &&
        count > 20
      ) {
        // Expand by 2px safely so anti-aliased inner edges have zero gaps
        const x = Math.max(0, minX * step - 2);
        const y = Math.max(0, minY * step - 2);
        const w = Math.min(width - x, bw + 4);
        const h = Math.min(height - y, bh + 4);
        rawBoxes.push({ x, y, width: w, height: h });
      }
    }
  }

  // Sort in natural reading order (top-to-bottom row bands, then left-to-right)
  rawBoxes.sort((a, b) => {
    const rowTol = Math.min(a.height, b.height) * 0.4;
    if (Math.abs(a.y - b.y) <= rowTol) {
      return a.x - b.x;
    }
    return a.y - b.y;
  });

  return rawBoxes;
}

function classifyLayout(slots, width, height, folderHint) {
  const ratio = height / width;

  // Vertical 1:3 strips (e.g. 600x1800, 1200x3600) are 1x4 or 1x3
  if (ratio > 2.2) {
    if (slots.length === 3) return '1x3';
    return '1x4';
  }

  if (slots.length === 4) {
    const xs = slots.map((s) => s.x + s.width / 2);
    const xSpread = Math.max(...xs) - Math.min(...xs);
    return xSpread < width * 0.2 ? '1x4' : '2x2';
  }
  if (slots.length === 6) {
    const xs = slots.map((s) => s.x + s.width / 2);
    const xSpread = Math.max(...xs) - Math.min(...xs);
    return xSpread > width * 0.2 ? '2x3' : 'other';
  }
  if (slots.length === 3) return '1x3';
  if (slots.length === 8) return '2x4';
  if (slots.length === 1) return '1x1';

  if (folderHint === '2x2' || folderHint === '2x3' || folderHint === '1x4') {
    return folderHint;
  }
  return 'other';
}

function fallbackSlotsForLayout(layout, width, height) {
  if (layout === '1x4') {
    const padX = Math.round(width * 0.08);
    const padTop = Math.round(height * 0.04);
    const padBottom = Math.round(height * 0.12);
    const gap = Math.round(height * 0.02);
    const sw = width - padX * 2;
    const sh = Math.round((height - padTop - padBottom - gap * 3) / 4);
    return Array.from({ length: 4 }, (_, i) => ({
      x: padX,
      y: padTop + i * (sh + gap),
      width: sw,
      height: sh,
    }));
  }
  if (layout === '2x2') {
    const padX = Math.round(width * 0.06);
    const padTop = Math.round(height * 0.05);
    const padBottom = Math.round(height * 0.14);
    const gap = Math.round(width * 0.03);
    const sw = Math.round((width - padX * 2 - gap) / 2);
    const sh = Math.round((height - padTop - padBottom - gap) / 2);
    return [
      { x: padX, y: padTop, width: sw, height: sh },
      { x: padX + sw + gap, y: padTop, width: sw, height: sh },
      { x: padX, y: padTop + sh + gap, width: sw, height: sh },
      { x: padX + sw + gap, y: padTop + sh + gap, width: sw, height: sh },
    ];
  }
  if (layout === '2x3') {
    const padX = Math.round(width * 0.06);
    const padTop = Math.round(height * 0.05);
    const padBottom = Math.round(height * 0.12);
    const gap = Math.round(width * 0.03);
    const sw = Math.round((width - padX * 2 - gap) / 2);
    const sh = Math.round((height - padTop - padBottom - gap * 2) / 3);
    const res = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        res.push({
          x: padX + c * (sw + gap),
          y: padTop + r * (sh + gap),
          width: sw,
          height: sh,
        });
      }
    }
    return res;
  }
  return [
    {
      x: Math.round(width * 0.08),
      y: Math.round(height * 0.06),
      width: Math.round(width * 0.84),
      height: Math.round(height * 0.72),
    },
  ];
}

function inferCategory(name) {
  const n = name.toLowerCase();
  if (/film|kodak|fuji|ccd|retro|camera|analog/.test(n)) return 'film';
  if (/y2k|cyber|neon|acid|chrome|pixel|game|space/.test(n)) return 'y2k';
  if (/cute|pink|bunny|cat|bear|hello|kitty|melody|love|heart|hoa|gấu|mèo|thỏ|dâu/.test(n))
    return 'cute';
  if (/noel|xmas|christmas|tết|birthday|happy|day|party|valentine|halloween/.test(n))
    return 'festive';
  if (/basic|minimal|white|black|classic|simple/.test(n)) return 'minimal';
  return 'templates';
}

function cleanDisplayName(filename) {
  return filename
    .replace(/\.png$/i, '')
    .replace(/^\d+_/, '')
    .replace(/_/g, ' ')
    .trim();
}

// ============================================================================
// Phase 2: Generate 32 Modern SVG Graphic Frames
// ============================================================================

function buildSvgFrame({
  width,
  height,
  slots,
  bgDefs,
  bgFill,
  decorations,
  footerTitle,
  footerSub,
  textColor,
  borderColor = 'none',
  borderWidth = 0,
  slotRadius = 16,
}) {
  const maskRects = slots
    .map(
      (s) =>
        `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${slotRadius}" fill="black"/>`
    )
    .join('\n      ');

  const slotBorders =
    borderColor !== 'none' && borderWidth > 0
      ? slots
          .map(
            (s) =>
              `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${slotRadius}" fill="none" stroke="${borderColor}" stroke-width="${borderWidth}"/>`
          )
          .join('\n  ')
      : '';

  const footerY = height - Math.round(height * 0.055);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    ${bgDefs}
    <mask id="slot-cutout">
      <rect width="${width}" height="${height}" fill="white"/>
      ${maskRects}
    </mask>
  </defs>
  <g mask="url(#slot-cutout)">
    <rect width="${width}" height="${height}" fill="${bgFill}"/>
    ${decorations}
  </g>
  ${slotBorders}
  <text x="${width / 2}" y="${footerY - 12}" text-anchor="middle" fill="${textColor}" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${Math.round(width * 0.04)}">${footerTitle}</text>
  <text x="${width / 2}" y="${footerY + 26}" text-anchor="middle" fill="${textColor}" opacity="0.78" font-family="monospace" font-weight="600" font-size="${Math.round(width * 0.025)}">${footerSub}</text>
</svg>`;
}

function generateNewSvgFrames() {
  fs.mkdirSync(PUBLIC_FRAMES_GEN, { recursive: true });

  const presets = [
    // Gradient & Aura (8)
    { id: 'gen_aura_peach', name: 'Aura Peach Glow', layout: '1x4', category: 'generated', c1: '#ffedd5', c2: '#fda4af', text: '#881337', style: 'aura', sub: 'AURA SEOUL • \'26' },
    { id: 'gen_aura_lavender', name: 'Aura Lavender Mist', layout: '1x4', category: 'generated', c1: '#f3e8ff', c2: '#c4b5fd', text: '#4c1d95', style: 'aura', sub: 'DREAMY AURA • \'26' },
    { id: 'gen_glass_frost', name: 'Glassmorphism Frost', layout: '2x2', category: 'generated', c1: '#e0f2fe', c2: '#f0abfc', text: '#1e1b4b', style: 'glass', sub: 'FROST STUDIO' },
    { id: 'gen_sunset_glow', name: 'Sunset Aura 2x2', layout: '2x2', category: 'generated', c1: '#fef08a', c2: '#fb7185', text: '#7f1d1d', style: 'aura', sub: 'GOLDEN HOUR' },
    { id: 'gen_ocean_mist', name: 'Ocean Breeze 2x3', layout: '2x3', category: 'generated', c1: '#cffafe', c2: '#38bdf8', text: '#0c4a6e', style: 'aura', sub: 'OCEAN BREEZE' },
    { id: 'gen_holo_pearl', name: 'Holographic Pearl', layout: '1x4', category: 'generated', c1: '#fdf4ff', c2: '#bae6fd', text: '#3b0764', style: 'glass', sub: 'PEARL STUDIO' },
    { id: 'gen_rose_quartz', name: 'Rose Quartz Silk', layout: '2x2', category: 'generated', c1: '#ffe4e6', c2: '#fbcfe8', text: '#9d174d', style: 'aura', sub: 'ROSE QUARTZ' },
    { id: 'gen_matcha_latte', name: 'Matcha Cream 1x4', layout: '1x4', category: 'generated', c1: '#ecfccb', c2: '#a7f3d0', text: '#14532d', style: 'aura', sub: 'MATCHA CAFÉ' },

    // Y2K & Cyber (8)
    { id: 'gen_cyber_chrome', name: 'Cyber Chrome Y2K', layout: '1x4', category: 'y2k', c1: '#27272a', c2: '#09090b', text: '#22d3ee', style: 'y2k', sub: 'Y2K // 2000' },
    { id: 'gen_acid_wireframe', name: 'Acid Lime Wire', layout: '2x2', category: 'y2k', c1: '#09090b', c2: '#1a2e05', text: '#a3e635', style: 'y2k', sub: 'ACID SYSTEM' },
    { id: 'gen_pixel_matrix', name: 'Pixel Matrix 1x4', layout: '1x4', category: 'y2k', c1: '#020617', c2: '#064e3b', text: '#4ade80', style: 'y2k', sub: 'MATRIX CAM' },
    { id: 'gen_neon_arcade', name: 'Neon Pink Arcade', layout: '2x2', category: 'y2k', c1: '#3b0764', c2: '#be185d', text: '#f9a8d4', style: 'y2k', sub: 'ARCADE 1999' },
    { id: 'gen_silver_star', name: 'Silver Starlight', layout: '1x4', category: 'y2k', c1: '#e4e4e7', c2: '#a1a1aa', text: '#18181b', style: 'y2k', sub: 'STARLIGHT ✦' },
    { id: 'gen_holo_butterfly', name: 'Holo Cyber 2x3', layout: '2x3', category: 'y2k', c1: '#1e1b4b', c2: '#701a75', text: '#e879f9', style: 'y2k', sub: 'CYBER BUTTERFLY' },
    { id: 'gen_glitch_grid', name: 'Glitch Grid 1x4', layout: '1x4', category: 'y2k', c1: '#18181b', c2: '#1e293b', text: '#38bdf8', style: 'y2k', sub: 'GLITCH // 404' },
    { id: 'gen_metal_heart', name: 'Metallic Heart 2x2', layout: '2x2', category: 'y2k', c1: '#3f3f46', c2: '#18181b', text: '#f4f4f5', style: 'y2k', sub: 'CHROME HEART' },

    // Cute & Coquette (8)
    { id: 'gen_coquette_bow', name: 'Coquette Ribbon Pink', layout: '1x4', category: 'cute', c1: '#fff1f2', c2: '#ffe4e6', text: '#be123c', style: 'coquette', sub: 'COQUETTE ♡' },
    { id: 'gen_cherry_gingham', name: 'Cherry Gingham 2x2', layout: '2x2', category: 'cute', c1: '#ffe4e6', c2: '#fecdd3', text: '#9f1239', style: 'gingham', sub: 'CHERRY PIE 🍒' },
    { id: 'gen_bunny_washi', name: 'Bunny Washi Diary', layout: '1x4', category: 'cute', c1: '#fef3c7', c2: '#fde68a', text: '#78350f', style: 'coquette', sub: 'DAILY DIARY' },
    { id: 'gen_berry_shortcake', name: 'Berry Shortcake', layout: '2x2', category: 'cute', c1: '#fdf2f8', c2: '#fbcfe8', text: '#831843', style: 'coquette', sub: 'SWEET BERRY' },
    { id: 'gen_sky_dream', name: 'Sky Cloud Dream', layout: '1x4', category: 'cute', c1: '#bae6fd', c2: '#e0f2fe', text: '#0369a1', style: 'coquette', sub: 'CLOUDY DAY' },
    { id: 'gen_bear_cafe', name: 'Bear Café 2x3', layout: '2x3', category: 'cute', c1: '#f5ebe0', c2: '#e3d5ca', text: '#5e503f', style: 'coquette', sub: 'TEDDY CAFÉ' },
    { id: 'gen_daisy_cream', name: 'Buttercream Daisy', layout: '1x4', category: 'cute', c1: '#fefce8', c2: '#fef08a', text: '#854d0e', style: 'coquette', sub: 'DAISY BLOOM' },
    { id: 'gen_sweet_macaron', name: 'Sweet Macaron 2x2', layout: '2x2', category: 'cute', c1: '#f3e8ff', c2: '#fce7f3', text: '#6b21a8', style: 'gingham', sub: 'MACARON PARIS' },

    // Retro Film & Magazine (8)
    { id: 'gen_kodak_portra', name: 'Kodak Portra 400', layout: '1x4', category: 'film', c1: '#1c1917', c2: '#0c0a09', text: '#fbbf24', style: 'film', sub: 'PORTRA 400 • 35MM' },
    { id: 'gen_fuji_400h', name: 'Fuji Pro 400H', layout: '1x4', category: 'film', c1: '#064e3b', c2: '#022c22', text: '#6ee7b7', style: 'film', sub: 'FUJIFILM 400H' },
    { id: 'gen_cinestill_800', name: 'CineStill 800T', layout: '2x2', category: 'film', c1: '#0f172a', c2: '#1e1b4b', text: '#fb7185', style: 'film', sub: 'CINESTILL 800T' },
    { id: 'gen_ilford_contact', name: 'Ilford Contact 2x3', layout: '2x3', category: 'film', c1: '#09090b', c2: '#18181b', text: '#e4e4e7', style: 'film', sub: 'ILFORD HP5' },
    { id: 'gen_vogue_issue', name: 'Vogue Editorial', layout: '1x4', category: 'minimal', c1: '#ffffff', c2: '#f4f4f5', text: '#18181b', style: 'magazine', sub: 'STUDIO EDITION' },
    { id: 'gen_harpers_cover', name: 'Harper Portrait 2x2', layout: '2x2', category: 'minimal', c1: '#fafafa', c2: '#e4e4e7', text: '#09090b', style: 'magazine', sub: 'PORTRAIT ISSUE' },
    { id: 'gen_airmail_post', name: 'Airmail Love Post', layout: '1x4', category: 'festive', c1: '#9f1239', c2: '#881337', text: '#ffe4e6', style: 'coquette', sub: 'LOVE MAIL • XOXO' },
    { id: 'gen_polaroid_1985', name: 'Vintage 1985 Strip', layout: '1x4', category: 'film', c1: '#f5efe6', c2: '#e7dec8', text: '#44403c', style: 'magazine', sub: 'VINTAGE 1985' },
  ];

  const generatedEntries = [];

  for (const p of presets) {
    const dims =
      p.layout === '1x4'
        ? { w: 800, h: 2400 }
        : { w: 1200, h: 1800 };
    const slots = fallbackSlotsForLayout(p.layout, dims.w, dims.h);

    const bgDefs = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.c1}"/>
      <stop offset="100%" stop-color="${p.c2}"/>
    </linearGradient>`;

    let decorations = '';
    if (p.style === 'aura') {
      decorations = `
        <circle cx="${dims.w * 0.15}" cy="${dims.h * 0.12}" r="${dims.w * 0.25}" fill="#ffffff" opacity="0.28"/>
        <circle cx="${dims.w * 0.85}" cy="${dims.h * 0.85}" r="${dims.w * 0.3}" fill="#ffffff" opacity="0.22"/>
      `;
    } else if (p.style === 'glass') {
      decorations = `
        <rect x="24" y="24" width="${dims.w - 48}" height="${dims.h - 48}" rx="28" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.65"/>
        <circle cx="${dims.w * 0.82}" cy="${dims.h * 0.08}" r="${dims.w * 0.12}" fill="#ffffff" opacity="0.35"/>
      `;
    } else if (p.style === 'y2k') {
      decorations = `
        <path d="M 0 ${dims.h * 0.15} L ${dims.w} ${dims.h * 0.05} M 0 ${dims.h * 0.85} L ${dims.w} ${dims.h * 0.75}" stroke="${p.text}" stroke-width="2" opacity="0.25"/>
        <polygon points="${dims.w * 0.1},${dims.h * 0.03} ${dims.w * 0.11},${dims.h * 0.045} ${dims.w * 0.13},${dims.h * 0.05} ${dims.w * 0.11},${dims.h * 0.055} ${dims.w * 0.1},${dims.h * 0.07} ${dims.w * 0.09},${dims.h * 0.055} ${dims.w * 0.07},${dims.h * 0.05} ${dims.w * 0.09},${dims.h * 0.045}" fill="${p.text}" opacity="0.9"/>
        <polygon points="${dims.w * 0.9},${dims.h * 0.92} ${dims.w * 0.91},${dims.h * 0.935} ${dims.w * 0.93},${dims.h * 0.94} ${dims.w * 0.91},${dims.h * 0.945} ${dims.w * 0.9},${dims.h * 0.96} ${dims.w * 0.89},${dims.h * 0.945} ${dims.w * 0.87},${dims.h * 0.94} ${dims.w * 0.89},${dims.h * 0.935}" fill="${p.text}" opacity="0.9"/>
      `;
    } else if (p.style === 'gingham') {
      let stripes = '';
      for (let x = 0; x < dims.w; x += 80) {
        stripes += `<rect x="${x}" y="0" width="40" height="${dims.h}" fill="#ffffff" opacity="0.22"/>`;
      }
      for (let y = 0; y < dims.h; y += 80) {
        stripes += `<rect x="0" y="${y}" width="${dims.w}" height="40" fill="#ffffff" opacity="0.22"/>`;
      }
      decorations = stripes;
    } else if (p.style === 'coquette') {
      decorations = `
        <rect x="20" y="20" width="${dims.w - 40}" height="${dims.h - 40}" rx="20" fill="none" stroke="${p.text}" stroke-width="3" stroke-dasharray="12 10" opacity="0.35"/>
      `;
    } else if (p.style === 'film') {
      let sprockets = '';
      for (let y = 40; y < dims.h - 40; y += 90) {
        sprockets += `<rect x="14" y="${y}" width="22" height="36" rx="5" fill="${p.text}" opacity="0.8"/>`;
        sprockets += `<rect x="${dims.w - 36}" y="${y}" width="22" height="36" rx="5" fill="${p.text}" opacity="0.8"/>`;
      }
      decorations = sprockets;
    } else if (p.style === 'magazine') {
      decorations = `
        <line x1="40" y1="${dims.h - 140}" x2="${dims.w - 40}" y2="${dims.h - 140}" stroke="${p.text}" stroke-width="2" opacity="0.3"/>
      `;
    }

    const svgContent = buildSvgFrame({
      width: dims.w,
      height: dims.h,
      slots,
      bgDefs,
      bgFill: 'url(#bg)',
      decorations,
      footerTitle: p.name.toUpperCase(),
      footerSub: p.sub,
      textColor: p.text,
      borderColor: '#ffffff',
      borderWidth: p.style === 'film' ? 2 : 5,
      slotRadius: p.style === 'film' ? 6 : 16,
    });

    const filename = `${p.id}.svg`;
    fs.writeFileSync(path.join(PUBLIC_FRAMES_GEN, filename), svgContent, 'utf8');

    generatedEntries.push({
      id: p.id,
      name: p.name,
      layout: p.layout,
      category: p.category,
      source: 'generated',
      imageUrl: `frames/generated/${filename}`,
      width: dims.w,
      height: dims.h,
      slots,
    });
  }

  return generatedEntries;
}

// ============================================================================
// Main Scanner
// ============================================================================

function collectPngFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectPngFiles(full));
    } else if (entry.isFile() && /\.png$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function main() {
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`Source directory not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  fs.mkdirSync(PUBLIC_FRAMES_ORIG, { recursive: true });
  const pngFiles = collectPngFiles(SOURCE_DIR);
  console.log(`Found ${pngFiles.length} PNG files in PhotoXinhh_Templates.`);

  const entries = [];
  const counts = { '1x4': 0, '2x2': 0, '2x3': 0, other: 0 };

  pngFiles.forEach((filePath, index) => {
    const relFromSource = path.relative(SOURCE_DIR, filePath);
    const folderHint = relFromSource.split(path.sep)[0];
    const baseName = path.basename(filePath);
    const displayName = cleanDisplayName(baseName);

    const buf = fs.readFileSync(filePath);
    let width = 800;
    let height = 2400;
    let slots = [];

    try {
      const decoded = decodePngAlpha(buf);
      width = decoded.width || 800;
      height = decoded.height || 2400;
      slots = detectTransparentSlots(width, height, decoded.alpha);
    } catch (err) {
      console.warn(`Warning: Failed to decode ${relFromSource}: ${err.message}`);
    }

    const layout = classifyLayout(slots, width, height, folderHint);
    if (slots.length === 0) {
      slots = fallbackSlotsForLayout(layout, width, height);
    }

    if (layout === '1x4') counts['1x4']++;
    else if (layout === '2x2') counts['2x2']++;
    else if (layout === '2x3') counts['2x3']++;
    else counts.other++;

    // Copy safely to public/frames/original/tpl_XXX.png (ASCII URL-safe, never modifies original)
    const safeFilename = `tpl_${String(index + 1).padStart(3, '0')}.png`;
    fs.copyFileSync(filePath, path.join(PUBLIC_FRAMES_ORIG, safeFilename));

    entries.push({
      id: `tpl_${String(index + 1).padStart(3, '0')}`,
      name: displayName,
      layout,
      category: inferCategory(displayName),
      source: 'original',
      imageUrl: `frames/original/${safeFilename}`,
      width,
      height,
      slots,
    });
  });

  const generated = generateNewSvgFrames();
  const allFrames = [...entries, ...generated];

  fs.mkdirSync(path.dirname(OUTPUT_MANIFEST), { recursive: true });
  fs.writeFileSync(OUTPUT_MANIFEST, JSON.stringify(allFrames, null, 2), 'utf8');

  console.log('--- Scan Summary (Original 223 PNGs) ---');
  console.log(`1x4: ${counts['1x4']}`);
  console.log(`2x2: ${counts['2x2']}`);
  console.log(`2x3: ${counts['2x3']}`);
  console.log(`other: ${counts.other}`);
  console.log(`Generated new SVG frames: ${generated.length}`);
  console.log(`Total frames in manifest: ${allFrames.length}`);
  console.log(`Manifest written to: ${OUTPUT_MANIFEST}`);
}

main();
