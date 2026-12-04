import { FrameArtworkId } from '../types/photobooth';

export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArtworkContext {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  scale: number;
  paddingBottom: number;
  slotRects: SlotRect[];
}

// ============================================================================
// Reusable Vector Shape Primitives (100% Canvas 2D — Zero CORS / External URLs)
// ============================================================================

function draw4PointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string | CanvasGradient,
  stroke?: string
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, outerR * 0.08);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string | CanvasGradient,
  stroke?: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  const s = size * 0.5;
  ctx.moveTo(0, s * 0.75);
  ctx.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.7, -s * 1.15, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 0.7, -s * 1.15, s * 1.3, -s * 0.1, 0, s * 0.75);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRibbonBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  outline = '#ffffff'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.2, size * 0.08);

  // Left & right loops
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * size * 0.65, -size * 0.45, dir * size * 0.65, 0);
    ctx.quadraticCurveTo(dir * size * 0.65, size * 0.45, 0, 0);
    ctx.fill();
    ctx.stroke();

    // Ribbon tail
    ctx.beginPath();
    ctx.moveTo(0, size * 0.05);
    ctx.lineTo(dir * size * 0.42, size * 0.52);
    ctx.lineTo(dir * size * 0.18, size * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  // Center knot
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStrawberry(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Berry body
  ctx.beginPath();
  ctx.moveTo(0, size * 0.55);
  ctx.bezierCurveTo(-size * 0.55, size * 0.15, -size * 0.48, -size * 0.35, 0, -size * 0.32);
  ctx.bezierCurveTo(size * 0.48, -size * 0.35, size * 0.55, size * 0.15, 0, size * 0.55);
  ctx.fillStyle = '#fb7185';
  ctx.fill();
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = Math.max(1, size * 0.06);
  ctx.stroke();

  // Leaves
  ctx.fillStyle = '#4ade80';
  for (const angle of [-0.6, 0, 0.6]) {
    ctx.save();
    ctx.translate(0, -size * 0.32);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.1, size * 0.1, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Seeds
  ctx.fillStyle = '#fef08a';
  const seeds = [
    [-0.16, -0.05],
    [0.16, -0.05],
    [0, 0.12],
    [-0.12, 0.25],
    [0.12, 0.25],
  ];
  for (const [sx, sy] of seeds) {
    ctx.beginPath();
    ctx.arc(sx * size, sy * size, Math.max(1, size * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bw: number,
  bh: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  const weights = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2];
  const totalUnits = weights.reduce((a, b) => a + b * 1.6, 0);
  const unitW = bw / totalUnits;
  let curX = x;
  for (let i = 0; i < weights.length; i++) {
    const barW = weights[i] * unitW;
    ctx.fillRect(curX, y, barW, bh);
    curX += barW + unitW * 0.9;
  }
  ctx.restore();
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color = '#ffffff'
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - size * 0.35, cy + size * 0.05, size * 0.28, 0, Math.PI * 2);
  ctx.arc(cx, cy - size * 0.12, size * 0.36, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.36, cy + size * 0.05, size * 0.26, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.12, cy + size * 0.12, size * 0.28, 0, Math.PI * 2);
  ctx.arc(cx - size * 0.14, cy + size * 0.12, size * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.24, -r * 0.78);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.24, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// Per-Theme Foreground Artwork Renderers
// ============================================================================

export function drawFrameForegroundArtwork(
  artworkId: FrameArtworkId,
  ac: ArtworkContext
): void {
  const { ctx, w, h, scale, paddingBottom, slotRects } = ac;
  if (artworkId === 'none') return;

  ctx.save();

  switch (artworkId) {
    case 'kodak-gold':
    case 'fuji-superia':
    case 'ilford-bw': {
      const isKodak = artworkId === 'kodak-gold';
      const isFuji = artworkId === 'fuji-superia';
      const accent = isKodak ? '#fbbf24' : isFuji ? '#4ade80' : '#e4e4e7';
      const subText = isKodak
        ? 'KODAK GOLD 400 • SAFETY FILM'
        : isFuji
          ? 'FUJIFILM SUPERIA X-TRA 400'
          : 'ILFORD HP5 PLUS 400 • B&W';

      // Frame numbers & triangle arrows beside each slot
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(w * 0.02)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      slotRects.forEach((r, idx) => {
        const sy = r.y * scale + (r.height * scale) / 2;
        const leftEdge = r.x * scale - w * 0.018;
        if (leftEdge > w * 0.03) {
          ctx.fillText(`${idx + 1}A`, leftEdge, sy);
        }
        // Small triangle arrow below slot
        const arrowX = r.x * scale + w * 0.025;
        const arrowY = (r.y + r.height) * scale + w * 0.012;
        ctx.beginPath();
        ctx.moveTo(arrowX, arrowY);
        ctx.lineTo(arrowX + w * 0.012, arrowY + w * 0.008);
        ctx.lineTo(arrowX, arrowY + w * 0.016);
        ctx.closePath();
        ctx.fill();
      });

      // Vertical edge film marking
      ctx.save();
      ctx.translate(w - w * 0.018, h * 0.45);
      ctx.rotate(-Math.PI / 2);
      ctx.font = `700 ${Math.round(w * 0.018)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.fillText(subText, 0, 0);
      ctx.restore();

      // Digital LED film date stamp on bottom-right of first/last slot corner
      if (slotRects.length > 0) {
        const last = slotRects[slotRects.length - 1];
        const dx = (last.x + last.width) * scale - w * 0.022;
        const dy = (last.y + last.height) * scale - w * 0.022;
        ctx.save();
        ctx.font = `700 ${Math.round(w * 0.026)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = isKodak ? '#f97316' : accent;
        ctx.shadowBlur = 8 * scale;
        ctx.fillStyle = isKodak ? '#fb923c' : accent;
        ctx.fillText("'26 12 04", dx, dy);
        ctx.restore();
      }

      if (isFuji) {
        drawBarcode(
          ctx,
          w * 0.09,
          h - paddingBottom * scale * 0.45,
          w * 0.16,
          paddingBottom * scale * 0.25,
          accent
        );
      }
      break;
    }

    case 'retro-ccd': {
      // Metallic inner bezel
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.strokeRect(w * 0.02, w * 0.02, w * 0.96, h - w * 0.04);

      // Top-left [● REC] badge
      const topY = w * 0.042;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(w * 0.08, topY, w * 0.012, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.font = `700 ${Math.round(w * 0.026)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('REC  5.0MP', w * 0.105, topY);

      // Top-right full battery icon
      const batW = w * 0.075;
      const batH = w * 0.032;
      const batX = w * 0.86;
      const batY = topY - batH / 2;
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.strokeRect(batX, batY, batW, batH);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(batX + batW, batY + batH * 0.25, w * 0.008, batH * 0.5);
      ctx.fillStyle = '#22c55e';
      for (let b = 0; b < 3; b++) {
        ctx.fillRect(
          batX + w * 0.007 + b * (batW * 0.3),
          batY + batH * 0.18,
          batW * 0.22,
          batH * 0.64
        );
      }

      // Corner HUD view brackets on each slot
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      const br = w * 0.024;
      for (const r of slotRects) {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const rh = r.height * scale;
        const pad = w * 0.012;
        ctx.beginPath();
        // TL
        ctx.moveTo(rx + pad, ry + pad + br);
        ctx.lineTo(rx + pad, ry + pad);
        ctx.lineTo(rx + pad + br, ry + pad);
        // BR
        ctx.moveTo(rx + rw - pad - br, ry + rh - pad);
        ctx.lineTo(rx + rw - pad, ry + rh - pad);
        ctx.lineTo(rx + rw - pad, ry + rh - pad - br);
        ctx.stroke();
      }
      break;
    }

    case 'seoul-strawberry': {
      // Corner strawberries, bows, and sparkles around slot edges
      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const rh = r.height * scale;

        if (idx % 2 === 0) {
          drawStrawberry(ctx, rx + w * 0.01, ry + w * 0.01, w * 0.055);
          draw4PointStar(ctx, rx + rw - w * 0.015, ry + rh - w * 0.015, w * 0.022, w * 0.007, '#ffffff', '#f43f5e');
        } else {
          drawRibbonBow(ctx, rx + rw - w * 0.01, ry + w * 0.01, w * 0.05, '#fb7185');
          drawStrawberry(ctx, rx + w * 0.015, ry + rh - w * 0.01, w * 0.05);
        }
      });

      // Cute Strawberry Milk Carton in bottom-left footer
      const mx = w * 0.12;
      const my = h - paddingBottom * scale * 0.5;
      const mw = w * 0.075;
      const mh = w * 0.095;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#9d174d';
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.fillRect(mx - mw / 2, my - mh / 2, mw, mh);
      ctx.strokeRect(mx - mw / 2, my - mh / 2, mw, mh);
      // Carton roof
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2, my - mh / 2);
      ctx.lineTo(mx, my - mh * 0.75);
      ctx.lineTo(mx + mw / 2, my - mh / 2);
      ctx.closePath();
      ctx.fillStyle = '#fda4af';
      ctx.fill();
      ctx.stroke();
      drawStrawberry(ctx, mx, my + mh * 0.05, mw * 0.45);
      ctx.restore();
      break;
    }

    case 'bunny-bear': {
      // Stitched notebook dashed border
      ctx.save();
      ctx.setLineDash([w * 0.018, w * 0.012]);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = Math.max(2, w * 0.004);
      ctx.strokeRect(w * 0.03, w * 0.025, w * 0.94, h - w * 0.05);
      ctx.restore();

      // Peeking Bunny Ears above first slot
      if (slotRects.length > 0) {
        const first = slotRects[0];
        const bx = first.x * scale + (first.width * scale) * 0.22;
        const by = first.y * scale;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = Math.max(1.5, w * 0.004);
        for (const offset of [-w * 0.025, w * 0.025]) {
          ctx.beginPath();
          ctx.ellipse(bx + offset, by - w * 0.022, w * 0.016, w * 0.038, offset * 0.003, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fda4af';
          ctx.beginPath();
          ctx.ellipse(bx + offset, by - w * 0.02, w * 0.008, w * 0.022, offset * 0.003, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
        }
        ctx.restore();
      }

      // Washi tape strips diagonally on slot corners
      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const tapeX = idx % 2 === 0 ? rx + w * 0.01 : rx + rw - w * 0.01;
        const tapeAngle = idx % 2 === 0 ? -0.6 : 0.6;
        ctx.save();
        ctx.translate(tapeX, ry + w * 0.005);
        ctx.rotate(tapeAngle);
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(244, 114, 182, 0.72)';
        ctx.fillRect(-w * 0.05, -w * 0.015, w * 0.1, w * 0.03);
        ctx.restore();
      });
      break;
    }

    case 'blue-sky-cloud': {
      // Fluffy clouds at top corners and footer
      drawCloud(ctx, w * 0.12, w * 0.05, w * 0.11, 'rgba(255,255,255,0.92)');
      drawCloud(ctx, w * 0.88, w * 0.07, w * 0.09, 'rgba(255,255,255,0.88)');
      drawCloud(ctx, w * 0.14, h - paddingBottom * scale * 0.45, w * 0.12, 'rgba(255,255,255,0.92)');
      drawCloud(ctx, w * 0.86, h - paddingBottom * scale * 0.55, w * 0.1, 'rgba(255,255,255,0.9)');

      // Paper airplane + dashed trail on right margin
      const px = w * 0.86;
      const py = h * 0.48;
      ctx.save();
      ctx.setLineDash([4 * scale, 5 * scale]);
      ctx.strokeStyle = 'rgba(14, 116, 144, 0.45)';
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      ctx.beginPath();
      ctx.moveTo(px - w * 0.06, py + w * 0.08);
      ctx.quadraticCurveTo(px - w * 0.02, py + w * 0.03, px, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(px, py);
      ctx.rotate(-0.4);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      ctx.beginPath();
      ctx.moveTo(w * 0.035, 0);
      ctx.lineTo(-w * 0.025, -w * 0.018);
      ctx.lineTo(-w * 0.015, 0);
      ctx.lineTo(-w * 0.025, w * 0.018);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'lavender-milk': {
      // Scalloped inner border + Y2K pastel sparkles & hearts
      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const rh = r.height * scale;
        draw4PointStar(ctx, rx + w * 0.01, ry + w * 0.01, w * 0.028, w * 0.009, '#c084fc', '#ffffff');
        if (idx % 2 === 1) {
          drawHeart(ctx, rx + rw - w * 0.012, ry + rh - w * 0.012, w * 0.04, '#f472b6', '#ffffff');
        }
      });
      drawRibbonBow(ctx, w * 0.85, h - paddingBottom * scale * 0.5, w * 0.055, '#c084fc');
      break;
    }

    case 'mint-choco': {
      // Chocolate chip dots & wafer corner accents
      const chipColors = ['#451a03', '#78350f', '#92400e'];
      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        ctx.fillStyle = chipColors[idx % chipColors.length];
        ctx.beginPath();
        ctx.arc(rx + rw - w * 0.012, ry + w * 0.012, w * 0.014, 0, Math.PI * 2);
        ctx.fill();
      });
      // Cute café cup icon in footer
      const cx = w * 0.14;
      const cy = h - paddingBottom * scale * 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.fillRect(cx - w * 0.03, cy - w * 0.03, w * 0.06, w * 0.07);
      ctx.strokeRect(cx - w * 0.03, cy - w * 0.03, w * 0.06, w * 0.07);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - w * 0.034, cy - w * 0.04, w * 0.068, w * 0.014);
      break;
    }

    case 'y2k-cyber-chrome': {
      // Metallic Chrome Gradient for Y2K 4-point stars and 3D hearts
      const chromeGrad = ctx.createLinearGradient(0, 0, w, h);
      chromeGrad.addColorStop(0, '#f4f4f5');
      chromeGrad.addColorStop(0.5, '#71717a');
      chromeGrad.addColorStop(1, '#e4e4e7');

      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const rh = r.height * scale;
        draw4PointStar(ctx, rx + w * 0.008, ry + w * 0.008, w * 0.036, w * 0.01, chromeGrad, '#22d3ee');
        if (idx % 2 === 0) {
          drawHeart(ctx, rx + rw - w * 0.01, ry + rh - w * 0.01, w * 0.048, chromeGrad, '#e879f9');
        }
      });

      // Wireframe orbit ring at footer
      const ox = w * 0.14;
      const oy = h - paddingBottom * scale * 0.5;
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      ctx.beginPath();
      ctx.ellipse(ox, oy, w * 0.055, w * 0.02, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox, oy, w * 0.028, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'acid-lime-grunge': {
      // Neon lime splatter blobs on corners
      ctx.fillStyle = '#a3e635';
      for (const [bx, by, br] of [
        [w * 0.08, w * 0.06, w * 0.035],
        [w * 0.92, h * 0.28, w * 0.028],
        [w * 0.1, h * 0.65, w * 0.024],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // Caution stripe bar above footer
      const barY = h - paddingBottom * scale * 0.92;
      const barH = w * 0.028;
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(0, barY, w, barH);
      ctx.fillStyle = '#09090b';
      ctx.font = `800 ${Math.round(w * 0.019)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KEEP OUT // STREETWEAR PHOTOBOOTH // KEEP OUT', w / 2, barY + barH / 2);

      // Melting smiley face in footer left
      const sx = w * 0.13;
      const sy = h - paddingBottom * scale * 0.42;
      const sr = w * 0.042;
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - sr * 0.6, sy + sr * 0.4, sr * 0.25, sr * 0.65);
      ctx.fillRect(sx + sr * 0.15, sy + sr * 0.4, sr * 0.2, sr * 0.5);
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(sx - sr * 0.32, sy - sr * 0.18, sr * 0.12, 0, Math.PI * 2);
      ctx.arc(sx + sr * 0.32, sy - sr * 0.18, sr * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy + sr * 0.05, sr * 0.45, 0.2, Math.PI - 0.2);
      ctx.lineWidth = Math.max(2, sr * 0.12);
      ctx.strokeStyle = '#09090b';
      ctx.stroke();

      drawBarcode(
        ctx,
        w * 0.75,
        h - paddingBottom * scale * 0.55,
        w * 0.16,
        paddingBottom * scale * 0.26,
        '#a3e635'
      );
      break;
    }

    case 'vaporwave-sunset': {
      // Striped retro sun disc in footer
      const sx = w * 0.14;
      const sy = h - paddingBottom * scale * 0.45;
      const sr = w * 0.048;
      const sunGrad = ctx.createLinearGradient(sx, sy - sr, sx, sy + sr);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(1, '#ec4899');
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = sunGrad;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = '#3b0764';
      for (let i = 1; i <= 4; i++) {
        ctx.fillRect(sx - sr, sy + sr * (i * 0.22 - 0.1), sr * 2, sr * 0.09);
      }
      ctx.restore();
      break;
    }

    case 'vogue-magazine': {
      // Editorial Masthead at very top
      ctx.fillStyle = '#18181b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(w * 0.068)}px Georgia, serif`;
      ctx.fillText('VOGUE', w / 2, w * 0.042);

      // Editorial issue subline
      ctx.font = `600 ${Math.round(w * 0.017)}px Inter, sans-serif`;
      ctx.fillStyle = '#52525b';
      ctx.fillText('THE STUDIO EDITION  •  SPECIAL PORTRAIT ISSUE', w / 2, h - paddingBottom * scale * 0.85);

      // Magazine barcode bottom right
      drawBarcode(
        ctx,
        w * 0.76,
        h - paddingBottom * scale * 0.48,
        w * 0.16,
        paddingBottom * scale * 0.26,
        '#18181b'
      );
      break;
    }

    case 'love-letter': {
      // Airmail diagonal red/white/blue stripes on outer border
      ctx.save();
      const stripeW = w * 0.025;
      for (let y = 0; y < h; y += stripeW * 2.5) {
        ctx.fillStyle = y % (stripeW * 5) === 0 ? '#fecdd3' : '#fb7185';
        ctx.fillRect(0, y, w * 0.016, stripeW);
        ctx.fillRect(w - w * 0.016, y, w * 0.016, stripeW);
      }
      ctx.restore();

      // Circular postal cancellation stamp at bottom-right of first slot
      if (slotRects.length > 0) {
        const first = slotRects[0];
        const cx = (first.x + first.width) * scale - w * 0.02;
        const cy = (first.y + first.height) * scale;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.25);
        ctx.strokeStyle = 'rgba(255, 228, 230, 0.85)';
        ctx.lineWidth = Math.max(1.5, w * 0.004);
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.055, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.042, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 228, 230, 0.9)';
        ctx.font = `700 ${Math.round(w * 0.016)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LOVE MAIL', 0, -w * 0.01);
        ctx.fillText('XOXO', 0, w * 0.012);
        ctx.restore();
      }
      break;
    }

    case 'merry-christmas': {
      // Festive string lights draped along top edge
      const bulbColors = ['#fde047', '#4ade80', '#38bdf8', '#fb7185'];
      ctx.save();
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.beginPath();
      ctx.moveTo(0, w * 0.02);
      ctx.quadraticCurveTo(w * 0.5, w * 0.06, w, w * 0.02);
      ctx.stroke();

      for (let i = 1; i <= 9; i++) {
        const t = i / 10;
        const bx = w * t;
        const by = w * 0.02 + Math.sin(t * Math.PI) * w * 0.022;
        const col = bulbColors[i % bulbColors.length];
        ctx.shadowColor = col;
        ctx.shadowBlur = 10 * scale;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by + w * 0.012, w * 0.012, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // White snowflakes around slot corners
      slotRects.forEach((r, idx) => {
        const rx = r.x * scale;
        const ry = r.y * scale;
        const rw = r.width * scale;
        const sx = idx % 2 === 0 ? rx + w * 0.01 : rx + rw - w * 0.01;
        drawSnowflake(ctx, sx, ry + w * 0.01, w * 0.028, 'rgba(255,255,255,0.9)');
      });

      // Wrapped gift box in footer
      const gx = w * 0.13;
      const gy = h - paddingBottom * scale * 0.45;
      const gs = w * 0.065;
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(gx - gs / 2, gy - gs / 2, gs, gs);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(gx - gs * 0.12, gy - gs / 2, gs * 0.24, gs);
      ctx.fillRect(gx - gs / 2, gy - gs * 0.12, gs, gs * 0.24);
      drawRibbonBow(ctx, gx, gy - gs / 2, gs * 0.45, '#fbbf24', '#7f1d1d');
      break;
    }

    case 'happy-birthday': {
      // Party bunting flags along the top edge
      const flagColors = ['#f43f5e', '#fbbf24', '#38bdf8', '#a855f7', '#4ade80'];
      const flagCount = 9;
      const flagW = w / flagCount;
      for (let i = 0; i < flagCount; i++) {
        ctx.fillStyle = flagColors[i % flagColors.length];
        ctx.beginPath();
        ctx.moveTo(i * flagW, 0);
        ctx.lineTo((i + 1) * flagW, 0);
        ctx.lineTo((i + 0.5) * flagW, w * 0.045);
        ctx.closePath();
        ctx.fill();
      }

      // Birthday Cake with lit candles in footer left
      const cx = w * 0.14;
      const cy = h - paddingBottom * scale * 0.42;
      const cw = w * 0.085;
      const ch = w * 0.055;
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - cw / 2, cy - ch / 2, cw, ch * 0.3);
      // Candles
      for (const offset of [-cw * 0.25, 0, cw * 0.25]) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx + offset - w * 0.004, cy - ch * 0.9, w * 0.008, ch * 0.4);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(cx + offset, cy - ch * 1.0, w * 0.007, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}
