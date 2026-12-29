import type { ProcessedFrame, SlotBounds } from '../types/photobooth';
import { generateWinterFrame } from './winterFrames';

interface LineGroup {
  start: number;
  end: number;
  minX: number;
  maxX: number;
}

interface RawSlotRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const processedFrameCache = new Map<string, ProcessedFrame>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('프레임 이미지를 불러오지 못했어요.'));
    img.src = src;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function findMode(values: number[]): number {
  const counts = new Map<number, number>();
  let bestVal = values[0] ?? 0;
  let bestCount = 0;
  for (const v of values) {
    const next = (counts.get(v) ?? 0) + 1;
    counts.set(v, next);
    if (next > bestCount) {
      bestCount = next;
      bestVal = v;
    }
  }
  return bestVal;
}

/**
 * Finds the horizontal dark border lines across the frame strip.
 * Standard 4-cut strip yields 10 groups:
 *   [0] outer top, [1..8] 4 pairs of slot top/bottom borders, [9] outer bottom.
 */
function detectHorizontalLineGroups(
  data: Uint8ClampedArray,
  w: number,
  h: number
): LineGroup[] {
  const minRun = Math.max(40, Math.floor(w * 0.16));
  const scanStartX = Math.floor(w * 0.1);
  const scanEndX = Math.floor(w * 0.9);
  const groups: LineGroup[] = [];

  for (let y = 2; y < h - 2; y++) {
    let dark = 0;
    let minX = w;
    let maxX = -1;
    for (let x = scanStartX; x < scanEndX; x++) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a < 120) continue;
      const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      if (lum < 192) {
        dark++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (dark >= minRun) {
      const prev = groups[groups.length - 1];
      if (!prev || y > prev.end + 2) {
        groups.push({ start: y, end: y, minX, maxX });
      } else {
        prev.end = y;
        prev.minX = Math.min(prev.minX, minX);
        prev.maxX = Math.max(prev.maxX, maxX);
      }
    }
  }

  return groups;
}

/**
 * Fallback outer non-white bounding box detector for custom uploaded frames
 * that may not have thin outer hairline borders matching the standard 10-line layout.
 */
function detectOuterContentBounds(
  data: Uint8ClampedArray,
  w: number,
  h: number
): { x1: number; y1: number; x2: number; y2: number } {
  const rowCounts = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let cnt = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 20 && (data[i] < 242 || data[i + 1] < 242 || data[i + 2] < 242)) {
        cnt++;
      }
    }
    rowCounts[y] = cnt;
  }

  // Pick the largest contiguous tall vertical segment (skips small bottom name label)
  let bestStart = 0;
  let bestEnd = h - 1;
  let bestLen = 0;
  let curStart = -1;
  const rowThresh = Math.max(12, Math.floor(w * 0.04));
  for (let y = 0; y < h; y++) {
    if (rowCounts[y] >= rowThresh) {
      if (curStart === -1) curStart = y;
    } else if (curStart !== -1) {
      const len = y - curStart;
      if (len > bestLen) {
        bestLen = len;
        bestStart = curStart;
        bestEnd = y - 1;
      }
      curStart = -1;
    }
  }
  if (curStart !== -1 && h - curStart > bestLen) {
    bestStart = curStart;
    bestEnd = h - 1;
  }

  // Determine x bounds inside bestStart..bestEnd
  let minX = w;
  let maxX = 0;
  const colThresh = Math.max(15, Math.floor((bestEnd - bestStart) * 0.08));
  for (let x = 0; x < w; x++) {
    let cnt = 0;
    for (let y = bestStart; y <= bestEnd; y++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 20 && (data[i] < 242 || data[i + 1] < 242 || data[i + 2] < 242)) {
        cnt++;
      }
    }
    if (cnt >= colThresh) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }

  if (minX >= maxX) {
    return { x1: 0, y1: 0, x2: w - 1, y2: h - 1 };
  }
  return { x1: minX, y1: bestStart, x2: maxX, y2: bestEnd };
}

/**
 * Samples a pleasant pastel lime-green color from the bottom strip border region
 * so the date footer bar matches the selected frame seamlessly.
 */
function sampleFooterColor(
  data: Uint8ClampedArray,
  w: number,
  h: number
): string {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  const yStart = Math.max(0, h - Math.floor(h * 0.04));
  for (let y = yStart; y < h - 2; y++) {
    for (let x = 4; x < w - 4; x++) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Look for light pastel yellow-green frame margin pixels
      if (r > 195 && g > 210 && b < 215 && g >= r - 10) {
        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }
  }

  if (count >= 12) {
    return rgbToHex(rSum / count, gSum / count, bSum / count);
  }
  return '#f1fab6';
}

