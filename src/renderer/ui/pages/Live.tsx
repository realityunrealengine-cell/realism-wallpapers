import { useState } from 'react';
import { Film, Power } from 'lucide-react';
import { matches, useApp } from '../store';
import { Grid, WallpaperCard } from '../components/WallpaperCard';
import { Button, Chips, PageHeader } from '../components/Controls';

type F = 'all' | 'builtin' | 'mine';

export function LivePage() {
  const { catalog, query, importFiles, state, stopLive } = useApp();
  const [f, setF] = useState<F>('all');
  const items = catalog.live.filter((i) => (f === 'all' || (f === 'builtin' ? i.builtin : !i.builtin)) && matches(i, query));
  const [first, ...rest] = items;
  return (
    <div className="px-8 py-7">
      <PageHeader
        title="Живые обои"
        subtitle="Анимация прямо на рабочем столе, за значками. Автоматическая пауза в играх и при блокировке экрана."
        actions={
          <>
            {state?.currentLive && <Button variant="danger" onClick={stopLive}><Power size={15} /> Остановить</Button>}
            <Button onClick={() => importFiles('video')}><Film size={16} /> Импорт MP4 / WebM</Button>
          </>
        }
      />
      <div className="mb-6">
        <Chips value={f} onChange={setF} options={[
          { id: 'all', label: 'Все', count: catalog.live.length },
          { id: 'builtin', label: 'Встроенные', count: catalog.live.filter((i) => i.builtin).length },
          { id: 'mine', label: 'Мои видео', count: catalog.live.filter((i) => !i.builtin).length },
        ]} />
      </div>
      {f === 'all' && !query && first ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-4">
            <WallpaperCard item={first} large />
            {rest[0] && <WallpaperCard item={rest[0]} large />}
          </div>
          <Grid items={rest.slice(1)} />
        </>
      ) : (
        <Grid items={items} empty={f === 'mine' ? 'Импортируйте свои MP4 или WebM — они будут воспроизводиться в цикле прямо на рабочем столе' : undefined} />
      )}
    </div>
  );
}
