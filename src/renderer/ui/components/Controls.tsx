import { ReactNode } from 'react';

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-accent-600' : 'bg-ink-600'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-ink-700 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${o.value === value ? 'bg-accent-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-100'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${o.id === value ? 'bg-accent-600 text-white glow-accent' : 'bg-ink-800 text-zinc-400 ring-1 ring-white/5 hover:bg-ink-700 hover:text-zinc-100'}`}
        >
          {o.label}
          {o.count !== undefined && <span className={`ml-1.5 text-[11px] ${o.id === value ? 'text-white/70' : 'text-zinc-600'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[28px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[13.5px] text-zinc-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function Button({ children, onClick, variant = 'ghost', disabled, big, title }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; big?: boolean; title?: string }) {
  const base = `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${big ? 'h-12 px-6 text-[15px]' : 'h-9 px-4 text-[13px]'}`;
  const v = variant === 'primary'
    ? 'bg-gradient-to-r from-accent-600 to-accent-500 text-white glow-accent hover:brightness-110 active:scale-[0.98]'
    : variant === 'danger'
      ? 'bg-red-500/10 text-red-300 ring-1 ring-red-500/20 hover:bg-red-500/20'
      : 'bg-ink-800 text-zinc-200 ring-1 ring-white/8 hover:bg-ink-700';
  return <button title={title} disabled={disabled} onClick={onClick} className={`${base} ${v}`}>{children}</button>;
}
