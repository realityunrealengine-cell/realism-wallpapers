// Persistent app state (settings, favourites, history, imported items) in userData/state.json.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULT_SETTINGS, HistoryEntry, Settings, WallpaperItem } from '../shared/types';
import { userDir } from './paths';
import { log } from './log';

export interface PersistedState {
  settings: Settings;
  favorites: string[];
  currentStatic: string | null;
  currentLive: string | null;
  history: HistoryEntry[];
  imports: WallpaperItem[];
  originalWallpaper: string | null;
}

const DEFAULT_STATE: PersistedState = {
  settings: { ...DEFAULT_SETTINGS },
  favorites: [],
  currentStatic: null,
  currentLive: null,
  history: [],
  imports: [],
  originalWallpaper: null,
};

class Store {
  private file = '';
  state: PersistedState = structuredClone(DEFAULT_STATE);
  private timer: NodeJS.Timeout | null = null;

  load() {
    this.file = join(userDir(), 'state.json');
    try {
      if (existsSync(this.file)) {
        const raw = JSON.parse(readFileSync(this.file, 'utf8'));
        this.state = {
          ...structuredClone(DEFAULT_STATE),
          ...raw,
          settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
        };
      }
    } catch (e) {
      log('state load failed, using defaults: ' + (e as Error).message);
      this.state = structuredClone(DEFAULT_STATE);
    }
  }

  save() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 250);
  }

  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      writeFileSync(tmp, JSON.stringify(this.state, null, 2));
      renameSync(tmp, this.file);
    } catch (e) {
      log('state save failed: ' + (e as Error).message);
    }
  }

  pushHistory(id: string) {
    const h = this.state.history.filter((e) => e.id !== id);
    h.unshift({ id, at: Date.now() });
    this.state.history = h.slice(0, 30);
  }
}

export const store = new Store();
