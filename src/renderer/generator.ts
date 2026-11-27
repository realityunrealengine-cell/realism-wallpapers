// Offline asset generator page (driven by dist-electron/render-assets.js).
import { SceneRenderer } from '@shared/gl/SceneRenderer';
import { LIVE_SHADERS } from '@shared/scenes/live';
import { STATIC_SHADERS } from '@shared/scenes/static';

interface Job { id: string; w: number; h: number; aa: number; time: number; quality: number; outputs: { name: string; w: number; h: number; q: number }[] }
declare global { interface Window { gen: { jobs(): Promise<Job[]>; save(name: string, data: string): Promise<void>; log(msg: string): void; done(): void } } }

function downscale(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  let cur: HTMLCanvasElement = src;
  while (cur.width / 2 >= w) {
    const c = document.createElement('canvas');
    c.width = Math.round(cur.width / 2); c.height = Math.round(cur.height / 2);
    const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
  }
  if (cur.width === w && cur.height === h) return cur;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, w, h);
  return c;
}

async function run() {
  const jobs = await window.gen.jobs();
  for (const job of jobs) {
    const src = LIVE_SHADERS[job.id] ?? STATIC_SHADERS[job.id];
    if (!src) { window.gen.log('missing shader ' + job.id); continue; }
    const t0 = performance.now();
    const canvas = document.createElement('canvas');
    const r = new SceneRenderer(canvas, { aa: job.aa, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    try {
      r.quality = job.quality;
      r.setScene({ frag: src });
      r.renderTiled(job.time, job.w, job.h, 256);
      // copy the frame out of WebGL before the context is released
      const full = document.createElement('canvas'); full.width = job.w; full.height = job.h;
      full.getContext('2d')!.drawImage(canvas, 0, 0);
      for (const out of job.outputs) {
        const img = out.w === job.w ? full : downscale(full, out.w, out.h);
        await window.gen.save(out.name, img.toDataURL('image/jpeg', out.q));
      }
      window.gen.log(`${job.id} ${job.w}x${job.h} aa${job.aa} ${Math.round(performance.now() - t0)}ms`);
    } catch (e) {
      window.gen.log(`ERROR ${job.id}: ${(e as Error).message}`);
    } finally {
      r.dispose();
    }
  }
  window.gen.done();
}
run();
