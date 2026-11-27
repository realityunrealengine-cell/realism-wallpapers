// Preload for the main UI window: a typed, minimal bridge to the main process.
import { contextBridge, ipcRenderer } from 'electron';
import type { AppState, Catalog, Settings, WallpaperItem } from '../shared/types';

const api = {
  getCatalog: (): Promise<Catalog> => ipcRenderer.invoke('app:getCatalog'),
  getState: (): Promise<AppState> => ipcRenderer.invoke('app:getState'),
  setSettings: (p: Partial<Settings>): Promise<AppState> => ipcRenderer.invoke('app:setSettings', p),
  toggleFavorite: (id: string): Promise<AppState> => ipcRenderer.invoke('app:toggleFavorite', id),
  apply: (id: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('app:apply', id),
  stopLive: (): Promise<AppState> => ipcRenderer.invoke('app:stopLive'),
  togglePause: (): Promise<AppState> => ipcRenderer.invoke('app:togglePause'),
  importFiles: (kind: 'image' | 'video'): Promise<{ added: WallpaperItem[] }> => ipcRenderer.invoke('app:import', kind),
  removeImport: (id: string): Promise<AppState> => ipcRenderer.invoke('app:removeImport', id),
  clearHistory: (): Promise<AppState> => ipcRenderer.invoke('app:clearHistory'),
  openDataFolder: (): Promise<string> => ipcRenderer.invoke('app:openDataFolder'),
  diagnostics: (): Promise<any> => ipcRenderer.invoke('app:diagnostics'),
  onState: (cb: (s: AppState) => void) => { const h = (_e: unknown, s: AppState) => cb(s); ipcRenderer.on('state', h); return () => { ipcRenderer.removeListener('state', h); }; },
  onCatalog: (cb: (c: Catalog) => void) => { const h = (_e: unknown, c: Catalog) => cb(c); ipcRenderer.on('catalog', h); return () => { ipcRenderer.removeListener('catalog', h); }; },
  onMaximized: (cb: (m: boolean) => void) => { const h = (_e: unknown, m: boolean) => cb(m); ipcRenderer.on('win:maximized', h); return () => { ipcRenderer.removeListener('win:maximized', h); }; },
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
  },
};

contextBridge.exposeInMainWorld('realism', api);
export type RealismApi = typeof api;
