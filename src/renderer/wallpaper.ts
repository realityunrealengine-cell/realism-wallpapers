// Live-wallpaper player page. Runs either a built-in shader scene or a looping video.
// Kept framework-free to minimise memory use; all rendering stops while paused.
import { SceneRenderer } from '@shared/gl/SceneRenderer';
import { LIVE_SHADERS } from '@shared/scenes/live';
import type { PlayerConfig } from '@shared/types';

declare global {
  interface Window {
    player?: { onPaused(cb: (p: boolean) => void): void; onConfig(cb: (c: PlayerConfig) => void): void; stats(fps: number): void; error(msg: string): void };
  }
}

const params = new URLSearchParams(location.search);
let cfg: PlayerConfig = JSON.parse(atob(params.get('cfg') ?? '') || '{}');
let paused = !!cfg.paused;
let renderer: SceneRenderer | null = null;
let canvas: HTMLCanvasElement | null = null;
let video: HTMLVideoElement | null = null;
let raf = 0;
let last = 0;
let timeAcc = 0;          // scene time advances only while playing
let frames = 0;
let statT = performance.now();
let videoStats = 0;

function setup() {
  teardown();
  if (cfg.kind === 'video' && cfg.videoUrl) {
    video = document.createElement('video');
    video.src = cfg.videoUrl;
    video.loop = true;
    video.muted = cfg.volume <= 0;
    video.volume = Math.max(0, Math.min(1, cfg.volume));
    video.playsInline = true;
    video.preload = 'auto';
    video.disableRemotePlayback = true;
    video.addEventListener('error', () => window.player?.error('video error: ' + (video?.error?.message ?? 'unknown')));
    document.body.appendChild(video);
    if (!paused) video.play().catch((e) => window.player?.error('play failed: ' + e));
    let lastFrames = 0;
    videoStats = window.setInterval(() => {
      if (!video || paused) return;
      const q = video.getVideoPlaybackQuality();
      window.player?.stats(Math.round((q.totalVideoFrames - lastFrames) / 5));
      lastFrames = q.totalVideoFrames;
    }, 5000);
    return;
  }
  const src = cfg.sceneId ? LIVE_SHADERS[cfg.sceneId] : undefined;
  if (!src) { window.player?.error('unknown scene ' + cfg.sceneId); return; }
  canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 1000); });
  try {
    renderer = new SceneRenderer(canvas, { powerPreference: 'low-power' });
    renderer.setScene({ frag: src });
  } catch (e) {
    window.player?.error((e as Error).message);
    return;
  }
  applyQuality();
  last = performance.now();
  renderer.render(timeAcc);
  if (!paused) raf = requestAnimationFrame(loop);
}

function applyQuality() {
  if (!renderer) return;
  renderer.quality = cfg.renderScale;
  renderer.fit(cfg.renderScale);
  // upscale smoothly when rendering below native resolution
  canvas!.style.imageRendering = 'auto';
}

function loop(now: number) {
  raf = requestAnimationFrame(loop);
  if (paused) return;
  const interval = 1000 / cfg.fps;
  const dt = now - last;
  if (dt < interval - 1.5) return;       // frame limiter (30/60 FPS)
  last = dt > interval && dt < interval * 3 ? now - (dt % interval) : now;
  if (renderer) {
    timeAcc += Math.min(dt, 100) / 1000;
    if (timeAcc > 3600) timeAcc -= 3600; // keep float precision in the shaders
    renderer.render(timeAcc);
  }
  frames++;
  if (now - statT > 5000) {
    window.player?.stats(Math.round((frames * 1000) / (now - statT)));
    frames = 0; statT = now;
  }
}

function setPaused(p: boolean) {
  paused = p;
  if (video) {
    if (p) video.pause(); else video.play().catch(() => {});
  }
  if (p) {
    cancelAnimationFrame(raf); raf = 0;
    window.player?.stats(0);
  } else if (!raf && !video) {
    last = performance.now(); statT = last; frames = 0;
    raf = requestAnimationFrame(loop);
  }
}

function teardown() {
  cancelAnimationFrame(raf); raf = 0;
  clearInterval(videoStats);
  renderer?.dispose(); renderer = null;
  canvas?.remove(); canvas = null;
  if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); video = null; }
}

window.addEventListener('resize', () => { if (renderer) { applyQuality(); renderer.render(timeAcc); } });
window.player?.onPaused(setPaused);
window.player?.onConfig((c) => {
  const sourceChanged = c.kind !== cfg.kind || c.sceneId !== cfg.sceneId || c.videoUrl !== cfg.videoUrl;
  cfg = c;
  if (sourceChanged) setup();
  else {
    applyQuality();
    if (video) { video.muted = c.volume <= 0; video.volume = Math.max(0, Math.min(1, c.volume)); }
  }
  setPaused(c.paused);
});
setup();
