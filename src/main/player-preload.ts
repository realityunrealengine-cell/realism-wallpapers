// Preload for live-wallpaper player windows: a minimal, one-way control channel.
import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('player', {
  onPaused: (cb: (p: boolean) => void) => ipcRenderer.on('player:paused', (_e, p) => cb(p)),
  onConfig: (cb: (c: unknown) => void) => ipcRenderer.on('player:config', (_e, c) => cb(c)),
  stats: (fps: number) => ipcRenderer.send('player:stats', fps),
  error: (msg: string) => ipcRenderer.send('player:error', msg),
});