/**
 * Flood-fills light-gray neutral background pixels strictly inside a single photo slot,
 * preserving pure white character faces (RGB ~253-255) and black outlines.
 * Also applies a gentle 1px anti-alias feather pass on adjacent neutral edges.
 */
function punchSlotBackgroundWithFloodFill(
  data: Uint8ClampedArray,
  canvasW: number,
  slot: RawSlotRect
): { charSide: 'left' | 'right' } {
  const { x1, y1, x2, y2 } = slot;
  const sw = x2 - x1 + 1;
  const sh = y2 - y1 + 1;
  if (sw <= 10 || sh <= 10) return { charSide: 'right' };

  const visited = new Uint8Array(sw * sh);
  const queueX = new Int32Array(sw * sh);
  const queueY = new Int32Array(sw * sh);
  let head = 0;
  let tail = 0;

  const isAlreadyTransparent = (x: number, y: number): boolean => {
    const idx = (y * canvasW + x) * 4;
    return data[idx + 3] < 40;
  };

  // Strict seed check: uniform light-gray (NOT pure white character face 252-255)
  const isStrictGraySeed = (x: number, y: number): boolean => {
    const idx = (y * canvasW + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 200) return false;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const lum = (r + g + b) / 3;
    return maxC - minC <= 11 && lum >= 216 && lum <= 249;
  };

  // Flood expansion check: allows slightly wider neutral anti-aliased gray near borders/vines
  const isFloodGrayPixel = (x: number, y: number): boolean => {
    const idx = (y * canvasW + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 40) return false;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const lum = (r + g + b) / 3;
    // Protect crisp dark outlines & pure white character interiors
    if (lum < 210 || lum > 250.5) return false;
    return maxC - minC <= 16;
  };

  // Check if slot already has transparency (e.g. user uploaded an already-cutout PNG)
  let transparentSamples = 0;
  let totalSamples = 0;
  for (let y = y1 + 4; y <= y2 - 4; y += 6) {
    for (let x = x1 + 4; x <= x2 - 4; x += 6) {
      totalSamples++;
      if (isAlreadyTransparent(x, y)) transparentSamples++;
    }
  }
  const skipFloodFill = totalSamples > 0 && transparentSamples / totalSamples > 0.25;

  if (!skipFloodFill) {
    // Seed every verified 5x5 uniform light-gray patch inside the slot.
    // This reaches isolated pockets separated by hanging vines or leaves
    // without ever seeding inside a character's pure-white (253-255) face.
    for (let y = y1 + 3; y <= y2 - 3; y += 3) {
      for (let x = x1 + 3; x <= x2 - 3; x += 3) {
        const localIdx = (y - y1) * sw + (x - x1);
        if (visited[localIdx]) continue;
        let allGray = true;
        for (let dy = -2; dy <= 2 && allGray; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (!isStrictGraySeed(x + dx, y + dy)) {
              allGray = false;
              break;
            }
          }
        }
        if (allGray) {
          visited[localIdx] = 1;
          queueX[tail] = x;
          queueY[tail] = y;
          tail++;
        }
      }
    }

    // 4-connected BFS flood-fill strictly bounded inside [x1..x2, y1..y2]
    while (head < tail) {
      const cx = queueX[head];
      const cy = queueY[head];
      head++;

      const neighbors = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (let k = 0; k < 4; k++) {
        const nx = neighbors[k][0];
        const ny = neighbors[k][1];
        if (nx < x1 || nx > x2 || ny < y1 || ny > y2) continue;
        const ni = (ny - y1) * sw + (nx - x1);
        if (visited[ni]) continue;
        if (isFloodGrayPixel(nx, ny)) {
          visited[ni] = 1;
          queueX[tail] = nx;
          queueY[tail] = ny;
          tail++;
        }
      }
    }

    // Clear all visited background pixels to fully transparent
    for (let ly = 0; ly < sh; ly++) {
      for (let lx = 0; lx < sw; lx++) {
        if (visited[ly * sw + lx]) {
          const idx = ((y1 + ly) * canvasW + (x1 + lx)) * 4;
          data[idx + 3] = 0;
        }
      }
    }

    // Gentle 1px anti-aliasing edge pass so character outlines have no gray halo
    for (let ly = 0; ly < sh; ly++) {
      for (let lx = 0; lx < sw; lx++) {
        const li = ly * sw + lx;
        if (visited[li]) continue;
        let touchesCleared = false;
        if (lx > 0 && visited[li - 1]) touchesCleared = true;
        else if (lx < sw - 1 && visited[li + 1]) touchesCleared = true;
        else if (ly > 0 && visited[li - sw]) touchesCleared = true;
        else if (ly < sh - 1 && visited[li + sw]) touchesCleared = true;

        if (!touchesCleared) continue;

        const idx = ((y1 + ly) * canvasW + (x1 + lx)) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const lum = (r + g + b) / 3;
        // Soften only neutral light-gray halo pixels, keeping dark lines & white faces solid
        if (maxC - minC <= 18 && lum >= 195 && lum <= 250) {
          const t = Math.max(0, Math.min(1, (248 - lum) / 53));
          data[idx + 3] = Math.round(data[idx + 3] * t * 0.65);
        }
      }
    }
  }

  // Compute weighted horizontal centroid of opaque pixels in lower 65% to tell kids where to pose
  let leftMass = 0;
  let rightMass = 0;
  const midX = sw / 2;
  const startY = Math.floor(sh * 0.35);
  for (let ly = startY; ly < sh - 2; ly++) {
    for (let lx = 2; lx < sw - 2; lx++) {
      const idx = ((y1 + ly) * canvasW + (x1 + lx)) * 4;
      if (data[idx + 3] > 180) {
        if (lx < midX) leftMass++;
        else rightMass++;
      }
    }
  }

  return { charSide: leftMass > rightMass ? 'left' : 'right' };
}

