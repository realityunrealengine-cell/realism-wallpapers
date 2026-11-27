// Build-time tool: renders every built-in wallpaper shader to image files in /library.
//   electron dist-electron/render-assets.js [--set live|static|all] [--only id,id] [--preview] [--times 4,12]
import { app, BrowserWindow, ipcMain } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { LIVE_SHADERS } from '../shared/scenes/live';
import { STATIC_SHADERS } from '../shared/scenes/static';

const argv = process.argv.slice(2);
const arg = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const preview = argv.includes('--preview');
const set = arg('--set') ?? 'all';
const only = arg('--only')?.split(',').filter(Boolean);
const times = (arg('--times') ?? '').split(',').filter(Boolean).map(Number);
const root = resolve(__dirname, '..');
const lib = join(root, 'library');
const previewDir = join(root, '.tmp', 'previews');

// Time (seconds) at which each live scene is captured for its thumbnail/poster.
const LIVE_POSTER_TIME: Record<string, number> = {
  'lv-starfield': 12, 'lv-blackhole': 20, 'lv-cyberpunk': 30, 'lv-forest': 25, 'lv-waves': 18,
  'lv-rainglass': 40, 'lv-ocean': 10, 'lv-sakura': 15, 'lv-embers': 22, 'lv-galaxy': 30,
};

function jobs() {
  const list: any[] = [];
  const pick = (ids: string[]) => ids.filter((id) => !only || only.includes(id));
  if (set === 'all' || set === 'live') {
    for (const id of pick(Object.keys(LIVE_SHADERS))) {
      const ts = times.length ? times : [LIVE_POSTER_TIME[id] ?? 10];
      for (const time of ts) {
        if (preview) list.push({ id, w: 960, h: 540, aa: 1, time, quality: 1, outputs: [{ name: join(previewDir, `${id}-t${time}.jpg`), w: 960, h: 540, q: 0.9 }] });
        else list.push({ id, w: 1920, h: 1080, aa: 2, time, quality: 1, outputs: [
          { name: join(lib, 'posters', `${id}.jpg`), w: 1920, h: 1080, q: 0.9 },
          { name: join(lib, 'thumbs', `${id}.jpg`), w: 640, h: 360, q: 0.88 },
        ] });
      }
    }
  }
  if (set === 'all' || set === 'static') {
    for (const id of pick(Object.keys(STATIC_SHADERS))) {
      if (preview) list.push({ id, w: 960, h: 540, aa: 1, time: 0, quality: 1, outputs: [{ name: join(previewDir, `${id}.jpg`), w: 960, h: 540, q: 0.9 }] });
      else list.push({ id, w: 3840, h: 2160, aa: 2, time: 0, quality: 1, outputs: [
        { name: join(lib, 'static', `${id}.jpg`), w: 3840, h: 2160, q: 0.93 },
        { name: join(lib, 'thumbs', `${id}.jpg`), w: 640, h: 360, q: 0.88 },
      ] });
    }
  }
  return list;
}

app.commandLine.appendSwitch('disable-gpu-watchdog');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(() => {
  const list = jobs();
  console.log(`rendering ${list.length} job(s)`);
  ipcMain.handle('gen:jobs', () => list);
  ipcMain.handle('gen:save', (_e, name: string, data: string) => {
    mkdirSync(dirname(name), { recursive: true });
    writeFileSync(name, Buffer.from(data.split(',')[1], 'base64'));
  });
  ipcMain.on('gen:log', (_e, m: string) => console.log(m));
  ipcMain.on('gen:done', () => app.quit());
  const win = new BrowserWindow({
    show: false, width: 800, height: 600,
    webPreferences: { preload: join(__dirname, 'generator-preload.js'), backgroundThrottling: false },
  });
  win.loadFile(join(root, 'dist', 'generator.html'));
  win.webContents.on('console-message', (e: any) => console.log('[page]', e.message ?? ''));
});
