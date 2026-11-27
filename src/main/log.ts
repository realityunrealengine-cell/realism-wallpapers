// Tiny rotating log file in the user-data folder (helps diagnose wallpaper attach issues).
import { app } from 'electron';
import { appendFileSync, existsSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

let file: string | null = null;
export function log(msg: string) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  if (!app.isPackaged) console.log(line);
  try {
    if (!file) {
      file = join(app.getPath('userData'), 'realism.log');
      if (existsSync(file) && statSync(file).size > 1024 * 1024) renameSync(file, file + '.old');
    }
    appendFileSync(file, line + '\n');
  } catch { /* logging must never crash the app */ }
}
