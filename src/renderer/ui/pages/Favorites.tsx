import { Heart } from 'lucide-react';
import type { WallpaperItem } from '@shared/types';
import { matches, useApp } from '../store';
import { Grid } from '../components/WallpaperCard';
import { PageHeader } from '../components/Controls';

export function FavoritesPage() {
  const { state, byId, query } = useApp();
  const items = (state?.favorites ?? []).map(byId).filter((i): i is WallpaperItem => !!i && matches(i, query));
  return (
    <div className="px-8 py-7">
      <PageHeader title="Избранное" subtitle="Обои, которые вы отметили сердечком." />
      {items.length ? (
        <Grid items={items} />
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 py-24 text-center">
          <div className="mb-4 rounded-2xl bg-accent-600/15 p-4 text-accent-400"><Heart size={28} /></div>
          <div className="text-[15px] font-semibold">Здесь пока пусто</div>
          <div className="mt-1 max-w-sm text-[13px] text-zinc-500">Наведите курсор на любые обои и нажмите на сердечко, чтобы сохранить их в избранное.</div>
        </div>
      )}
    </div>
  );
}
