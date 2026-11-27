import { app } from 'electron';
import { join, resolve } from 'node:path';

const devRoot = resolve(__dirname, '..');
export const isDev = !app.isPackaged;
export const libraryRoot = () => (isDev ? join(devRoot, 'library') : join(process.resourcesPath, 'library'));
export const hostExe = () => (isDev ? join(devRoot, 'native', 'bin', 'RealismDesktopHost.exe') : join(process.resourcesPath, 'native', 'RealismDesktopHost.exe'));
export const userDir = () => app.getPath('userData');
export const importsDir = () => join(userDir(), 'imports');
export const rendererFile = (name: string) => join(__dirname, '..', 'dist', name);
export const preloadFile = () => join(__dirname, 'preload.js');
export const iconFile = () => (isDev ? join(devRoot, 'build', 'icon.ico') : join(process.resourcesPath, 'icon.ico'));