/**
 * Extracts a single slot's transparent overlay as a PNG data URL
 * so the webcam stage can show the active character peeking beside the live video.
 */
function extractSlotGuideDataUrl(
  sourceCanvas: HTMLCanvasElement,
  slot: RawSlotRect
): string {
  const sw = slot.x2 - slot.x1 + 1;
  const sh = slot.y2 - slot.y1 + 1;
  const pad = 2;
  const guideCanvas = document.createElement('canvas');
  guideCanvas.width = sw;
  guideCanvas.height = sh;
  const ctx = guideCanvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(
    sourceCanvas,
    Math.max(0, slot.x1 - pad),
    Math.max(0, slot.y1 - pad),
    Math.min(sourceCanvas.width - Math.max(0, slot.x1 - pad), sw + pad * 2),
    Math.min(sourceCanvas.height - Math.max(0, slot.y1 - pad), sh + pad * 2),
    0,
    0,
    sw,
    sh
  );
  return guideCanvas.toDataURL('image/png');
}

/**
 * Auto-crops outer white margin & bottom name label, detects all 4 photo slots,
 * flood-fills each slot's light-gray background to transparent, and generates per-slot guides.
 */
export async function processFrameImage(id: string, src: string): Promise<ProcessedFrame> {
  if (src.startsWith('procedural://')) {
    return generateWinterFrame(id);
  }
  const cached = processedFrameCache.get(id);
  if (cached) return cached;

  const img = await loadImage(src);
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.naturalWidth || img.width;
  srcCanvas.height = img.naturalHeight || img.height;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) {
    throw new Error('캔버스를 초기화하지 못했어요.');
  }
  srcCtx.drawImage(img, 0, 0);

  const origW = srcCanvas.width;
  const origH = srcCanvas.height;
  const origData = srcCtx.getImageData(0, 0, origW, origH).data;

  const hGroups = detectHorizontalLineGroups(origData, origW, origH);

  let cropX1 = 0;
  let cropY1 = 0;
  let cropX2 = origW - 1;
  let cropY2 = origH - 1;
  const rawSlots: RawSlotRect[] = [];

  if (hGroups.length >= 10) {
    // Exact 4-cut strip with outer top/bottom lines and 8 inner slot horizontal borders
    const topOuter = hGroups[0];
    const botOuter = hGroups[hGroups.length - 1];
    cropX1 = Math.max(0, topOuter.minX - 1);
    cropX2 = Math.min(origW - 1, topOuter.maxX + 1);
    cropY1 = Math.max(0, topOuter.start);
    cropY2 = Math.min(origH - 1, botOuter.end);

    const midFrameX = Math.floor((topOuter.minX + topOuter.maxX) / 2);

    // Pick 4 pairs of horizontal lines evenly from groups[1..8]
    const slotGroups = hGroups.slice(1, 9);
    for (let i = 0; i < 4; i++) {
      const topG = slotGroups[i * 2];
      const botG = slotGroups[i * 2 + 1];
      const y1 = topG.end + 1;
      const y2 = botG.start - 1;

      const leftHits: number[] = [];
      const rightHits: number[] = [];
      for (let y = y1 + 6; y < y2 - 6; y += 5) {
        for (let x = topOuter.minX + 5; x < midFrameX - 15; x++) {
          const idx = (y * origW + x) * 4;
          const lum = (origData[idx] + origData[idx + 1] + origData[idx + 2]) / 3;
          if (lum < 115) {
            leftHits.push(x);
            break;
          }
        }
        for (let x = topOuter.maxX - 5; x > midFrameX + 15; x--) {
          const idx = (y * origW + x) * 4;
          const lum = (origData[idx] + origData[idx + 1] + origData[idx + 2]) / 3;
          if (lum < 115) {
            rightHits.push(x);
            break;
          }
        }
      }

      const sx1 = (leftHits.length ? findMode(leftHits) : topOuter.minX + Math.round((topOuter.maxX - topOuter.minX) * 0.1)) + 1;
      const sx2 = (rightHits.length ? findMode(rightHits) : topOuter.maxX - Math.round((topOuter.maxX - topOuter.minX) * 0.1)) - 1;

      rawSlots.push({
        x1: sx1 - cropX1,
        y1: y1 - cropY1,
        x2: sx2 - cropX1,
        y2: y2 - cropY1,
      });
    }
  } else {
    // Graceful fallback for custom uploaded frames
    const outer = detectOuterContentBounds(origData, origW, origH);
    cropX1 = outer.x1;
    cropY1 = outer.y1;
    cropX2 = outer.x2;
    cropY2 = outer.y2;
    const fw = cropX2 - cropX1 + 1;
    const fh = cropY2 - cropY1 + 1;
    const slotW = Math.floor(fw * 0.8);
    const slotX1 = Math.floor((fw - slotW) / 2);
    const topPad = Math.floor(fh * 0.075);
    const botPad = Math.floor(fh * 0.025);
    const gap = Math.floor(fh * 0.014);
    const slotH = Math.floor((fh - topPad - botPad - gap * 3) / 4);
    for (let i = 0; i < 4; i++) {
      const sy1 = topPad + i * (slotH + gap);
      rawSlots.push({
        x1: slotX1,
        y1: sy1,
        x2: slotX1 + slotW - 1,
        y2: sy1 + slotH - 1,
      });
    }
  }

  const cropW = cropX2 - cropX1 + 1;
  const cropH = cropY2 - cropY1 + 1;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = cropW;
  cropCanvas.height = cropH;
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!cropCtx) {
    throw new Error('프레임 자르기에 실패했어요.');
  }
  cropCtx.drawImage(srcCanvas, cropX1, cropY1, cropW, cropH, 0, 0, cropW, cropH);

  const imgData = cropCtx.getImageData(0, 0, cropW, cropH);
  const footerBgHex = sampleFooterColor(imgData.data, cropW, cropH);

  const slotSides: Array<'left' | 'right'> = [];
  for (const rect of rawSlots) {
    const safeRect: RawSlotRect = {
      x1: Math.max(0, Math.min(cropW - 1, rect.x1)),
      y1: Math.max(0, Math.min(cropH - 1, rect.y1)),
      x2: Math.max(0, Math.min(cropW - 1, rect.x2)),
      y2: Math.max(0, Math.min(cropH - 1, rect.y2)),
    };
    const { charSide } = punchSlotBackgroundWithFloodFill(imgData.data, cropW, safeRect);
    slotSides.push(charSide);
  }

  // Write transparent pixels back to cropped canvas
  cropCtx.putImageData(imgData, 0, 0);

  // Extract individual slot guides BEFORE exporting full overlay
  const slots: SlotBounds[] = rawSlots.map((rect, index) => {
    const safeRect: RawSlotRect = {
      x1: Math.max(0, Math.min(cropW - 1, rect.x1)),
      y1: Math.max(0, Math.min(cropH - 1, rect.y1)),
      x2: Math.max(0, Math.min(cropW - 1, rect.x2)),
      y2: Math.max(0, Math.min(cropH - 1, rect.y2)),
    };
    const width = safeRect.x2 - safeRect.x1 + 1;
    const height = safeRect.y2 - safeRect.y1 + 1;
    return {
      x: safeRect.x1,
      y: safeRect.y1,
      width,
      height,
      charSide: slotSides[index] ?? 'right',
      guideDataUrl: extractSlotGuideDataUrl(cropCanvas, safeRect),
    };
  });

  const overlayDataUrl = cropCanvas.toDataURL('image/png');
  const overlayImage = await loadImage(overlayDataUrl);

  const slotAspectRatio =
    slots[0] && slots[0].height > 0 ? slots[0].width / slots[0].height : 1.29;

  const processed: ProcessedFrame = {
    id,
    width: cropW,
    height: cropH,
    overlayDataUrl,
    overlayImage,
    slots,
    slotAspectRatio,
    footerBgHex,
    borderHex: '#4f4e48',
  };

  processedFrameCache.set(id, processed);
  return processed;
}
