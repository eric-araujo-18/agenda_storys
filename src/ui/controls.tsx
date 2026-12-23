import { type ButtonHTMLAttributes, type ReactNode, forwardRef, useEffect, useId, useState } from 'react';
import { Check } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { HScroll } from './HScroll';

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

/**
 * Junta classes resolvendo conflitos (a classe passada por quem usa o componente
 * vence a classe base: `hidden` sobre `inline-flex`, `h-9` sobre `h-11`...).
 */
export function mx(...parts: Array<string | false | null | undefined>) {
  return twMerge(parts.filter(Boolean).join(' '));
}

/* -------------------------------- botões --------------------------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  block?: boolean;
}

// hover: só no computador (o Tailwind v4 aplica hover apenas onde há mouse)
const VARIANTS: Record<Variant, string> = {
  primary: 'gradient-brand text-white shadow-[0_8px_20px_-8px_rgba(124,58,237,0.7)] hover:brightness-110 active:brightness-95',
  secondary: 'bg-white text-ink ring-1 ring-black/10 hover:bg-gray-50 active:bg-gray-100',
  ghost: 'bg-transparent text-ink hover:bg-black/5 active:bg-black/10',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 active:bg-brand-200',
};

const SIZES = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-14 px-5 text-base gap-2.5 rounded-2xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, block, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={mx(
        'focus-ring inline-flex items-center justify-center font-semibold transition disabled:pointer-events-none disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        // "block" ocupa o espaço que sobra, mas pode encolher ao lado de outro botão
        block ? 'w-full min-w-0' : 'shrink-0',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export function IconButton({
  label,
  className,
  active,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={mx(
        'focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition disabled:opacity-35',
        active ? 'bg-brand-100 text-brand-700' : 'text-ink hover:bg-black/5 active:bg-black/10',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* --------------------------------- campos -------------------------------- */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-gray-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full h-12 rounded-xl bg-white px-3.5 text-[16px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-500 placeholder:text-gray-400';

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={cx('flex items-center justify-between gap-3 py-2', disabled && 'opacity-50')}>
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-[15px] font-medium">{label}</span>
        {description && <span className="block text-xs text-gray-500">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'focus-ring relative h-7 w-12 shrink-0 rounded-full transition',
          checked ? 'bg-brand-600' : 'bg-gray-300',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </button>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  onCommit?: () => void;
  format?: (v: number) => string;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className="py-1">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-semibold text-gray-600">{label}</span>
        <span className="tabular-nums text-gray-500">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--fill' as string]: `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
      />
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
  ariaLabel,
}: {
  options: Array<{ value: T; label: ReactNode; icon?: ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex w-full gap-1 rounded-xl bg-gray-100 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-lg font-semibold transition',
            size === 'sm' ? 'h-8 text-xs' : 'min-h-10 py-1 text-sm',
            o.value === value ? 'bg-white text-brand-700 shadow-sm' : 'text-gray-600 hover:bg-white/60 hover:text-ink',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Rótulo curto com uma explicação menor embaixo (cabe em botões estreitos). */
export function TwoLineLabel({ title, sub }: { title: ReactNode; sub: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col items-center leading-tight">
      <span>{title}</span>
      <span className="truncate text-[11px] font-medium opacity-70">{sub}</span>
    </span>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'focus-ring h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition',
        active ? 'bg-ink text-white' : 'bg-white text-gray-700 ring-1 ring-black/10 hover:bg-gray-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* --------------------------------- cores --------------------------------- */

export const SWATCHES = [
  '#ffffff',
  '#111111',
  '#374151',
  '#9ca3af',
  '#f5efe6',
  '#e8d5c4',
  '#7c2d12',
  '#b45f3c',
  '#dc2626',
  '#f97316',
  '#facc15',
  '#f5d27a',
  '#16a34a',
  '#0d9488',
  '#0ea5e9',
  '#1e3a8a',
  '#7c3aed',
  '#c026d3',
  '#db2777',
  '#fbcfe8',
];

export function ColorField({
  label,
  value,
  onChange,
  extra = [],
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  extra?: string[];
}) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const list = Array.from(new Set([...extra.filter(Boolean), ...SWATCHES]));
  return (
    <div className="py-1">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-gray-600">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            aria-label={`${label}: código da cor`}
            value={hex}
            onChange={(e) => {
              setHex(e.target.value);
              if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
            }}
            className="h-8 w-[88px] rounded-lg bg-gray-50 px-2 font-mono text-[13px] uppercase ring-1 ring-black/10 outline-none focus:ring-brand-500"
          />
          <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-lg ring-1 ring-black/15" title="Escolher cor">
            <span className="absolute inset-0" style={{ background: value }} />
            <input
              type="color"
              aria-label={`${label}: seletor`}
              value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
              onChange={(e) => onChange(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>
      <HScroll wrapLg wrapperClassName="-mx-1" className="gap-1.5 px-1 py-1">
        {list.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Cor ${c}`}
            onClick={() => onChange(c)}
            className={cx(
              'relative h-8 w-8 shrink-0 rounded-full ring-1 ring-black/15 transition hover:scale-110',
              c.toLowerCase() === value.toLowerCase() && 'ring-2 ring-brand-600 ring-offset-2',
            )}
            style={{ background: c }}
          >
            {c.toLowerCase() === value.toLowerCase() && (
              <Check className="absolute inset-0 m-auto h-4 w-4" color={c === '#ffffff' || c === '#facc15' ? '#111' : '#fff'} />
            )}
          </button>
        ))}
      </HScroll>
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between">
      <h2 className="text-[15px] font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-gray-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
