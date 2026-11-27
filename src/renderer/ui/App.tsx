import { Heart, Home, Image, Minus, Search, Settings as Cog, Sparkles, Square, X, Copy, CheckCircle2, AlertTriangle, Info, Pause, Play } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { api } from './api';
import { AppProvider, Page, useApp } from './store';
import { HomePage } from './pages/Home';
import { StaticPage } from './pages/Static';
import { LivePage } from './pages/Live';
import { FavoritesPage } from './pages/Favorites';
import { SettingsPage } from './pages/Settings';
import { PreviewPage } from './pages/Preview';
import { Logo } from './components/Logo';

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

const NAV: { id: Page; label: string; icon: ReactNode }[] = [
  { id: 'home', label: 'Главная', icon: <Home size={18} /> },
  { id: 'static', label: 'Обычные обои', icon: <Image size={18} /> },
  { id: 'live', label: 'Живые обои', icon: <Sparkles size={18} /> },
  { id: 'favorites', label: 'Избранное', icon: <Heart size={18} /> },
  { id: 'settings', label: 'Настройки', icon: <Cog size={18} /> },
];

function Shell() {
  const { page, setPage, preview, state, byId, togglePause } = useApp();
  const current = state?.currentLive ? byId(state.currentLive) : undefined;
  return (
    <div className="flex h-full flex-col bg-ink-950">
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-white/5 bg-ink-900/60 px-3 pb-4 pt-2">
          <nav className="flex flex-col gap-1">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => setPage(n.id)}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-all duration-200 ${
                  page === n.id && !preview
                    ? 'bg-accent-600/15 text-white shadow-[inset_0_0_0_1px_rgb(139_92_246/0.35)]'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                }`}
              >
                <span className={`transition-colors ${page === n.id && !preview ? 'text-accent-400' : 'text-zinc-500 group-hover:text-zinc-300'}`}>{n.icon}</span>
                {n.label}
                {n.id === 'favorites' && state && state.favorites.length > 0 && (
                  <span className="ml-auto rounded-full bg-white/8 px-2 text-[11px] text-zinc-400">{state.favorites.length}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-auto">
            {current && (
              <div className="animate-fade-up overflow-hidden rounded-2xl border border-white/5 bg-ink-800">
                <div className="relative h-24">
                  <img src={current.thumbUrl} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-800 to-transparent" />
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent-300 backdrop-blur">
                    <span className={`h-1.5 w-1.5 rounded-full ${state?.status.paused ? 'bg-amber-400' : 'animate-pulse bg-emerald-400'}`} />
                    {state?.status.paused ? 'ПАУЗА' : 'НА РАБОЧЕМ СТОЛЕ'}
                  </span>
                </div>
                <div className="flex items-center gap-2 px-3 pb-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">{current.title}</div>
                    <div className="truncate text-[11px] text-zinc-500">{state?.status.reason ?? 'Воспроизводится'}</div>
                  </div>
                  <button onClick={togglePause} title="Пауза / продолжить" className="rounded-lg bg-white/5 p-2 text-zinc-300 transition hover:bg-accent-600/30 hover:text-white">
                    {state?.status.paused ? <Play size={14} /> : <Pause size={14} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {preview ? <PreviewPage key={preview.id} item={preview} /> : <PageView page={page} />}
        </main>
      </div>
      <Toasts />
    </div>
  );
}

function PageView({ page }: { page: Page }) {
  return (
    <div key={page} className="h-full overflow-y-auto animate-fade-in">
      {page === 'home' && <HomePage />}
      {page === 'static' && <StaticPage />}
      {page === 'live' && <LivePage />}
      {page === 'favorites' && <FavoritesPage />}
      {page === 'settings' && <SettingsPage />}
    </div>
  );
}

function TitleBar() {
  const { query, setQuery, page, setPage, preview, openPreview } = useApp();
  const [max, setMax] = useState(false);
  useEffect(() => api.onMaximized(setMax), []);
  return (
    <header className="drag flex h-12 shrink-0 items-center gap-4 border-b border-white/5 bg-ink-900/80 pl-4">
      <div className="flex w-56 items-center gap-2.5">
        <Logo size={22} />
        <span className="font-display text-[15px] font-semibold tracking-tight">
          Realism <span className="text-accent-400">Wallpapers</span>
        </span>
      </div>
      <div className="no-drag relative w-full max-w-md">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (preview) openPreview(null);
            if (e.target.value && (page === 'settings' || page === 'favorites')) setPage('home');
          }}
          placeholder="Поиск обоев по названию или тегу…"
          className="h-8 w-full rounded-lg border border-white/5 bg-ink-800 pl-9 pr-8 text-[13px] text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-accent-500/60 focus:bg-ink-700"
        />
        {query && (
          <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 hover:text-zinc-200">
            <X size={14} />
          </button>
        )}
      </div>
      <div className="no-drag ml-auto flex h-full">
        <WinBtn onClick={api.win.minimize} label="Свернуть"><Minus size={16} /></WinBtn>
        <WinBtn onClick={api.win.maximize} label="Развернуть">{max ? <Copy size={13} /> : <Square size={13} />}</WinBtn>
        <WinBtn onClick={api.win.close} label="Закрыть" danger><X size={16} /></WinBtn>
      </div>
    </header>
  );
}

function WinBtn({ children, onClick, label, danger }: { children: ReactNode; onClick: () => void; label: string; danger?: boolean }) {
  return (
    <button title={label} onClick={onClick} className={`flex w-12 items-center justify-center text-zinc-400 transition-colors ${danger ? 'hover:bg-red-600 hover:text-white' : 'hover:bg-white/8 hover:text-white'}`}>
      {children}
    </button>
  );
}

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="animate-fade-up flex items-center gap-2.5 rounded-xl border border-white/10 bg-ink-800/95 px-4 py-3 text-[13px] shadow-2xl backdrop-blur">
          {t.tone === 'ok' && <CheckCircle2 size={16} className="text-emerald-400" />}
          {t.tone === 'error' && <AlertTriangle size={16} className="text-red-400" />}
          {t.tone === 'info' && <Info size={16} className="text-accent-400" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}
