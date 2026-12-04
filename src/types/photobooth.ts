export type LayoutId = '1x4' | '2x2' | '2x3' | '2x4' | '1x1' | '1x3';

export interface PhotoboothLayout {
  id: LayoutId;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  slotCount: number;
  /** Physical print aspect ratio width / height */
  canvasWidth: number;
  canvasHeight: number;
  /** Padding around outer edges in canvas coordinates */
  paddingX: number;
  paddingTop: number;
  paddingBottom: number;
  /** Gap between photo slots */
  gapX: number;
  gapY: number;
  /** Corner radius for each photo slot */
  slotRadius: number;
}

export type FrameCategory =
  | 'minimalist'
  | 'pastel'
  | 'y2k'
  | 'retro'
  | 'kawaii'
  | 'festive'
  | 'custom';

export type FramePattern =
  | 'none'
  | 'film-sprockets'
  | 'checkerboard'
  | 'gingham'
  | 'dots'
  | 'stars'
  | 'hearts'
  | 'grid'
  | 'confetti'
  | 'cyber-lines';

export type FrameArtworkId =
  | 'none'
  | 'kodak-gold'
  | 'fuji-superia'
  | 'retro-ccd'
  | 'ilford-bw'
  | 'seoul-strawberry'
  | 'bunny-bear'
  | 'blue-sky-cloud'
  | 'lavender-milk'
  | 'mint-choco'
  | 'y2k-cyber-chrome'
  | 'acid-lime-grunge'
  | 'vaporwave-sunset'
  | 'vogue-magazine'
  | 'love-letter'
  | 'merry-christmas'
  | 'happy-birthday';

export interface FrameTheme {
  id: string;
  name: string;
  category: FrameCategory;
  backgroundColor: string;
  gradient?: [string, string];
  textColor: string;
  accentColor: string;
  slotBorderColor?: string;
  slotBorderWidth?: number;
  pattern: FramePattern;
  patternColor?: string;
  artworkId: FrameArtworkId;
  badgeText?: string;
  fontStyle?: 'sans' | 'mono' | 'serif';
}

export type FilterId =
  | 'original'
  | 'korean-glow'
  | 'kodak-gold'
  | 'vintage-sepia'
  | 'bw-contrast'
  | 'cyberpunk'
  | 'soft-pastel'
  | 'retro-ccd'
  | 'fuji-pro'
  | 'warm-sunset'
  | 'moody-noir'
  | 'dreamy-rose';

export interface FilterPreset {
  id: FilterId;
  name: string;
  badge: string;
  previewColor: string;
}

export interface FilterAdjustments {
  filterId: FilterId;
  intensity: number; // 0 to 100
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  smoothness: number; // 0 to 100
}

export interface StickerItem {
  id: string;
  emoji: string;
  label: string;
  category: 'cute' | 'y2k' | 'film' | 'party' | 'text';
}

export interface PlacedSticker {
  uid: string;
  stickerId: string;
  emoji: string;
  /** Normalized coordinates (0..1) relative to photobooth canvas */
  x: number;
  y: number;
  /** Normalized size relative to canvas width */
  scale: number;
  rotation: number; // degrees
}

export interface DoodleStroke {
  id: string;
  color: string;
  size: number; // normalized relative to canvas width (e.g. 0.008)
  neon: boolean;
  points: Array<{ x: number; y: number }>; // normalized 0..1
}

export interface CapturedSlot {
  /** Data URL or HTMLCanvasElement snapshot of the un-filtered, correctly oriented/cropped image */
  rawDataUrl: string;
  /** Optional motion frames (data URLs) captured ~1.5s before shutter for Live GIF */
  motionFrames?: string[];
}

export interface CustomFrameConfig {
  backgroundColor: string;
  useGradient: boolean;
  gradientStart: string;
  gradientEnd: string;
  textColor: string;
  overlayDataUrl: string | null;
}

export interface TextOverlayConfig {
  studioName: string;
  caption: string;
  showTimestamp: boolean;
  timestampFormat: 'film' | 'iso';
}

export interface GeneratedFrameSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GeneratedFrameEntry {
  id: string;
  name: string;
  layout: '1x4' | '2x2' | '2x3' | '1x3' | '2x4' | '1x1' | 'other';
  category: 'templates' | 'generated' | 'film' | 'cute' | 'y2k' | 'minimal' | 'festive';
  source: 'original' | 'generated';
  imageUrl: string;
  width: number;
  height: number;
  slots: GeneratedFrameSlot[];
}
