import type { ProcessedFrame } from '../types/photobooth';

const loadedPhotoCache = new Map<string, HTMLImageElement>();

function loadPhotoImage(dataUrl: string): Promise<HTMLImageElement> {
  const existing = loadedPhotoCache.get(dataUrl);
  if (existing && existing.complete) return Promise.resolve(existing);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      loadedPhotoCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error('사진을 불러오지 못했어요.'));
    img.src = dataUrl;
  });
}

/**
 * Draws an image into a target rect using object-fit: cover behavior (zero distortion).
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0) return;

  const targetRatio = dw / dh;
  const sourceRatio = iw / ih;

  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (sourceRatio > targetRatio) {
    // Source is wider -> crop left/right
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    // Source is taller -> crop top/bottom
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export interface ComposeStripOptions {
  frame: ProcessedFrame;
  /** Up to 4 selected photo data URLs (null/undefined means empty slot) */
  photos: Array<string | null | undefined>;
  /** Custom memo/title line rendered in the bottom bar of the frame */
  memoText?: string;
  /** Custom date/weekday string rendered in the bottom bar */
  dateText: string;
  /** When false, leaves footer background blank so live editable inputs can sit directly inside the frame bottom */
  includeFooterText?: boolean;
  /** Target output width in pixels (higher for PNG download, moderate for live preview) */
  outputWidth?: number;
}

/**
 * Renders the complete 4-cut photo strip onto a Canvas:
 *   Layer 1: 4 captured photos (object-fit: cover inside each slot)
 *   Layer 2: Transparentized character frame overlay
 *   Layer 3: Seamless pastel bottom bar with custom memo + date & weekday
 */
export async function composePhotoStrip({
  frame,
  photos,
  memoText = '',
  dateText,
  includeFooterText = true,
  outputWidth = 960,
}: ComposeStripOptions): Promise<HTMLCanvasElement> {
  const scale = outputWidth / frame.width;
  const frameH = Math.round(frame.height * scale);
  const footerH = Math.round(outputWidth * 0.255);
  const totalH = frameH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('합성 캔버스를 만들지 못했어요.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // White paper base behind empty photo slots
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outputWidth, totalH);

  // Preload all non-empty photos in parallel
  const loadedPhotos = await Promise.all(
    frame.slots.map(async (_, idx) => {
      const src = photos[idx];
      if (!src) return null;
      try {
        return await loadPhotoImage(src);
      } catch {
        return null;
      }
    })
  );

  // [Layer 1] Draw each photo inside its slot rectangle with object-fit: cover
  frame.slots.forEach((slot, idx) => {
    const pad = Math.max(2, Math.round(3 * scale));
    const dx = Math.round(slot.x * scale) - pad;
    const dy = Math.round(slot.y * scale) - pad;
    const dw = Math.round(slot.width * scale) + pad * 2;
    const dh = Math.round(slot.height * scale) + pad * 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();

    const photoImg = loadedPhotos[idx];
    if (photoImg) {
      drawImageCover(ctx, photoImg, dx, dy, dw, dh);
    } else {
      // Cute pastel empty slot guide
      ctx.fillStyle = '#f5f8ef';
      ctx.fillRect(dx, dy, dw, dh);

      const badgeX =
        slot.charSide === 'right'
          ? dx + dw * 0.34
          : dx + dw * 0.66;
      const badgeY = dy + dh * 0.44;
      const radius = Math.max(14, dw * 0.085);

      ctx.beginPath();
      ctx.arc(badgeX, badgeY, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#e4efd4';
      ctx.fill();

      ctx.fillStyle = '#4e7f42';
      ctx.font = `400 ${Math.round(radius * 1.15)}px "Jua", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), badgeX, badgeY + 1);
    }

    ctx.restore();
  });

  // [Layer 2] Composite the transparentized character frame right over the photos
  ctx.drawImage(frame.overlayImage, 0, 0, outputWidth, frameH);

  // [Layer 3] Attach matching pastel bottom bar seamlessly
  const footerY = frameH;
  ctx.fillStyle = frame.footerBgHex;
  ctx.fillRect(0, footerY, outputWidth, footerH);

  // Subtle decorative tiny dots on the far corners of the footer
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  const dotR = outputWidth * 0.011;
  ctx.beginPath();
  ctx.arc(outputWidth * 0.065, footerY + footerH * 0.28, dotR, 0, Math.PI * 2);
  ctx.arc(outputWidth * 0.09, footerY + footerH * 0.68, dotR * 0.72, 0, Math.PI * 2);
  ctx.arc(outputWidth * 0.935, footerY + footerH * 0.68, dotR, 0, Math.PI * 2);
  ctx.arc(outputWidth * 0.91, footerY + footerH * 0.28, dotR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Continue outer frame border cleanly down around the footer bar
  const borderLineW = Math.max(2, Math.round(scale * 1.6));
  ctx.strokeStyle = frame.borderHex;
  ctx.lineWidth = borderLineW;
  ctx.beginPath();
  ctx.moveTo(borderLineW / 2, footerY);
  ctx.lineTo(borderLineW / 2, totalH - borderLineW / 2);
  ctx.lineTo(outputWidth - borderLineW / 2, totalH - borderLineW / 2);
  ctx.lineTo(outputWidth - borderLineW / 2, footerY);
  ctx.stroke();

  if (includeFooterText) {
    const cleanMemo = memoText.trim();
    const cleanDate = dateText.trim();
    const maxTextW = outputWidth * 0.86;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (cleanMemo && cleanDate) {
      let memoSize = Math.round(outputWidth * 0.066);
      ctx.font = `400 ${memoSize}px "Jua", "Gowun Dodum", sans-serif`;
      while (ctx.measureText(cleanMemo).width > maxTextW && memoSize > 14) {
        memoSize -= 2;
        ctx.font = `400 ${memoSize}px "Jua", "Gowun Dodum", sans-serif`;
      }
      ctx.fillStyle = '#2d3528';
      ctx.fillText(cleanMemo, outputWidth / 2, footerY + footerH * 0.36);

      let dateSize = Math.round(outputWidth * 0.052);
      ctx.font = `400 ${dateSize}px "Gowun Dodum", "Jua", sans-serif`;
      while (ctx.measureText(cleanDate).width > maxTextW && dateSize > 12) {
        dateSize -= 2;
        ctx.font = `400 ${dateSize}px "Gowun Dodum", "Jua", sans-serif`;
      }
      ctx.fillStyle = '#4a5343';
      ctx.fillText(cleanDate, outputWidth / 2, footerY + footerH * 0.72);
    } else {
      const onlyText = cleanMemo || cleanDate;
      if (onlyText) {
        let fontSize = Math.round(outputWidth * 0.068);
        ctx.font = `400 ${fontSize}px "Jua", "Gowun Dodum", sans-serif`;
        while (ctx.measureText(onlyText).width > maxTextW && fontSize > 14) {
          fontSize -= 2;
          ctx.font = `400 ${fontSize}px "Jua", "Gowun Dodum", sans-serif`;
        }
        ctx.fillStyle = '#333b2d';
        ctx.fillText(onlyText, outputWidth / 2, footerY + footerH * 0.52);
      }
    }
  }

  return canvas;
}
