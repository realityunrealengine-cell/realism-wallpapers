import { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Maximize2, Monitor, Sparkles, Trash2, X, Image as ImageIcon, Power, Tag } from 'lucide-react';
import { CATEGORIES } from '@shared/catalog';
import type { WallpaperItem } from '@shared/types';
import { useApp } from '../store';
import { Button } from '../components/Controls';
import { LiveCanvas } from '../components/LiveCanvas';

function Media({ item, className }: { item: WallpaperItem; className: string }) {
  if (item.kind === 'scene') return <LiveCanvas sceneId={item.id} className={className} />;
  if (item.kind === 'video') return <video src={item.fileUrl} autoPlay loop muted playsInline className={`${className} object-cover`} />;
  return <img src={item.fileUrl} draggable={false} className={`${className} object-cover`} />;
}

export function PreviewPage({ item }: { item: WallpaperItem }) {
  const { openPreview, apply, applying, state, toggleFavorite, removeImport, stopLive } = useApp();
  const [full, setFull] = useState(false);
  const fav = state?.favorites.includes(item.id);
  const isLive = item.kind !== 'image';
  const installed = isLive ? state?.currentLive === item.id : state?.currentStatic === item.id && !state?.currentLive;
  const cat = CATEGORIES.find((c) => c.id === item.category)?.label ?? 'Мои обои';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (full) setFull(false); else openPreview(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, openPreview]);

  if (full) {
    return (
      <div className="fixed inset-0 z-40 animate-fade-in bg-black" onDoubleClick={() => setFull(false)}>
        <Media item={item} className="h-full w-full" />
        <button onClick={() => setFull(false)} className="absolute right-6 top-14 rounded-full bg-black/60 p-2.5 text-white backdrop-blur transition hover:bg-black/80">
          <X size={18} />
        </button>
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-[12px] text-zinc-300 backdrop-blur">Esc или двойной щелчок — выйти из полноэкранного просмотра</div>
      </div>
    );
  }

  return (
    <div className="flex h-full animate-scale-in flex-col overflow-y-auto px-8 py-6">
      <button onClick={() => openPreview(null)} className="mb-4 flex w-fit items-center gap-2 rounded-lg px-2 py-1 text-[13px] text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100">
        <ArrowLeft size={16} /> Назад
      </button>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] gap-6">
        <div className="group relative self-start overflow-hidden rounded-3xl bg-ink-800 ring-1 ring-white/5">
          <Media item={item} className="aspect-video w-full" />
          <button onClick={() => setFull(true)} className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[12px] font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/75">
            <Maximize2 size={13} /> Во весь экран
          </button>
          {isLive && (
            <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-accent-600/90 px-3 py-1 text-[11px] font-bold tracking-wider text-white">
              <Sparkles size={12} /> ЖИВОЙ ПРЕДПРОСМОТР
            </span>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <div className="rounded-3xl bg-ink-850 p-6 ring-1 ring-white/5">
            <div className="text-[12px] font-semibold uppercase tracking-widest text-accent-400">{isLive ? 'Живые обои' : 'Обычные обои'} · {cat}</div>
            <h1 className="mt-2 font-display text-[28px] font-semibold leading-tight tracking-tight">{item.title}</h1>
            {item.description && <p className="mt-2 text-[13.5px] leading-relaxed text-zinc-400">{item.description}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2 text-[12px]">
              <Info icon={<Monitor size={14} />} label="Разрешение" value={item.kind === 'scene' ? 'Любое (вектор)' : item.width ? `${item.width}×${item.height}` : 'Видео'} />
              <Info icon={isLive ? <Sparkles size={14} /> : <ImageIcon size={14} />} label="Тип" value={item.kind === 'scene' ? 'Реалтайм-сцена' : item.kind === 'video' ? 'Видео, цикл' : item.builtin ? 'JPEG 4K' : 'Изображение'} />
            </div>
            {item.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.tags.slice(0, 6).map((t) => (
                  <span key={t} className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-zinc-400"><Tag size={10} />{t}</span>
                ))}
              </div>
            )}
            <div className="mt-6">
              <Button variant="primary" big onClick={() => apply(item)} disabled={applying === item.id}>
                <span className="w-full">{applying === item.id ? 'Установка…' : installed ? 'Установить заново' : 'Установить обои'}</span>
              </Button>
            </div>
            {installed && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-[12.5px] text-emerald-300 ring-1 ring-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Сейчас на рабочем столе
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <Button onClick={() => toggleFavorite(item.id)}>
                <Heart size={15} fill={fav ? 'currentColor' : 'none'} className={fav ? 'text-accent-400' : ''} /> {fav ? 'В избранном' : 'В избранное'}
              </Button>
              {isLive && installed && <Button variant="danger" onClick={stopLive}><Power size={15} /> Стоп</Button>}
              {!item.builtin && <Button variant="danger" onClick={() => removeImport(item.id)} title="Удалить из библиотеки"><Trash2 size={15} /></Button>}
            </div>
          </div>
          <div className="rounded-3xl bg-ink-850 p-5 text-[12.5px] leading-relaxed text-zinc-500 ring-1 ring-white/5">
            {isLive
              ? 'Живые обои отображаются за значками рабочего стола и продолжают работать после закрытия окна (приложение остаётся в трее). Воспроизведение автоматически приостанавливается в полноэкранных играх и при блокировке экрана.'
              : 'Изображение устанавливается стандартными средствами Windows и масштабируется под каждый монитор. Приложение для этого держать открытым не нужно.'}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
      <div className="flex items-center gap-1.5 text-zinc-500">{icon}{label}</div>
      <div className="mt-1 font-semibold text-zinc-200">{value}</div>
    </div>
  );
}
