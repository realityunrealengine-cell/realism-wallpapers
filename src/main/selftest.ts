// Automated end-to-end self test. Runs only when REALISM_SELFTEST=<output.json> is set.
// It drives the real app on the real desktop: static wallpaper via Windows API, every live
// wallpaper attached behind the icons with measured FPS, pause/resume, settings persistence,
// and a memory sample series. The user's original wallpaper is restored at the end.
import { app } from 'electron';
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DesktopHost } from './desktopHost';
import type { LiveManager } from './liveManager';
import { BUILTIN_LIVE, BUILTIN_STATIC } from '../shared/catalog';
import { store } from './store';
import { libraryRoot, userDir } from './paths';

interface Check { name: string; ok: boolean; detail?: unknown }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runSelfTest(out: string, deps: {
  host: DesktopHost; live: LiveManager;
  apply: (id: string) => Promise<{ ok: boolean; error?: string }>;
  setSettings: (p: any) => Promise<unknown>;
  trayAlive: () => boolean;
}) {
  const { host, live, apply } = deps;
  const checks: Check[] = [];
  const add = (name: string, ok: boolean, detail?: unknown) => { checks.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail !== undefined ? JSON.stringify(detail) : ''}`); };
  const mode = process.env.REALISM_SELFTEST_MODE ?? 'full';

  const orig = await host.getWallpaper();
  // Windows cannot re-apply TranscodedWallpaper onto itself: keep a private copy to restore from.
  let origCopy: string | null = null;
  try {
    if (orig.ok && orig.path && existsSync(String(orig.path))) {
      origCopy = join(userDir(), 'selftest-original-wallpaper.jpg');
      copyFileSync(String(orig.path), origCopy);
    }
  } catch { origCopy = null; }
  const origSettings = { ...store.state.settings };
  try {
    // A fullscreen game may be running while testing: disable auto-pause for the duration.
    if (mode !== 'restore') await deps.setSettings({ pauseOnFullscreen: false, pauseOnMaximized: false, pauseOnBattery: false, fps: 60, quality: 'medium', liveEnabled: true, monitorMode: 'all' });
    if (mode === 'restore') {
      // Second phase: the app was started with --autostart and must have restored the live wallpaper.
      await sleep(6000);
      add('restore: live wallpaper restored after restart', live.active && live.current?.id === store.state.currentLive, { current: live.current?.id, players: live.screens });
      await sleep(5000);
      add('restore: restored wallpaper renders', live.measuredFps.every((f) => f > 5), live.measuredFps);
      return;
    }

    // 1. library
    const missing = BUILTIN_STATIC.filter((s) => !existsSync(join(libraryRoot(), s.file!)) || !existsSync(join(libraryRoot(), s.thumb!)));
    add(`library: ${BUILTIN_STATIC.length} static wallpapers present`, missing.length === 0 && BUILTIN_STATIC.length >= 30, missing.map((m) => m.id));
    const liveMissing = BUILTIN_LIVE.filter((s) => !existsSync(join(libraryRoot(), s.thumb!)));
    add(`library: ${BUILTIN_LIVE.length} live wallpapers present`, liveMissing.length === 0 && BUILTIN_LIVE.length === 10, liveMissing.map((m) => m.id));

    // 2. host
    add('native host running', host.ready, { layout: host.layout });

    // 3. static wallpaper via Windows API
    for (const id of ['st-ringed-planet', 'st-torii-lake']) {
      const r = await apply(id);
      const now = await host.getWallpaper();
      add(`static: install ${id}`, r.ok && String(now.path ?? '').includes(join(userDir(), 'wallpaper')), { result: r, path: now.path });
    }

    // 4. every live wallpaper
    for (const item of BUILTIN_LIVE) {
      const r = await apply(item.id);
      await sleep(7000);
      const fps = live.measuredFps;
      const players = live.screens;
      const target = store.state.settings.fps;
      const ok = r.ok && players > 0 && fps.length === players && fps.every((f) => f >= target * 0.6);
      add(`live: ${item.id} attached and rendering`, ok, { result: r, players, fps, target });
    }

    // 5. parenting check of the current player windows
    const diag = (live as any).players as { hwnd: bigint }[];
    for (const p of diag) {
      const ins = await host.inspect(p.hwnd);
      add('live: player window is a child of the desktop layer', /Progman|WorkerW/.test(String(ins.chain)), ins);
    }

    // 6. FPS limit 30
    await deps.setSettings({ fps: 30 });
    await sleep(11000);
    add('settings: FPS limit 30 applied', live.measuredFps.every((f) => f >= 20 && f <= 33), live.measuredFps);
    await deps.setSettings({ fps: 60 });

    // 7. pause / resume (lock-screen path and fullscreen path)
    live.setReason('locked', true);
    await sleep(6500);
    add('pause: rendering stops while locked', live.paused && live.measuredFps.every((f) => f === 0), { paused: live.paused, fps: live.measuredFps });
    live.setReason('locked', false);
    await sleep(6500);
    add('pause: rendering resumes after unlock', !live.paused && live.measuredFps.every((f) => f > 20), live.measuredFps);
    await deps.setSettings({ pauseOnFullscreen: true });
    live.setReason('fullscreen', true); live.pushPause();
    await sleep(6500);
    add('pause: fullscreen app pauses wallpaper', live.paused && live.measuredFps.every((f) => f === 0), live.measuredFps);
    live.setReason('fullscreen', false);
    await deps.setSettings({ pauseOnFullscreen: false });

    // 8. explorer restart / display change recovery path (simulated rebuild)
    live.scheduleRebuild('selftest', 10);
    await sleep(6000);
    add('recovery: players rebuilt and re-attached', live.active && live.measuredFps.every((f) => f > 20), { players: live.screens, fps: live.measuredFps });

    // 9. memory trend while playing
    const samples: number[] = [];
    for (let i = 0; i < 12; i++) {
      samples.push(Math.round(app.getAppMetrics().reduce((a, m) => a + m.memory.workingSetSize, 0) / 1024));
      await sleep(5000);
    }
    const growth = samples[samples.length - 1] - samples[2];
    add('memory: no growth while playing (60 s)', growth < 40, { mbSamples: samples, growthMb: growth });
    const perProc = app.getAppMetrics().map((m) => ({ type: m.type, mb: Math.round(m.memory.workingSetSize / 1024), cpu: +m.cpu.percentCPUUsage.toFixed(1) }));
    add('memory: process breakdown', true, perProc);

    // 10. settings persistence
    await deps.setSettings({ quality: 'high', pauseOnBattery: true });
    store.flush();
    const disk = JSON.parse(readFileSync(join(userDir(), 'state.json'), 'utf8'));
    add('settings: saved to disk', disk.settings.quality === 'high' && disk.settings.pauseOnBattery === true, disk.settings);
    await deps.setSettings({ quality: 'medium', pauseOnBattery: false });

    // 10b. autostart (registered only by the installed app)
    if (app.isPackaged) {
      await deps.setSettings({ autostart: true });
      const on = app.getLoginItemSettings({ path: process.execPath, args: ['--autostart'] });
      await deps.setSettings({ autostart: false });
      const off = app.getLoginItemSettings({ path: process.execPath, args: ['--autostart'] });
      add('autostart: login item registered and removed', on.openAtLogin && !off.openAtLogin, { on: on.openAtLogin, off: off.openAtLogin });
    }

    // 11. tray
    add('tray: icon created', deps.trayAlive());

    // 12. stop
    await live.stop();
    add('live: stop removes player windows', !live.active && live.screens === 0);

  } catch (e) {
    add('unexpected error', false, (e as Error).stack);
  } finally {
    if (mode !== 'restore') {
      await deps.setSettings({ ...origSettings, liveEnabled: origSettings.liveEnabled });
      if (process.env.REALISM_SELFTEST_KEEP) { store.state.currentLive = process.env.REALISM_SELFTEST_KEEP; store.state.settings.liveEnabled = true; }
      store.flush();
      if (origCopy) await host.setWallpaper(origCopy, 'fill');
    } else {
      await live.stop();
      store.state.currentLive = null;
      store.flush();
    }
    writeFileSync(out, JSON.stringify({ when: new Date().toISOString(), mode, passed: checks.filter((c) => c.ok).length, failed: checks.filter((c) => !c.ok).length, checks }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
    app.quit();
  }
}

/** Test-only: renders the UI in a hidden window and saves page screenshots (REALISM_UI_SNAPSHOT=<dir>). */
export async function runUiSnapshots(dir: string, win: Electron.BrowserWindow) {
  const { mkdirSync } = await import('node:fs');
  mkdirSync(dir, { recursive: true });
  win.webContents.on('console-message', (e: any) => { if ((e.level ?? '') === 'error' || e.level === 3) console.log('[renderer error] ' + e.message); });
  const shot = async (name: string, wait = 1500) => {
    await sleep(wait);
    win.webContents.invalidate();
    await sleep(400);
    await win.webContents.capturePage();
    win.webContents.invalidate();
    await sleep(300);
    const img = await win.webContents.capturePage();
    writeFileSync(join(dir, name + '.png'), img.toPNG());
    console.log('snapshot ' + name);
  };
  const click = (text: string) => win.webContents.executeJavaScript(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim().startsWith(${JSON.stringify(text)})); b && b.click(); return !!b; })()`);
  await new Promise<void>((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', () => r()) : r()));
  await shot('01-home', 3000);
  await click('Обычные обои'); await shot('02-static');
  await click('Живые обои'); await shot('03-live');
  await win.webContents.executeJavaScript(`document.querySelector('[data-id="lv-blackhole"]')?.click()`);
  await shot('04-preview-live', 2500);
  await click('Назад');
  await click('Обычные обои');
  await sleep(800);
  await win.webContents.executeJavaScript(`document.querySelector('[data-id="st-castle-moon"]')?.click()`);
  await shot('05-preview-static', 2000);
  await click('Избранное'); await shot('06-favorites');
  await click('Настройки'); await shot('07-settings', 2500);
  await win.webContents.executeJavaScript(`(() => { const i = document.querySelector('input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'закат'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await shot('08-search');
  app.quit();
}
