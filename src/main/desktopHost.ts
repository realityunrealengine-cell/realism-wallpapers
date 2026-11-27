// Wrapper around the native RealismDesktopHost.exe helper (JSON lines over stdio).
import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import { log } from './log';

export interface HostResult { ok: boolean; [k: string]: unknown }

export class DesktopHost extends EventEmitter {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private buf = '';
  private seq = 0;
  private pending = new Map<string, { resolve: (r: HostResult) => void; timer: NodeJS.Timeout }>();
  private stopping = false;
  private restarts = 0;
  layout = 'unknown';
  ready = false;

  constructor(private exePath: string) { super(); }

  start() {
    if (this.proc) return;
    if (!existsSync(this.exePath)) {
      log('desktop host missing: ' + this.exePath);
      return;
    }
    this.stopping = false;
    const p = spawn(this.exePath, ['--daemon', '--owner', String(process.pid)], { windowsHide: true, stdio: 'pipe' });
    this.proc = p;
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d: string) => this.onData(d));
    p.stderr.on('data', (d) => log('[host stderr] ' + d));
    p.on('exit', (code) => {
      log(`desktop host exited (${code})`);
      this.proc = null;
      this.ready = false;
      for (const [, w] of this.pending) { clearTimeout(w.timer); w.resolve({ ok: false, message: 'host exited' }); }
      this.pending.clear();
      if (!this.stopping && this.restarts < 5) {
        this.restarts++;
        setTimeout(() => this.start(), 1000);
      }
      this.emit('exit');
    });
    p.on('error', (e) => log('desktop host error: ' + e.message));
  }

  private onData(chunk: string) {
    this.buf += chunk;
    let i: number;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).trim();
      this.buf = this.buf.slice(i + 1);
      if (!line) continue;
      let msg: any;
      try { msg = JSON.parse(line); } catch { log('host: bad line ' + line); continue; }
      if (msg.type === 'result' && msg.id && this.pending.has(msg.id)) {
        const w = this.pending.get(msg.id)!;
        clearTimeout(w.timer);
        this.pending.delete(msg.id);
        w.resolve(msg);
      } else if (msg.type === 'ready') {
        this.ready = true;
        this.layout = msg.layout;
        this.restarts = 0;
        log(`desktop host ready (build ${msg.build}, layout ${msg.layout})`);
        this.emit('ready', msg);
      } else if (msg.type === 'explorer-restarted') {
        this.layout = msg.layout;
        this.emit('explorer-restarted', msg);
      } else {
        this.emit(msg.type, msg);
      }
    }
  }

  send(cmd: string, timeoutMs = 8000): Promise<HostResult> {
    return new Promise((resolve) => {
      if (!this.proc || this.proc.stdin.writableEnded) return resolve({ ok: false, message: 'host not running' });
      const id = String(++this.seq);
      const timer = setTimeout(() => { this.pending.delete(id); resolve({ ok: false, message: 'timeout' }); }, timeoutMs);
      this.pending.set(id, { resolve, timer });
      this.proc.stdin.write(`#${id} ${cmd}\n`);
    });
  }

  attach(hwnd: bigint, x: number, y: number, w: number, h: number) { return this.send(`attach ${hwnd} ${x} ${y} ${w} ${h}`); }
  move(hwnd: bigint, x: number, y: number, w: number, h: number) { return this.send(`move ${hwnd} ${x} ${y} ${w} ${h}`); }
  detach(hwnd: bigint) { return this.send(`detach ${hwnd}`); }
  refresh() { return this.send('refresh'); }
  setWallpaper(path: string, style: string) { return this.send(`setwallpaper ${style} ${path}`, 15000); }
  getWallpaper() { return this.send('getwallpaper'); }
  inspect(hwnd: bigint) { return this.send(`inspect ${hwnd}`); }

  stop() {
    this.stopping = true;
    if (!this.proc) return;
    const stdin = this.proc.stdin;
    if (!stdin.writableEnded && !stdin.destroyed) {
      stdin.on('error', () => { /* helper already gone */ });
      try { stdin.write('exit\n'); stdin.end(); } catch { /* ignore */ }
    }
    const p = this.proc;
    setTimeout(() => { try { p.kill(); } catch { /* ignore */ } }, 1500);
  }
}
