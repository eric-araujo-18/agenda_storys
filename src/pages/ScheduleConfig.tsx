import { useEffect, useState } from 'react';
import { ChevronDown, Copy, Moon, Plus, Sparkles, Trash2 } from 'lucide-react';
import { WEEKDAY_LONG, WEEK_ORDER, formatHuman, isDateKey, todayKey } from '../lib/dates';
import { summarizeSchedule } from '../lib/schedule';
import { useAgenda } from '../store/agenda';
import { useSettings } from '../store/settings';
import { toast } from '../store/ui';
import { DayScheduleEditor } from '../components/DayScheduleEditor';
import { Button, Field, SectionTitle, cx, inputClass } from '../ui/controls';
import { Sheet } from '../ui/Sheet';

export function ScheduleConfigPage() {
  const weekly = useAgenda((s) => s.weekly);
  const overrides = useAgenda((s) => s.overrides);
  const { setWeekday, copyWeekday, setDayOff, setCustomSchedule } = useAgenda.getState();
  const [open, setOpen] = useState<number | null>(null);
  const [copyFrom, setCopyFrom] = useState<number | null>(null);
  const [copyTo, setCopyTo] = useState<number[]>([]);
  const [newOff, setNewOff] = useState(todayKey());

  const special = Object.entries(overrides).sort(([a], [b]) => (a < b ? -1 : 1));

  // Abrir esta tela conta como "conferi meus horários" no cartão de primeiros passos.
  useEffect(() => {
    if (!useSettings.getState().scheduleReviewed) useSettings.getState().set({ scheduleReviewed: true });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 pb-6">
      <p className="mb-4 text-sm text-gray-600">
        Configure cada dia da semana. A rotina se repete toda semana automaticamente. Domingo é um dia como qualquer
        outro: ative-o se você atende.
      </p>

      <div className="space-y-2.5">
        {WEEK_ORDER.map((wd) => {
          const s = weekly[wd];
          const isOpen = open === wd;
          return (
            <section key={wd} className="card overflow-hidden" aria-label={WEEKDAY_LONG[wd]}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : wd)}
                aria-expanded={isOpen}
                className="focus-ring flex w-full items-center gap-3 px-4 py-3.5 text-left"
              >
                <span
                  className={cx(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                    s.enabled ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-400',
                  )}
                >
                  {WEEKDAY_LONG[wd].slice(0, 3)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{WEEKDAY_LONG[wd]}</span>
                  <span className="block truncate text-xs text-gray-500">{summarizeSchedule(s)}</span>
                </span>
                <ChevronDown className={cx('h-5 w-5 shrink-0 text-gray-400 transition', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="border-t border-black/5 px-4 pt-3 pb-4">
                  <DayScheduleEditor value={s} onChange={(v) => setWeekday(wd, v)} dayLabel={WEEKDAY_LONG[wd]} />
                  <Button
                    className="mt-4"
                    size="sm"
                    icon={<Copy className="h-4 w-4" />}
                    onClick={() => {
                      setCopyFrom(wd);
                      setCopyTo([]);
                    }}
                  >
                    Copiar para outros dias
                  </Button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="mt-8">
        <SectionTitle>Folgas e horários especiais</SectionTitle>
        <div className="card p-4">
          <div className="flex items-end gap-2">
            <Field label="Marcar folga em uma data">
              <input type="date" className={inputClass} value={newOff} onChange={(e) => setNewOff(e.target.value)} />
            </Field>
            <Button
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
              disabled={!isDateKey(newOff)}
              onClick={() => {
                setDayOff(newOff, true);
                toast(`Folga marcada: ${formatHuman(newOff)}`, 'success');
              }}
            >
              Folga
            </Button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Para mudar os horários de uma data específica, abra a Agenda, toque em “⋯” no dia e escolha “Horário especial”.
          </p>
          {special.length > 0 && (
            <ul className="mt-4 divide-y divide-black/5">
              {special.map(([date, o]) => (
                <li key={date} className="flex items-center gap-3 py-2.5">
                  {o.off ? <Moon className="h-5 w-5 text-indigo-500" /> : <Sparkles className="h-5 w-5 text-amber-500" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold first-letter:uppercase">{formatHuman(date, true)}</span>
                    <span className="block text-xs text-gray-500">
                      {o.off ? 'Folga' : `Horário especial: ${o.schedule ? summarizeSchedule(o.schedule) : ''}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="Remover"
                    onClick={() => {
                      if (o.off) setDayOff(date, false);
                      if (o.schedule) setCustomSchedule(date, null);
                    }}
                    className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl text-gray-500 hover:bg-black/5 active:bg-black/5"
                  >
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Sheet
        open={copyFrom !== null}
        onClose={() => setCopyFrom(null)}
        title={copyFrom !== null ? `Copiar ${WEEKDAY_LONG[copyFrom].toLowerCase()} para…` : ''}
        footer={
          <Button
            variant="primary"
            block
            disabled={!copyTo.length}
            onClick={() => {
              if (copyFrom === null) return;
              copyWeekday(copyFrom, copyTo);
              toast(`Configuração copiada para ${copyTo.length} dia${copyTo.length === 1 ? '' : 's'}`, 'success', {
                label: 'Desfazer',
                run: () => useAgenda.getState().undo(),
              });
              setCopyFrom(null);
            }}
          >
            Copiar configuração
          </Button>
        }
      >
        <div className="mb-3 flex gap-2">
          <Button size="sm" variant="soft" onClick={() => setCopyTo([1, 2, 3, 4, 5].filter((d) => d !== copyFrom))}>
            Dias úteis
          </Button>
          <Button size="sm" variant="soft" onClick={() => setCopyTo([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== copyFrom))}>
            Todos
          </Button>
        </div>
        <div className="grid gap-2 pb-2">
          {WEEK_ORDER.filter((d) => d !== copyFrom).map((d) => {
            const on = copyTo.includes(d);
            return (
              <button
                key={d}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => setCopyTo(on ? copyTo.filter((x) => x !== d) : [...copyTo, d])}
                className={cx(
                  'focus-ring flex h-12 items-center justify-between rounded-xl px-4 font-semibold ring-1',
                  on ? 'bg-brand-50 text-brand-800 ring-brand-400' : 'bg-white ring-black/10',
                )}
              >
                {WEEKDAY_LONG[d]}
                <span className={cx('h-5 w-5 rounded-md ring-2', on ? 'bg-brand-600 ring-brand-600' : 'ring-gray-300')} />
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
