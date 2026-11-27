// Realism Wallpapers — Electron main process.
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, shell, Tray, screen } from 'electron';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { BUILTIN_LIVE, BUILTIN_STATIC } from '../shared/catalog';
import { AppState, Catalog, Settings, WallpaperItem } from '../shared/types';
import { DesktopHost } from './desktopHost';
import { LiveManager } from './liveManager';
import { log } from './log';
import { hostExe, iconFile, importsDir, isDev, libraryRoot, preloadFile, rendererFile, userDir } from './paths';
import { handleProtocol, libUrl, registerSchemes, userUrl } from './protocol';
import { store } from './store';

const startedHidden = process.argv.includes('--autostart') || process.argv.includes('--hidden');

// ------------------------------------------------------------------ early setup
// Optional override (portable / test runs): keep all app data in a custom folder.
// Must run before the single-instance lock, which is scoped to the userData folder.
if (process.env.REALISM_USER_DATA) app.setPath('userData', process.env.REALISM_USER_DATA);
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
app.setAppUserModelId('com.realism.wallpapers');
registerSchemes();
store.load();
if (!store.state.settings.hardwareAcceleration) app.disableHardwareAcceleration();
// Player windows live behind the desktop icons; Chromium must not treat them as occluded.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let trayHintShown = false;
const host = new DesktopHost(hostExe());
// Created after 'ready' (it uses the screen and powerMonitor modules).
let live!: LiveManager;

process.on('uncaughtException', (e) => log('uncaught: ' + (e?.stack ?? e)));
process.on('unhandledRejection', (e) => log('unhandled rejection: ' + ((e as Error)?.stack ?? e)));

// ------------------------------------------------------------------ catalogue
function withUrls(it: WallpaperItem): WallpaperItem {
  const url = it.builtin ? libUrl : userUrl;
  return {
    ...it,
    fileUrl: it.file ? url(it.file) : undefined,
    thumbUrl: it.thumb ? url(it.thumb) : undefined,
    posterUrl: it.poster ? url(it.poster) : it.thumb ? url(it.thumb) : undefined,
  };
}
function catalog(): Catalog {
  const imports = store.state.imports;
  return {
    static: [...BUILTIN_STATIC, ...imports.filter((i) => i.kind === 'image')].map(withUrls),
    live: [...BUILTIN_LIVE, ...imports.filter((i) => i.kind === 'video')].map(withUrls),
  };
}
function findItem(id: string): WallpaperItem | undefined {
  const c = catalog();
  return c.static.find((i) => i.id === id) ?? c.live.find((i) => i.id === id);
}

function appState(): AppState {
  const s = store.state;
  return {
    settings: s.settings,
    favorites: s.favorites,
    currentStatic: s.currentStatic,
    currentLive: live.current?.id ?? (s.settings.liveEnabled ? null : s.currentLive),
    history: s.history,
    version: app.getVersion(),
    status: {
      active: live.active,
      paused: live.paused,
      reason: live.pauseReason,
      layout: host.layout,
      hostReady: host.ready,
      screens: live.screens,
    },
  };
}
function broadcast() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('state', appState());
  updateTray();
}

// ------------------------------------------------------------------ wallpapers
async function applyStatic(item: WallpaperItem): Promise<{ ok: boolean; error?: string }> {
  const src = join(item.builtin ? libraryRoot() : importsDir(), item.file!);
  if (!existsSync(src)) return { ok: false, error: 'Файл обоев не найден' };
  // Keep a private copy so the wallpaper survives even if the source is removed.
  const dir = join(userDir(), 'wallpaper');
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) { try { unlinkSync(join(dir, f)); } catch { /* in use */ } }
  const dst = join(dir, `current-${Date.now()}${extname(src).toLowerCase()}`);
  copyFileSync(src, dst);
  if (live.current) await live.stop();
  const res = await host.setWallpaper(dst, store.state.settings.fitMode);
  if (!res.ok) return { ok: false, error: 'Windows отклонила установку обоев' };
  store.state.currentStatic = item.id;
  store.state.currentLive = null;
  store.pushHistory(item.id);
  store.save();
  broadcast();
  return { ok: true };
}

