import { ReactNode, useEffect, useState } from 'react';
import { Activity, FolderOpen, Gauge, Power, Rocket, Sparkles, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { FitMode, MonitorMode, Quality } from '@shared/types';
import { api } from '../api';
import { useApp } from '../store';
import { Button, PageHeader, Segmented, Toggle } from '../components/Controls';

export function SettingsPage() {
  const { state, setSettings, stopLive } = useApp();
  if (!state) return null;
  const s = state.settings;
  return (
    <div className="max-w-4xl px-8 py-7">
      <PageHeader title="Настройки" subtitle="Параметры приложения и воспроизведения. Сохраняются автоматически." />
      <Section icon={<Sparkles size={16} />} title="Живые обои">
        <Row title="Живые обои включены" desc="Полностью отключает анимированные обои. Выбранные обои запомнятся и вернутся при включении.">
          <Toggle checked={s.liveEnabled} onChange={(v) => setSettings({ liveEnabled: v })} />
        </Row>
        <Row title="Частота кадров" desc="Ограничение FPS для анимированных сцен. 30 FPS вдвое снижает нагрузку на видеокарту.">
          <Segmented value={s.fps} onChange={(v) => setSettings({ fps: v })} options={[{ value: 30, label: '30 FPS' }, { value: 60, label: '60 FPS' }]} />
        </Row>
        <Row title="Качество рендера" desc="Разрешение отрисовки сцены относительно экрана: 50%, 75% или 100%.">
          <Segmented<Quality> value={s.quality} onChange={(v) => setSettings({ quality: v })} options={[{ value: 'low', label: 'Экономное' }, { value: 'medium', label: 'Баланс' }, { value: 'high', label: 'Максимум' }]} />
        </Row>
        <Row title="Мониторы" desc="Показывать живые обои на всех подключённых мониторах или только на основном.">
          <Segmented<MonitorMode> value={s.monitorMode} onChange={(v) => setSettings({ monitorMode: v })} options={[{ value: 'all', label: 'Все' }, { value: 'primary', label: 'Основной' }]} />
        </Row>
        <Row title="Громкость импортированных видео" desc="Встроенные сцены беззвучны. По умолчанию видео воспроизводятся без звука.">
          <input type="range" min={0} max={1} step={0.05} value={s.videoVolume} onChange={(e) => setSettings({ videoVolume: Number(e.target.value) })} className="w-40 accent-violet-500" />
        </Row>
        {state.currentLive && (
          <Row title="Остановить текущие живые обои" desc="Убирает анимацию с рабочего стола и возвращает обычные обои.">
            <Button variant="danger" onClick={stopLive}><Power size={15} /> Остановить</Button>
          </Row>
        )}
      </Section>
      <Section icon={<Gauge size={16} />} title="Производительность">
        <Row title="Пауза в полноэкранных приложениях" desc="Игры, видео во весь экран и презентации получают все ресурсы.">
          <Toggle checked={s.pauseOnFullscreen} onChange={(v) => setSettings({ pauseOnFullscreen: v })} />
        </Row>
        <Row title="Пауза, когда окно развёрнуто" desc="Рабочий стол не виден — анимация не нужна.">
          <Toggle checked={s.pauseOnMaximized} onChange={(v) => setSettings({ pauseOnMaximized: v })} />
        </Row>
        <Row title="Пауза при блокировке экрана" desc="Останавливать воспроизведение на экране блокировки и при сне.">
          <Toggle checked={s.pauseOnLock} onChange={(v) => setSettings({ pauseOnLock: v })} />
        </Row>
        <Row title="Пауза при работе от батареи" desc="Для ноутбуков: экономит заряд.">
          <Toggle checked={s.pauseOnBattery} onChange={(v) => setSettings({ pauseOnBattery: v })} />
        </Row>
        <Row title="Аппаратное ускорение" desc="Рендер и декодирование видео на GPU. Изменение вступит в силу после перезапуска.">
          <Toggle checked={s.hardwareAcceleration} onChange={(v) => setSettings({ hardwareAcceleration: v })} />
        </Row>
      </Section>
      <Section icon={<ImageIcon size={16} />} title="Обычные обои">
        <Row title="Положение изображения" desc="Как Windows вписывает картинку в экран при разных разрешениях мониторов.">
          <Segmented<FitMode> value={s.fitMode} onChange={(v) => setSettings({ fitMode: v })} options={[{ value: 'fill', label: 'Заполнение' }, { value: 'fit', label: 'По размеру' }, { value: 'stretch', label: 'Растянуть' }, { value: 'center', label: 'Центр' }, { value: 'span', label: 'Расширение' }]} />
        </Row>
      </Section>
      <Section icon={<Rocket size={16} />} title="Система">
        <Row title="Запускать вместе с Windows" desc="Приложение стартует свёрнутым в трей и восстанавливает последние живые обои.">
          <Toggle checked={s.autostart} onChange={(v) => setSettings({ autostart: v })} />
        </Row>
        <Row title="Сворачивать в трей при закрытии" desc="Если выключено, закрытие окна завершает приложение и останавливает живые обои.">
          <Toggle checked={s.minimizeToTray} onChange={(v) => setSettings({ minimizeToTray: v })} />
        </Row>
        <Row title="История установок" desc={`Записей: ${state.history.length}`}>
          <Button onClick={() => api.clearHistory()}><Trash2 size={14} /> Очистить</Button>
        </Row>
        <Row title="Папка данных" desc="Настройки, импортированные файлы и журнал работы.">
          <Button onClick={() => api.openDataFolder()}><FolderOpen size={14} /> Открыть</Button>
        </Row>
      </Section>
      <Diagnostics />
      <div className="pb-8 text-center text-[12px] text-zinc-600">Realism Wallpapers {state.version} · работает полностью офлайн, без регистрации</div>
    </div>
  );
}

function Diagnostics() {
  const { state } = useApp();
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    let alive = true;
    const load = () => api.diagnostics().then((x) => alive && setD(x));
    load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const st = state!.status;
  const memMb = d ? Math.round(d.metrics.reduce((a: number, m: any) => a + m.mem, 0) / 1024) : 0;
  const cpu = d ? d.metrics.reduce((a: number, m: any) => a + m.cpu, 0).toFixed(1) : '0';
  const layout = st.layout === 'progman-24h2' ? 'Windows 11 24H2+ (Progman)' : st.layout === 'workerw' ? 'Классический (WorkerW)' : st.layout;
  return (
    <Section icon={<Activity size={16} />} title="Состояние">
      <div className="grid grid-cols-2 gap-3 p-5 text-[12.5px] md:grid-cols-4">
        <Stat label="Компонент рабочего стола" value={st.hostReady ? 'Работает' : 'Не запущен'} ok={st.hostReady} />
        <Stat label="Режим слоя" value={layout} />
        <Stat label="Живые обои" value={st.active ? (st.paused ? 'Пауза' : 'Воспроизводятся') : 'Не активны'} ok={st.active && !st.paused} />
        <Stat label="Мониторы" value={d ? `${st.screens} из ${d.displays.length}` : '—'} />
        <Stat label="Фактический FPS" value={d && d.fps.length ? d.fps.join(' / ') : '—'} />
        <Stat label="Причина паузы" value={st.reason ?? 'нет'} />
        <Stat label="Память (все процессы)" value={d ? `${memMb} МБ` : '—'} />
        <Stat label="Загрузка CPU" value={`${cpu}%`} />
      </div>
    </Section>
  );
}

function Stat({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5">
      <div className="text-zinc-500">{label}</div>
      <div className={`mt-1 flex items-center gap-1.5 font-semibold ${ok === undefined ? 'text-zinc-200' : ok ? 'text-emerald-300' : 'text-zinc-300'}`}>
        {ok !== undefined && <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-zinc-500'}`} />}
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="mb-6 animate-fade-up overflow-hidden rounded-2xl bg-ink-850 ring-1 ring-white/5">
      <div className="flex items-center gap-2 border-b border-white/5 px-5 py-3.5 text-[13px] font-semibold text-zinc-300">
        <span className="text-accent-400">{icon}</span>{title}
      </div>
      <div className="divide-y divide-white/5">{children}</div>
    </section>
  );
}

function Row({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 px-5 py-4">
      <div className="min-w-0">
        <div className="text-[13.5px] font-medium text-zinc-100">{title}</div>
        {desc && <div className="mt-0.5 text-[12.5px] text-zinc-500">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

