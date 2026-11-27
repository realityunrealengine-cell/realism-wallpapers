import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('gen', {
  jobs: () => ipcRenderer.invoke('gen:jobs'),
  save: (name: string, data: string) => ipcRenderer.invoke('gen:save', name, data),
  log: (msg: string) => ipcRenderer.send('gen:log', msg),
  done: () => ipcRenderer.send('gen:done'),
});