async function applyLive(item: WallpaperItem): Promise<{ ok: boolean; error?: string }> {
  if (!host.ready) return { ok: false, error: 'Компонент рабочего стола не запущен' };
  store.state.currentLive = item.id;
  if (!store.state.settings.liveEnabled) { store.state.settings.liveEnabled = true; }
  store.pushHistory(item.id);
  store.save();
  await live.start(withUrls(item));
  broadcast();
  return live.active ? { ok: true } : { ok: false, error: 'Не удалось разместить обои на рабочем столе' };
}

async function apply(id: string) {
  const item = findItem(id);
  if (!item) return { ok: false, error: 'Обои не найдены' };
  try {
    return item.kind === 'image' ? await applyStatic(item) : await applyLive(item);
  } catch (e) {
    log('apply failed: ' + (e as Error).stack);
    return { ok: false, error: (e as Error).message };
  }
}

async function restoreLive() {
  const id = store.state.currentLive;
  if (!id || !store.state.settings.liveEnabled) return;
  const item = findItem(id);
  if (item && item.kind !== 'image') {
    log('restoring live wallpaper ' + id);
    await live.start(withUrls(item));
  }
}

// ------------------------------------------------------------------ imports
async function importFiles(kind: 'image' | 'video') {
  const win = mainWindow ?? undefined;
  const filters = kind === 'image'
    ? [{ name: 'Изображения', extensions: ['jpg', 'jpeg', 'png', 'bmp'] }]
    : [{ name: 'Видео', extensions: ['mp4', 'webm', 'm4v'] }];
  const r = await dialog.showOpenDialog(win!, { title: kind === 'image' ? 'Импорт изображений' : 'Импорт видео', properties: ['openFile', 'multiSelections'], filters });
  if (r.canceled || !r.filePaths.length) return { added: [] as WallpaperItem[] };
  const dir = importsDir();
  mkdirSync(join(dir, 'thumbs'), { recursive: true });
  const added: WallpaperItem[] = [];
  for (const src of r.filePaths) {
    try {
      const id = 'imp-' + randomUUID().slice(0, 8);
      const ext = extname(src).toLowerCase();
      const file = id + ext;
      copyFileSync(src, join(dir, file));
      const title = src.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '').slice(0, 60);
      const item: WallpaperItem = { id, title, kind, category: 'custom', tags: ['импорт'], builtin: false, file, addedAt: Date.now() };
      let thumb: Electron.NativeImage | null = null;
      if (kind === 'image') {
        const img = nativeImage.createFromPath(join(dir, file));
        if (!img.isEmpty()) {
          const s = img.getSize();
          item.width = s.width; item.height = s.height;
          thumb = img.resize({ width: 640, quality: 'good' });
        }
      } else {
        try { thumb = await nativeImage.createThumbnailFromPath(join(dir, file), { width: 640, height: 360 }); } catch { thumb = null; }
      }
      if (thumb && !thumb.isEmpty()) {
        writeFileSync(join(dir, 'thumbs', id + '.jpg'), thumb.toJPEG(85));
        item.thumb = `thumbs/${id}.jpg`;
      }
      store.state.imports.push(item);
      added.push(withUrls(item));
    } catch (e) {
      log('import failed for ' + src + ': ' + (e as Error).message);
    }
  }
  store.save();
  mainWindow?.webContents.send('catalog', catalog());
  return { added };
}

async function removeImport(id: string) {
  const item = store.state.imports.find((i) => i.id === id);
  if (!item) return;
  if (live.current?.id === id) { await live.stop(); store.state.currentLive = null; }
  store.state.imports = store.state.imports.filter((i) => i.id !== id);
  store.state.favorites = store.state.favorites.filter((f) => f !== id);
  store.state.history = store.state.history.filter((h) => h.id !== id);
  for (const rel of [item.file, item.thumb]) if (rel) rmSync(join(importsDir(), rel), { force: true });
  store.save();
  mainWindow?.webContents.send('catalog', catalog());
  broadcast();
}

