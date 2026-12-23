/**
 * Escolha de fonte visual: cada opção mostra o nome escrito na própria fonte
 * (e um exemplo opcional), agrupada por estilo — em vez de uma lista sem
 * prévia.
 */
import { Check } from 'lucide-react';
import { FONTS, type FontInfo, cssFamily } from '../engine/fonts';
import { cx } from '../ui/controls';

const GROUPS: Array<{ category: FontInfo['category']; hint: string }> = [
  { category: 'Sem serifa', hint: 'limpas e modernas' },
  { category: 'Serifa', hint: 'clássicas e elegantes' },
  { category: 'Display', hint: 'fortes, para títulos' },
  { category: 'Manuscrita', hint: 'delicadas, à mão' },
];

export function FontPicker({
  value,
  onChange,
  sample,
  label,
  className,
}: {
  value: string;
  onChange: (family: string) => void;
  /** Exemplo escrito abaixo do nome (ex.: o próprio texto ou "08:00 · 09:30"). */
  sample?: string;
  label?: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label ?? 'Fonte'} className={className}>
      {label && <p className="mb-1.5 text-[13px] font-semibold text-gray-600">{label}</p>}
      <div className="space-y-3">
        {GROUPS.map(({ category, hint }) => (
          <div key={category}>
            <p className="mb-1.5 text-[11px] font-bold tracking-wide text-gray-500 uppercase">
              {category} <span className="font-medium tracking-normal text-gray-400 normal-case">· {hint}</span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
              {FONTS.filter((f) => f.category === category).map((f) => {
                const on = value === f.family;
                return (
                  <button
                    key={f.family}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={f.label}
                    title={f.label}
                    onClick={() => onChange(f.family)}
                    className={cx(
                      'focus-ring relative flex min-h-14 min-w-0 flex-col justify-center gap-0.5 rounded-xl px-3 py-2 text-left ring-1 transition',
                      on ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-black/10 hover:bg-gray-50 active:bg-gray-100',
                    )}
                    style={{ fontFamily: cssFamily(f.family) }}
                  >
                    <span className={cx('block truncate text-[19px] leading-tight', on && 'pr-5')}>{f.label}</span>
                    {/* o exemplo quebra linha em vez de ser cortado em telas estreitas */}
                    {sample && <span className="line-clamp-2 text-[13px] leading-tight break-words text-gray-500">{sample}</span>}
                    {on && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
