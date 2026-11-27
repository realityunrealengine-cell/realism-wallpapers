import { useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { CATEGORIES } from '@shared/catalog';
import { matches, useApp } from '../store';
import { Grid } from '../components/WallpaperCard';
import { Button, Chips, PageHeader } from '../components/Controls';

type Cat = (typeof CATEGORIES)[number]['id'] | 'all' | 'custom';

export function StaticPage() {
  const { catalog, query, importFiles } = useApp();
  const [cat, setCat] = useState<Cat>('all');
  const items = catalog.static.filter((i) => (cat === 'all' || i.category === cat) && matches(i, query));
  const count = (c: Cat) => catalog.static.filter((i) => c === 'all' || i.category === c).length;
  const options = [
    { id: 'all' as Cat, label: 'Все', count: count('all') },
    ...CATEGORIES.map((c) => ({ id: c.id as Cat, label: c.label, count: count(c.id) })),
    ...(count('custom') ? [{ id: 'custom' as Cat, label: 'Мои', count: count('custom') }] : []),
  ];
  return (
    <div className="px-8 py-7">
      <PageHeader
        title="Обычные обои"
        subtitle="Статичные изображения в 4K. Устанавливаются средствами Windows и не требуют работы приложения."
        actions={<Button onClick={() => importFiles('image')}><ImagePlus size={16} /> Импорт изображений</Button>}
      />
      <div className="mb-6"><Chips value={cat} options={options} onChange={setCat} /></div>
      <Grid items={items} />
    </div>
  );
}
