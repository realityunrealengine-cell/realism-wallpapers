// Owns the live-wallpaper player windows (one per monitor), keeps them attached to the
// desktop layer and pauses/resumes playback according to system state and settings.
import { BrowserWindow, Display, powerMonitor, screen } from 'electron';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { DesktopHost } from './desktopHost';
import { log } from './log';
import { rendererFile } from './paths';
import { PlayerConfig, QUALITY_SCALE, Settings, WallpaperItem } from '../shared/types';

interface PlayerWin {
  win: BrowserWindow;
  hwnd: bigint;
  displayId: number;
  attached: boolean;
  fps: number;
}

export type PauseReason = 'user' | 'fullscreen' | 'maximized' | 'locked' | 'battery' | 'suspend';

const REASON_TEXT: Record<PauseReason, string> = {
  user: 'Пауза вручную',
  fullscreen: 'Запущено полноэкранное приложение',
  maximized: 'Окно развёрнуто на весь экран',
  locked: 'Экран заблокирован',
  battery: 'Работа от батареи',
  suspend: 'Спящий режим',
};

export class LiveManager extends EventEmitter {
  private players: PlayerWin[] = [];
  private item: WallpaperItem | null = null;
  private reasons = new Set<PauseReason>();
  private rebuildTimer: NodeJS.Timeout | null = null;
  private building = false;
  private rebuildAgain = false;
  private disposed = false;
  private fg = { fullscreen: false, maximized: false };

  constructor(private host: DesktopHost, private getSettings: () => Settings) {
    super();
    screen.on('display-added', () => this.scheduleRebuild('display-added', 800));
    screen.on('display-removed', () => this.scheduleRebuild('display-removed', 800));
    screen.on('display-metrics-changed', (_e, _d, changed) => {
      if (changed.some((c) => c === 'bounds' || c === 'scaleFactor')) this.scheduleRebuild('display-metrics', 800);
    });
    host.on('explorer-restarted', () => this.scheduleRebuild('explorer-restarted', 1500));
    host.on('detached', () => this.scheduleRebuild('window-detached', 500));
    host.on('ready', () => { if (this.item && !this.players.length) this.scheduleRebuild('host-ready', 100); });
    host.on('foreground', (m: { fullscreen: boolean; maximized: boolean }) => { this.fg = m; this.applyForeground(); });

    powerMonitor.on('lock-screen', () => this.setReason('locked', this.getSettings().pauseOnLock));
    powerMonitor.on('unlock-screen', () => this.setReason('locked', false));
    powerMonitor.on('suspend', () => this.setReason('suspend', true));
    powerMonitor.on('resume', () => { this.setReason('suspend', false); this.scheduleRebuild('resume', 2000); });
    powerMonitor.on('on-battery', () => this.setReason('battery', this.getSettings().pauseOnBattery));
    powerMonitor.on('on-ac', () => this.setReason('battery', false));
    if (powerMonitor.isOnBatteryPower()) this.reasons.add('battery');
  }

  get current() { return this.item; }
  get active() { return !!this.item && this.players.length > 0; }
  get paused() { return this.effectiveReasons().length > 0; }
  get screens() { return this.players.length; }
  get pauseReason(): string | null { const r = this.effectiveReasons()[0]; return r ? REASON_TEXT[r] : null; }
  get userPaused() { return this.reasons.has('user'); }
  get measuredFps() { return this.players.map((p) => p.fps); }

  private effectiveReasons(): PauseReason[] {
    const s = this.getSettings();
    return [...this.reasons].filter((r) =>
      r === 'user' || r === 'suspend' ||
      (r === 'locked' && s.pauseOnLock) ||
      (r === 'battery' && s.pauseOnBattery) ||
      (r === 'fullscreen' && s.pauseOnFullscreen) ||
      (r === 'maximized' && s.pauseOnMaximized));
  }

  applyForeground() {
    this.setReason('fullscreen', this.fg.fullscreen, false);
    this.setReason('maximized', this.fg.maximized, false);
    this.pushPause();
  }

  setReason(r: PauseReason, on: boolean, push = true) {
    const had = this.reasons.has(r);
    if (on) this.reasons.add(r); else this.reasons.delete(r);
    if (had !== on && push) this.pushPause();
  }

  toggleUserPause() { this.setReason('user', !this.reasons.has('user')); }

  /** Re-evaluate pause state (e.g. after settings change) and notify players + UI. */
  pushPause() {
    if (powerMonitor.isOnBatteryPower()) this.reasons.add('battery'); else this.reasons.delete('battery');
    const paused = this.paused;
    for (const p of this.players) if (!p.win.isDestroyed()) p.win.webContents.send('player:paused', paused);
    this.emit('changed');
  }

  pushConfig() {
    for (const p of this.players) if (!p.win.isDestroyed()) p.win.webContents.send('player:config', this.config());
    this.emit('changed');
  }

