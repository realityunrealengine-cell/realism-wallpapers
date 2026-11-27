import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AppState, Catalog, Settings, WallpaperItem } from '@shared/types';
import { api } from './api';

export type Page = 'home' | 'static' | 'live' | 'favorites' | 'settings';

interface Toast { id: number; text: string; tone: 'ok' | 'error' | 'info' }

interface Ctx {
  catalog: Catalog;
  state: AppState | null;
  all: WallpaperItem[];
  byId: (id: string) => WallpaperItem | undefined;
  page: Page;
  setPage: (p: Page) => void;
  preview: WallpaperItem | null;
  openPreview: (it: WallpaperItem | null) => void;
  query: string;
  setQuery: (q: string) => void;
  applying: string | null;
  apply: (it: WallpaperItem) => Promise<void>;
  toggleFavorite: (id: string) => void;
  setSettings: (p: Partial<Settings>) => void;
  importFiles: (kind: 'image' | 'video') => Promise<void>;
  removeImport: (id: string) => Promise<void>;
  stopLive: () => void;
  togglePause: () => void;
  toasts: Toast[];
  toast: (text: string, tone?: Toast['tone']) => void;
}

const C = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(C);

let toastSeq = 0;

export function AppProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog>({ static: [], live: [] });
  const [state, setState] = useState<AppState | null>(null);
  const [page, setPageRaw] = useState<Page>('home');
  const [preview, setPreview] = useState<WallpaperItem | null>(null);
  const [query, setQuery] = useState('');
  const [applying, setApplying] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    api.getCatalog().then(setCatalog);
    api.getState().then(setState);
    const a = api.onState(setState);
    const b = api.onCatalog(setCatalog);
    return () => { a(); b(); };
  }, []);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = ++toastSeq;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const all = useMemo(() => [...catalog.live, ...catalog.static], [catalog]);
  const byId = useCallback((id: string) => all.find((i) => i.id === id), [all]);

  const value: Ctx = {
    catalog, state, all, byId, page, query, setQuery, applying, toasts, toast, preview,
    setPage: (p) => { setPageRaw(p); setPreview(null); },
    openPreview: setPreview,
    apply: async (it) => {
      setApplying(it.id);
      try {
        const r = await api.apply(it.id);
        if (r.ok) toast(it.kind === 'image' ? `Обои «${it.title}» установлены` : `Живые обои «${it.title}» запущены`);
        else toast(r.error ?? 'Не удалось установить обои', 'error');
      } finally {
        setApplying(null);
      }
    },
    toggleFavorite: (id) => { api.toggleFavorite(id).then(setState); },
    setSettings: (p) => {
      setState((s) => (s ? { ...s, settings: { ...s.settings, ...p } } : s));
      api.setSettings(p).then(setState);
    },
    importFiles: async (kind) => {
      const r = await api.importFiles(kind);
      if (r.added.length) toast(`Импортировано: ${r.added.length}`);
    },
    removeImport: async (id) => { setPreview(null); setState(await api.removeImport(id)); toast('Удалено из библиотеки', 'info'); },
    stopLive: () => { api.stopLive().then((s) => { setState(s); toast('Живые обои остановлены', 'info'); }); },
    togglePause: () => { api.togglePause().then(setState); },
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function matches(it: WallpaperItem, q: string) {
  if (!q.trim()) return true;
  const s = q.trim().toLowerCase();
  return it.title.toLowerCase().includes(s) || it.tags.some((t) => t.toLowerCase().includes(s));
}
