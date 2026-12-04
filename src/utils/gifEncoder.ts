/**
 * Lightweight, dependency-free GIF89a LZW encoder for Live Photo photobooth strips.
 * Uses a fast 6x6x6 + grayscale 256-color palette for instant client-side encoding.
 */

function buildWebPalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3);
  let idx = 0;
  // 216 RGB cube colors (6x6x6)
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx++] = r * 51;
        palette[idx++] = g * 51;
        palette[idx++] = b * 51;
      }
    }
  }
  // 40 grayscale shades
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 255);
    palette[idx++] = v;
    palette[idx++] = v;
    palette[idx++] = v;
  }
  return palette;
}

function mapRgbaToPalette(rgba: Uint8ClampedArray): Uint8Array {
  const pixelCount = rgba.length / 4;
  const indices = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];

    const ri = Math.round(r / 51);
    const gi = Math.round(g / 51);
    const bi = Math.round(b / 51);
    indices[i] = ri * 36 + gi * 6 + bi;
  }
  return indices;
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<string, number>();

  const resetDict = () => {
    dict = new Map<string, number>();
    for (let i = 0; i < clearCode; i++) {
      dict.set(String(i), i);
    }
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  const outBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const writeCode = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      outBytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  resetDict();
  writeCode(clearCode);

  if (indices.length > 0) {
    let prefix = String(indices[0]);
    for (let i = 1; i < indices.length; i++) {
      const k = String(indices[i]);
      const combined = prefix + ',' + k;
      if (dict.has(combined)) {
        prefix = combined;
      } else {
        writeCode(dict.get(prefix)!);
        if (nextCode < 4096) {
          dict.set(combined, nextCode++);
          if (nextCode > 1 << codeSize && codeSize < 12) {
            codeSize++;
          }
        } else {
          writeCode(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }
    writeCode(dict.get(prefix)!);
  }

  writeCode(eoiCode);
  if (bitCount > 0) {
    outBytes.push(bitBuffer & 0xff);
  }
  return outBytes;
}

export function encodeAnimatedGif(
  frames: ImageData[],
  delayMs = 150
): Blob {
  if (frames.length === 0) {
    throw new Error('No frames provided for GIF encoding');
  }

  const width = frames[0].width;
  const height = frames[0].height;
  const palette = buildWebPalette();
  const bytes: number[] = [];

  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  pushStr('GIF89a');
  // Logical Screen Descriptor
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7, 0x00, 0x00); // Global color table (256 colors)

  // Global Color Table
  for (let i = 0; i < palette.length; i++) {
    bytes.push(palette[i]);
  }

  // Netscape 2.0 loop extension
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00); // infinite loop

  const delayCentisec = Math.max(2, Math.round(delayMs / 10));

  for (const frame of frames) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    pushU16(delayCentisec);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00);

    // Image Data
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const indices = mapRgbaToPalette(frame.data);
    const lzwBytes = lzwEncode(indices, minCodeSize);

    for (let i = 0; i < lzwBytes.length; i += 255) {
      const chunk = lzwBytes.slice(i, i + 255);
      bytes.push(chunk.length);
      for (let j = 0; j < chunk.length; j++) {
        bytes.push(chunk[j]);
      }
    }
    bytes.push(0x00);
  }

  // Trailer
  bytes.push(0x3b);
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
