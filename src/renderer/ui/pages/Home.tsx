import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Sparkles, History } from 'lucide-react';
import { COLLECTIONS, FEATURED_IDS } from '@shared/catalog';
import type { WallpaperItem } from '@shared/types';
import { matches, useApp } from '../store';
import { Grid, WallpaperCard } from '../components/WallpaperCard';
import { Button, PageHeader } from '../components/Controls';

export function HomePage() {
  const { query, all } = useApp();
  if (query.trim()) {
    const res = all.filter((i) => matches(i, query));
    return (
      <div className="px-8 py-7">
        <PageHeader title="Результаты поиска" subtitle={`По запросу «${query}» найдено: ${res.length}`} />
        <Grid items={res} empty="Ничего не найдено — попробуйте другое слово, например «космос» или «закат»" />
      </div>
    );
  }
  return (
    <div className="px-8 py-7">
      <Hero />
      <Recent />
      {COLLECTIONS.map((c) => <Collection key={c.id} title={c.title} subtitle={c.subtitle} ids={c.ids} />)}
      <Newest />
    </div>
  );
}

function Hero() {
  const { byId, openPreview, apply, applying } = useApp();
  const items = useMemo(() => FEATURED_IDS.map(byId).filter(Boolean) as WallpaperItem[], [byId]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!items.length) return;
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 7000);
    return () => clearInterval(t);
  }, [items.length]);
  if (!items.length) return <div className="mb-10 aspect-[21/8] animate-pulse rounded-3xl bg-ink-800" />;
  const cur = items[i];
  return (
    <section className="relative mb-10 aspect-[21/8] min-h-[280px] overflow-hidden rounded-3xl ring-1 ring-white/5">
      {items.map((it, k) => (
        <img
          key={it.id}
          src={it.posterUrl ?? it.thumbUrl}
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-[1400ms] ease-out ${k === i ? 'scale-100 opacity-100' : 'scale-105 opacity-0'}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-950/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />
      <div key={cur.id} className="absolute bottom-0 left-0 max-w-xl animate-fade-up p-10">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent-600/25 px-3 py-1 text-[11px] font-bold tracking-widest text-accent-300 ring-1 ring-accent-500/30">
          <Sparkles size={12} /> {cur.kind === 'image' ? 'РЕКОМЕНДУЕМ · 4K' : 'РЕКОМЕНДУЕМ · ЖИВЫЕ ОБОИ'}
        </div>
        <h2 className="font-display text-[40px] font-semibold leading-tight tracking-tight">{cur.title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-zinc-300/90">{cur.description ?? 'Сверхчёткие обои в разрешении 4K, созданные специально для Realism Wallpapers.'}</p>
        <div className="mt-6 flex gap-3">
          <Button variant="primary" big onClick={() => apply(cur)} disabled={applying === cur.id}>
            {applying === cur.id ? 'Установка…' : 'Установить обои'}
          </Button>
          <Button big onClick={() => openPreview(cur)}>Подробнее</Button>
        </div>
      </div>
      <div className="absolute bottom-6 right-8 flex gap-1.5">
        {items.map((it, k) => (
          <button key={it.id} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? 'w-8 bg-accent-400' : 'w-3 bg-white/25 hover:bg-white/50'}`} />
        ))}
      </div>
    </section>
  );
}

function Row({ title, subtitle, items, icon, action }: { title: string; subtitle?: string; items: WallpaperItem[]; icon?: React.ReactNode; action?: React.ReactNode }) {
  if (!items.length) return null;
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-[19px] font-semibold tracking-tight">{icon}{title}</h3>
          {subtitle && <p className="mt-0.5 text-[12.5px] text-zinc-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="stagger -mx-2 flex gap-4 overflow-x-auto px-2 pb-3 pt-1">
        {items.map((it) => (
          <div key={it.id} className="w-[300px] shrink-0"><WallpaperCard item={it} /></div>
        ))}
      </div>
    </section>
  );
}

function Recent() {
  const { state, byId } = useApp();
  const items = (state?.history ?? []).map((h) => byId(h.id)).filter(Boolean).slice(0, 10) as WallpaperItem[];
  return <Row title="Недавно установленные" items={items} icon={<History size={18} className="text-accent-400" />} />;
}

function Collection({ title, subtitle, ids }: { title: string; subtitle: string; ids: string[] }) {
  const { byId } = useApp();
  const items = ids.map(byId).filter(Boolean) as WallpaperItem[];
  return <Row title={title} subtitle={subtitle} items={items} />;
}

function Newest() {
  const { catalog, setPage } = useApp();
  return (
    <section className="mb-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h3 className="font-display text-[19px] font-semibold tracking-tight">Все обои в 4K</h3>
          <p className="mt-0.5 text-[12.5px] text-zinc-500">{catalog.static.filter((s) => s.builtin).length} изображений в семи категориях — доступны офлайн</p>
        </div>
        <button onClick={() => setPage('static')} className="flex items-center gap-1 text-[13px] font-medium text-accent-400 transition hover:text-accent-300">
          Открыть каталог <ArrowRight size={14} />
        </button>
      </div>
      <Grid items={catalog.static.slice(0, 8)} />
    </section>
  );
}
