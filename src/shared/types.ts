export type Category = 'nature' | 'space' | 'anime' | 'games' | 'cars' | 'abstract' | 'minimal' | 'custom';

/** image = static picture, scene = built-in real-time shader, video = MP4/WebM file */
export type WallpaperKind = 'image' | 'scene' | 'video';

export interface WallpaperItem {
  id: string;
  title: string;
  category: Category;
  kind: WallpaperKind;
  tags: string[];
  builtin: boolean;
  description?: string;
  width?: number;
  height?: number;
  /** Paths relative to the library root (built-ins) or the imports dir (user items). */
  file?: string;
  thumb?: string;
  poster?: string;
  /** Resolved URLs (filled by the main process for the renderer). */
  fileUrl?: string;
  thumbUrl?: string;
  posterUrl?: string;
  addedAt?: number;
}

export type Quality = 'low' | 'medium' | 'high';
export type FitMode = 'fill' | 'fit' | 'stretch' | 'center' | 'span';
export type MonitorMode = 'all' | 'primary';

export interface Settings {
  liveEnabled: boolean;
  fps: 30 | 60;
  quality: Quality;
  pauseOnFullscreen: boolean;
  pauseOnMaximized: boolean;
  pauseOnLock: boolean;
  pauseOnBattery: boolean;
  monitorMode: MonitorMode;
  fitMode: FitMode;
  autostart: boolean;
  minimizeToTray: boolean;
  hardwareAcceleration: boolean;
  videoVolume: number; // 0..1, imported videos only
}

export const DEFAULT_SETTINGS: Settings = {
  liveEnabled: true,
  fps: 60,
  quality: 'medium',
  pauseOnFullscreen: true,
  pauseOnMaximized: false,
  pauseOnLock: true,
  pauseOnBattery: false,
  monitorMode: 'all',
  fitMode: 'fill',
  autostart: false,
  minimizeToTray: true,
  hardwareAcceleration: true,
  videoVolume: 0,
};

export interface HistoryEntry { id: string; at: number }

export interface PlaybackStatus {
  active: boolean;           // a live wallpaper is installed and windows exist
  paused: boolean;
  reason: string | null;     // why it is paused
  layout: string;            // desktop layer mode reported by the native host
  hostReady: boolean;
  screens: number;
}

export interface AppState {
  settings: Settings;
  favorites: string[];
  currentStatic: string | null;
  currentLive: string | null;
  history: HistoryEntry[];
  status: PlaybackStatus;
  version: string;
}

export interface Catalog {
  static: WallpaperItem[];
  live: WallpaperItem[];
}

export interface PlayerConfig {
  kind: 'scene' | 'video';
  sceneId?: string;
  videoUrl?: string;
  fps: number;
  renderScale: number;
  volume: number;
  paused: boolean;
}

export const QUALITY_SCALE: Record<Quality, number> = { low: 0.5, medium: 0.75, high: 1 };