  private config(): PlayerConfig {
    const s = this.getSettings();
    const it = this.item!;
    return {
      kind: it.kind === 'video' ? 'video' : 'scene',
      sceneId: it.kind === 'scene' ? it.id : undefined,
      videoUrl: it.kind === 'video' ? it.fileUrl : undefined,
      fps: s.fps,
      renderScale: QUALITY_SCALE[s.quality],
      volume: s.videoVolume,
      paused: this.paused,
    };
  }

  async start(item: WallpaperItem) {
    this.item = item;
    this.reasons.delete('user');
    await this.rebuild('start');
  }

  async stop() {
    this.item = null;
    await this.destroyPlayers();
    await this.host.refresh();
    this.emit('changed');
  }

  scheduleRebuild(why: string, delay: number) {
    if (!this.item || this.disposed) return;
    if (this.rebuildTimer) clearTimeout(this.rebuildTimer);
    this.rebuildTimer = setTimeout(() => { this.rebuildTimer = null; this.rebuild(why); }, delay);
  }

  private targetDisplays(): Display[] {
    const all = screen.getAllDisplays();
    return this.getSettings().monitorMode === 'primary' ? [screen.getPrimaryDisplay()] : all;
  }

  private async rebuild(why: string) {
    if (this.building) { this.rebuildAgain = true; return; }
    this.building = true;
    try {
      log(`live rebuild (${why}) item=${this.item?.id ?? 'none'}`);
      await this.destroyPlayers(false);
      if (!this.item || this.disposed) return;
      if (!this.host.ready) { log('host not ready yet, waiting'); return; }
      for (const d of this.targetDisplays()) await this.createPlayer(d);
      this.emit('changed');
    } finally {
      this.building = false;
      if (this.rebuildAgain) { this.rebuildAgain = false; this.scheduleRebuild('queued', 200); }
    }
  }

  private createPlayer(display: Display): Promise<void> {
    return new Promise((resolve) => {
      const b = display.bounds;
      const win = new BrowserWindow({
        // Created off-screen, then moved into the desktop layer by the native host.
        x: -32000, y: -32000, width: b.width, height: b.height,
        show: false, frame: false, skipTaskbar: true, focusable: false, resizable: false, movable: false,
        minimizable: false, maximizable: false, fullscreenable: false, hasShadow: false, thickFrame: false,
        backgroundColor: '#000000', title: 'Realism Wallpapers Player', enableLargerThanScreen: true,
        webPreferences: {
          preload: join(__dirname, 'player-preload.js'),
          backgroundThrottling: false, contextIsolation: true, sandbox: true, spellcheck: false,
          autoplayPolicy: 'no-user-gesture-required',
        },
      });
      const entry: PlayerWin = { win, hwnd: 0n, displayId: display.id, attached: false, fps: 0 };
      this.players.push(entry);
      win.setIgnoreMouseEvents(true);
      const cfg = Buffer.from(JSON.stringify(this.config())).toString('base64');
      win.loadFile(rendererFile('wallpaper.html'), { query: { cfg } });
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const failTimer = setTimeout(() => { log('player load timeout'); finish(); }, 15000);
      win.once('ready-to-show', async () => {
        clearTimeout(failTimer);
        try {
          entry.hwnd = win.getNativeWindowHandle().readBigUInt64LE(0);
          win.showInactive();
          const r = screen.dipToScreenRect(null, b);
          const res = await this.host.attach(entry.hwnd, r.x, r.y, r.width, r.height);
          entry.attached = !!res.ok;
          log(`attach display ${display.id} ${r.width}x${r.height}@${r.x},${r.y} -> ${JSON.stringify(res)}`);
          if (!res.ok) { win.destroy(); }
        } catch (e) {
          log('attach failed: ' + (e as Error).message);
        }
        finish();
      });
      win.webContents.on('render-process-gone', (_e, d) => { log('player renderer gone: ' + d.reason); this.scheduleRebuild('renderer-gone', 1500); });
      win.on('closed', () => {
        const wasTracked = this.players.includes(entry);
        this.players = this.players.filter((p) => p !== entry);
        if (wasTracked && this.item && !this.disposed) this.scheduleRebuild('window-closed', 1500);
      });
    });
  }

  onPlayerStats(senderId: number, fps: number) {
    const p = this.players.find((x) => !x.win.isDestroyed() && x.win.webContents.id === senderId);
    if (p) p.fps = fps;
  }

  private async destroyPlayers(refresh = true) {
    const list = this.players;
    this.players = [];
    for (const p of list) {
      if (p.win.isDestroyed()) continue;
      if (p.attached && p.hwnd) await this.host.detach(p.hwnd);
      p.win.destroy();
    }
    if (refresh && list.length) await this.host.refresh();
  }

  async dispose() {
    this.disposed = true;
    if (this.rebuildTimer) clearTimeout(this.rebuildTimer);
    await this.destroyPlayers();
  }
}
