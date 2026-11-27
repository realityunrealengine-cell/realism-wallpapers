import { useEffect, useRef } from 'react';
import { SceneRenderer } from '@shared/gl/SceneRenderer';
import { LIVE_SHADERS } from '@shared/scenes/live';

/** Real-time preview of a built-in live scene (same renderer as the desktop player). */
export function LiveCanvas({ sceneId, className }: { sceneId: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let r: SceneRenderer;
    try {
      r = new SceneRenderer(canvas, { powerPreference: 'low-power' });
      r.setScene({ frag: LIVE_SHADERS[sceneId] });
    } catch (e) {
      console.error(e);
      return;
    }
    let raf = 0;
    let t = 0;
    let last = performance.now();
    const ro = new ResizeObserver(() => r.fit(0.75));
    ro.observe(canvas);
    r.fit(0.75);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      t += Math.min(now - last, 100) / 1000;
      last = now;
      r.render(t + 5);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); r.dispose(); };
  }, [sceneId]);
  return <canvas ref={ref} className={className} />;
}
