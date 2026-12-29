export type ShootMode = 'auto4' | 'pick6' | 'single';

export interface FramePreset {
  id: string;
  label: string;
  emoji: string;
  src: string;
  accentHex: string;
  accentSoftHex: string;
  accentBorderHex: string;
  category?: 'chiikawa' | 'winter' | 'custom';
  defaultMemo?: string;
  isCustom?: boolean;
}

export interface SlotBounds {
  /** X position inside cropped frame canvas */
  x: number;
  /** Y position inside cropped frame canvas */
  y: number;
  width: number;
  height: number;
  /** Which horizontal side the character occupies so kids know where to pose */
  charSide: 'left' | 'right';
  /** Transparent PNG data URL for this single slot, used as webcam guide overlay */
  guideDataUrl: string;
}

export interface ProcessedFrame {
  id: string;
  /** Width of the auto-cropped frame canvas (source pixels) */
  width: number;
  /** Height of the auto-cropped frame canvas (source pixels) */
  height: number;
  /** Transparent cutout PNG data URL of the cropped frame body */
  overlayDataUrl: string;
  /** Preloaded HTMLImageElement for fast canvas compositing */
  overlayImage: HTMLImageElement;
  /** Exact 4 slot positions inside the cropped frame */
  slots: SlotBounds[];
  /** Aspect ratio (width / height) of a single photo slot */
  slotAspectRatio: number;
  /** Sampled meadow-green background color from the frame's bottom edge */
  footerBgHex: string;
  /** Outer frame border stroke color */
  borderHex: string;
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  createdAt: number;
}
