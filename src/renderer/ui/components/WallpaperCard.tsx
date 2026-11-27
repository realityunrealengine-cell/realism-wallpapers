import { Heart, Sparkles, Check, Film } from 'lucide-react';
import type { WallpaperItem } from '@shared/types';
import { useApp } from '../store';

export function WallpaperCard({ item, large }: { item: WallpaperItem; large?: boolean }) {
  const { openPreview, state, toggleFavorite } = useApp();
  const fav = state?.favorites.includes(item.id);
  const installed = state?.currentLive === item.id || (state?.currentStatic === item.id && !state?.currentLive);
  const isLive = item.kind !== 'image';
  return (
    <div
      data-id={item.id}
      onClick={() => openPreview(item)}
      className={`card-shine group relative cursor-pointer overflow-hidden rounded-2xl bg-ink-800 ring-1 ring-white/5 transition-all duration-300 hover:-translate-y-1 hover:ring-accent-500/50 hover:shadow-[0_18px_40px_-12px_rgb(139_92_246/0.45)] ${large ? 'aspect-[16/8]' : 'aspect-video'}`}
    >
      {item.thumbUrl ? (
        <img src={item.thumbUrl} loading="lazy" draggable={false} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]" />
      ) : item.kind === 'video' && item.fileUrl ? (
        <video src={item.fileUrl + '#t=1'} muted preload="metadata" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-zinc-600"><Film /></div>
      )}
      <div className="absolute left-2.5 top-2.5 z-10 flex gap-1.5">
        {isLive && (
          <span className="flex items-center gap-1 rounded-full bg-accent-600/90 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white shadow backdrop-blur">
            <Sparkles size={10} /> LIVE
          </span>
        )}
        {item.kind === 'image' && item.width !== undefined && item.width >= 3840 && (
          <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold tracking-wider text-zinc-200 backdrop-blur">4K</span>
        )}
        {!item.builtin && <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur">Мой</span>}
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); toggleFavorite(item.id); }}
        title={fav ? 'Убрать из избранного' : 'В избранное'}
        className={`absolute right-2.5 top-2.5 z-10 rounded-full p-1.5 backdrop-blur transition-all duration-200 ${fav ? 'bg-accent-600/90 text-white opacity-100' : 'bg-black/50 text-zinc-200 opacity-0 hover:bg-black/70 group-hover:opacity-100'}`}
      >
        <Heart size={14} fill={fav ? 'currentColor' : 'none'} />
      </button>
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 p-3">
        <div className="min-w-0">
          <div className={`truncate font-semibold text-white drop-shadow ${large ? 'text-lg' : 'text-[13px]'}`}>{item.title}</div>
          {large && item.description && <div className="mt-0.5 line-clamp-1 text-[12px] text-zinc-300/90">{item.description}</div>}
        </div>
        {installed && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold text-white">
            <Check size={10} strokeWidth={3} /> УСТАНОВЛЕНЫ
          </span>
        )}
      </div>
    </div>
  );
}

export function Grid({ items, empty }: { items: WallpaperItem[]; empty?: string }) {
  if (!items.length) return <div className="rounded-2xl border border-dashed border-white/10 py-16 text-center text-sm text-zinc-500">{empty ?? 'Ничего не найдено'}</div>;
  return (
    <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
      {items.map((it) => <WallpaperCard key={it.id} item={it} />)}
    </div>
  );
}
