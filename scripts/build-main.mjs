// Bundles the Electron main process and preload scripts with esbuild.
import { build } from 'esbuild';
const watch = process.argv.includes('--watch');
const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  sourcemap: false,
  minify: !watch,
  logLevel: 'info',
  alias: { '@shared': './src/shared' },
};
await build({ ...common, entryPoints: { main: 'src/main/main.ts', preload: 'src/main/preload.ts', 'render-assets': 'src/main/render-assets.ts', 'generator-preload': 'src/main/generator-preload.ts', 'player-preload': 'src/main/player-preload.ts' }, outdir: 'dist-electron' });