// ------------------------------------------------------------------ settings
async function setSettings(patch: Partial<Settings>) {
  const prev = store.state.settings;
  const next = { ...prev, ...patch };
  store.state.settings = next;
  store.save();
  if (patch.autostart !== undefined) applyAutostart(next.autostart);
  if (patch.liveEnabled !== undefined && patch.liveEnabled !== prev.liveEnabled) {
    if (!next.liveEnabled) { const keep = store.state.currentLive; await live.stop(); store.state.currentLive = keep; store.save(); }
    else await restoreLive();
  }
  if (patch.monitorMode !== undefined && patch.monitorMode !== prev.monitorMode) live.scheduleRebuild('monitor-mode', 50);
  if (patch.fps !== undefined || patch.quality !== undefined || patch.videoVolume !== undefined) live.pushConfig();
  if (patch.pauseOnFullscreen !== undefined || patch.pauseOnMaximized !== undefined || patch.pauseOnLock !== undefined || patch.pauseOnBattery !== undefined) live.pushPause();
  broadcast();
  return appState();
}

function applyAutostart(on: boolean) {
  if (isDev) { log('autostart is only registered for the installed app'); return; }
  app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: ['--autostart'] });
}

// ------------------------------------------------------------------ windows & tray
function createMainWindow(visible = true) {
  if (mainWindow && !mainWindow.isDestroyed()) { showMain(); return; }
  mainWindow = new BrowserWindow({
    width: 1320, height: 840, minWidth: 1000, minHeight: 640, paintWhenInitiallyHidden: true,
    frame: false, backgroundColor: '#0a0a0f', show: false, title: 'Realism Wallpapers',
    icon: iconFile(),
    webPreferences: { preload: preloadFile(), contextIsolation: true, sandbox: true, spellcheck: false },
  });
  mainWindow.setMenu(null);
  if (process.env.VITE_DEV_SERVER_URL) mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  else mainWindow.loadFile(rendererFile('index.html'));
  mainWindow.once('ready-to-show', () => { if (visible) mainWindow?.show(); });
  mainWindow.on('maximize', () => mainWindow?.webContents.send('win:maximized', true));
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('win:maximized', false));
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:') && !url.startsWith('http://localhost')) e.preventDefault(); });
  mainWindow.on('close', (e) => {
    if (quitting) return;
    if (!store.state.settings.minimizeToTray) { quitting = true; app.quit(); return; }
    // The window is destroyed (not hidden) to release its memory; the app keeps running in the tray.
    if (!trayHintShown && tray) {
      trayHintShown = true;
      tray.displayBalloon({ title: 'Realism Wallpapers', content: 'Приложение продолжает работать в системном трее. Живые обои остаются на рабочем столе.', iconType: 'info' });
    }
    void e;
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showMain() {
  if (!mainWindow || mainWindow.isDestroyed()) { createMainWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function updateTray() {
  if (!tray) return;
  const cur = live.current;
  const s = store.state.settings;
  tray.setToolTip(cur ? `Realism Wallpapers — ${cur.title}${live.paused ? ' (пауза)' : ''}` : 'Realism Wallpapers');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть Realism Wallpapers', click: showMain },
    { type: 'separator' },
    { label: cur ? `Живые обои: ${cur.title}` : 'Живые обои не установлены', enabled: false },
    { label: live.userPaused ? 'Продолжить воспроизведение' : 'Приостановить воспроизведение', enabled: !!cur, click: () => { live.toggleUserPause(); broadcast(); } },
    { label: 'Живые обои включены', type: 'checkbox', checked: s.liveEnabled, click: (mi) => { void setSettings({ liveEnabled: mi.checked }); } },
    { type: 'separator' },
    { label: 'Запускать вместе с Windows', type: 'checkbox', checked: s.autostart, click: (mi) => { void setSettings({ autostart: mi.checked }); } },
    { type: 'separator' },
    { label: 'Выход', click: () => { quitting = true; app.quit(); } },
  ]));
}

function createTray() {
  const icon = nativeImage.createFromPath(iconFile());
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
  tray.on('click', showMain);
  tray.on('double-click', showMain);
  updateTray();
}

// ------------------------------------------------------------------ IPC
function registerIpc() {
  ipcMain.handle('app:getCatalog', () => catalog());
  ipcMain.handle('app:getState', () => appState());
  ipcMain.handle('app:setSettings', (_e, patch: Partial<Settings>) => setSettings(patch));
  ipcMain.handle('app:toggleFavorite', (_e, id: string) => {
    const f = store.state.favorites;
    store.state.favorites = f.includes(id) ? f.filter((x) => x !== id) : [id, ...f];
    store.save();
    broadcast();
    return appState();
  });
  ipcMain.handle('app:apply', (_e, id: string) => apply(id));
  ipcMain.handle('app:stopLive', async () => { await live.stop(); store.state.currentLive = null; store.save(); broadcast(); return appState(); });
  ipcMain.handle('app:togglePause', () => { live.toggleUserPause(); broadcast(); return appState(); });
  ipcMain.handle('app:import', (_e, kind: 'image' | 'video') => importFiles(kind));
  ipcMain.handle('app:removeImport', async (_e, id: string) => { await removeImport(id); return appState(); });
  ipcMain.handle('app:clearHistory', () => { store.state.history = []; store.save(); broadcast(); return appState(); });
  ipcMain.handle('app:openDataFolder', () => shell.openPath(userDir()));
  ipcMain.handle('app:diagnostics', async () => ({
    layout: host.layout, hostReady: host.ready, players: live.screens, fps: live.measuredFps,
    displays: screen.getAllDisplays().map((d) => ({ id: d.id, bounds: d.bounds, scale: d.scaleFactor })),
    gpu: app.getGPUFeatureStatus(), memory: process.getProcessMemoryInfo ? (await process.getProcessMemoryInfo()).private : null,
    metrics: app.getAppMetrics().map((m) => ({ type: m.type, mem: m.memory.workingSetSize, cpu: m.cpu.percentCPUUsage })),
  }));
  ipcMain.on('win:minimize', () => mainWindow?.minimize());
  ipcMain.on('win:maximize', () => { if (!mainWindow) return; if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize(); });
  ipcMain.on('win:close', () => mainWindow?.close());
  ipcMain.on('player:stats', (e, fps: number) => live.onPlayerStats(e.sender.id, fps));
  ipcMain.on('player:error', (_e, msg: string) => log('player error: ' + msg));
}

// ------------------------------------------------------------------ lifecycle
app.on('second-instance', () => showMain());
app.on('window-all-closed', () => { /* keep running in the tray */ });

app.on('before-quit', (e) => {
  if ((app as any).__cleaned) return;
  e.preventDefault();
  quitting = true;
  (async () => {
    try {
      if (live) await live.dispose();
      await host.refresh();
    } catch (err) { log('cleanup error: ' + (err as Error).message); }
    host.stop();
    store.flush();
    tray?.destroy();
    (app as any).__cleaned = true;
    app.quit();
  })();
});

app.whenReady().then(async () => {
  log(`Realism Wallpapers ${app.getVersion()} starting (hidden=${startedHidden})`);
  live = new LiveManager(host, () => store.state.settings);
  live.on('changed', broadcast);
  handleProtocol();
  registerIpc();
  host.start();
  createTray();
  if (process.env.REALISM_UI_SNAPSHOT) {
    // Test-only: hidden window, never steals focus.
    createMainWindow(false);
    const { runUiSnapshots } = await import('./selftest');
    void runUiSnapshots(process.env.REALISM_UI_SNAPSHOT, mainWindow!);
  } else if (!startedHidden) createMainWindow();
  // Sync the login item with the stored preference (e.g. after reinstall).
  if (!isDev) {
    const li = app.getLoginItemSettings({ path: process.execPath, args: ['--autostart'] });
    if (li.openAtLogin !== store.state.settings.autostart) applyAutostart(store.state.settings.autostart);
  }
  const waitHost = new Promise<void>((res) => { if (host.ready) res(); else { host.once('ready', () => res()); setTimeout(res, 6000); } });
  await waitHost;
  await restoreLive();
  broadcast();
  if (process.env.REALISM_SELFTEST) {
    const { runSelfTest } = await import('./selftest');
    void runSelfTest(process.env.REALISM_SELFTEST, { host, live, apply, setSettings, trayAlive: () => !!tray && !tray.isDestroyed() });
  }
});

// Last-resort safety: never leave orphaned player windows if the process is killed.
process.on('exit', () => { try { host.stop(); } catch { /* ignore */ } });
