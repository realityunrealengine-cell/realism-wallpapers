// rw:// protocol serving the offline library and imported files to renderer pages,
// with HTTP Range support so <video> can stream, seek and loop local MP4/WebM files.
import { protocol } from 'electron';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { importsDir, libraryRoot } from './paths';

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm',
};

export function registerSchemes() {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'rw', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
  ]);
}

function resolveSafe(root: string, rel: string): string | null {
  const full = normalize(join(root, decodeURIComponent(rel)));
  if (!full.startsWith(normalize(root) + sep)) return null;
  return full;
}

export function handleProtocol() {
  protocol.handle('rw', async (req) => {
    const url = new URL(req.url);
    const root = url.hostname === 'lib' ? libraryRoot() : url.hostname === 'user' ? importsDir() : null;
    if (!root) return new Response('not found', { status: 404 });
    const file = resolveSafe(root, url.pathname.replace(/^\/+/, ''));
    if (!file) return new Response('forbidden', { status: 403 });
    let size: number;
    try { size = statSync(file).size; } catch { return new Response('not found', { status: 404 }); }
    const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
    const range = req.headers.get('range');
    const headers: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'max-age=31536000' };
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      let start = m && m[1] ? parseInt(m[1], 10) : 0;
      let end = m && m[2] ? parseInt(m[2], 10) : size - 1;
      if (m && !m[1] && m[2]) { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
      end = Math.min(end, size - 1);
      if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
      return new Response(stream, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) } });
    }
    const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
    return new Response(stream, { status: 200, headers: { ...headers, 'Content-Length': String(size) } });
  });
}

export const libUrl = (rel: string) => `rw://lib/${rel.split(/[\\/]/).map(encodeURIComponent).join('/')}`;
export const userUrl = (rel: string) => `rw://user/${rel.split(/[\\/]/).map(encodeURIComponent).join('/')}`;
