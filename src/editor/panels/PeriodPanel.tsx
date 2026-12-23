import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEditor } from '../store';
import { useEditorContext } from '../context';
import { type PeriodMode, PERIOD_LABELS, describePeriod, makePeriod, shiftPeriod } from '../../lib/periods';
import { addDays, diffDays, formatDateLabel, formatDayMonth, formatPeriod, isDateKey, todayKey, weekdayName } from '../../lib/dates';
import type { DisplayOptions, Pagination } from '../../engine/types';
import { getCalendarElement } from '../../engine/model';
import { adaptTextsToPeriod } from '../../engine/project';
import { Field, IconButton, Segmented, Slider, Toggle, cx, inputClass } from '../../ui/controls';

export function PeriodControls() {
  const { project } = useEditorContext();
  const update = useEditor((s) => s.update);
  const setPage = useEditor((s) => s.setPage);
  const p = project.period;
  const setPeriod = (period: typeof p) => {
    update((pr) => ({
      ...pr,
      period,
      excludedDates: pr.excludedDates.filter((d) => d >= period.start && d <= period.end),
      // "AGENDA DA SEMANA" acompanha a troca para mês/dia/15 dias (títulos digitados não mudam)
      design: adaptTextsToPeriod(pr.design, period),
    }));
    setPage(0);
  };
  return (
    <div className="space-y-3">
      <Segmented<PeriodMode>
        ariaLabel="Tipo de período"
        size="sm"
        value={p.mode}
        onChange={(mode) => setPeriod(makePeriod(mode, p.start, mode === 'custom' ? p.end : undefined))}
        options={(['day', 'week', 'fortnight', 'month', 'custom'] as PeriodMode[]).map((m) => ({ value: m, label: PERIOD_LABELS[m] }))}
      />
      <div className="flex items-center gap-1">
        <IconButton label="Período anterior" onClick={() => setPeriod(shiftPeriod(p, -1))}>
          <ChevronLeft className="h-5 w-5" />
        </IconButton>
        <p className="min-w-0 flex-1 text-center text-sm font-bold first-letter:uppercase">{describePeriod(p)}</p>
        <IconButton label="Próximo período" onClick={() => setPeriod(shiftPeriod(p, 1))}>
          <ChevronRight className="h-5 w-5" />
        </IconButton>
      </div>
      <div className={cx('grid gap-2', p.mode === 'custom' ? 'grid-cols-2' : 'grid-cols-1')}>
        <Field label={p.mode === 'custom' ? 'De' : p.mode === 'day' ? 'Dia' : 'A partir de'}>
          <input
            type="date"
            className={inputClass}
            value={p.start}
            onChange={(e) => {
              const v = e.target.value;
              if (!isDateKey(v)) return;
              setPeriod(p.mode === 'custom' ? makePeriod('custom', v, p.end < v ? v : diffDays(v, p.end) > 62 ? addDays(v, 62) : p.end) : makePeriod(p.mode, v));
            }}
          />
        </Field>
        {p.mode === 'custom' && (
          <Field label="Até">
            <input
              type="date"
              className={inputClass}
              value={p.end}
              min={p.start}
              onChange={(e) => {
                const v = e.target.value;
                if (isDateKey(v) && v >= p.start) setPeriod({ ...p, end: diffDays(p.start, v) > 62 ? addDays(p.start, 62) : v });
              }}
            />
          </Field>
        )}
      </div>
      {p.start < todayKey() && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-2 pl-3 text-xs text-amber-950 ring-1 ring-amber-200">
          <span className="flex-1">
            {p.end < todayKey() ? 'Este período já passou.' : 'Este período inclui dias que já passaram.'}
          </span>
          {p.end >= todayKey() && (
            <button
              type="button"
              className="h-8 rounded-lg bg-white px-2.5 font-semibold ring-1 ring-amber-300 hover:bg-amber-100 active:bg-amber-100"
              onClick={() => setPeriod({ ...p, start: todayKey() })}
            >
              Começar hoje
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function DisplayControls() {
  const { project, page } = useEditorContext();
  const update = useEditor((s) => s.update);
  const d = project.display;
  const set = (patch: Partial<DisplayOptions>) => update((p) => ({ ...p, display: { ...p.display, ...patch } }));
  const sample = page.days[0]?.date ?? project.period.start;
  return (
    <div className="divide-y divide-black/5">
      <Toggle
        checked={d.showDate}
        onChange={(showDate) => set({ showDate })}
        label="Mostrar data"
        description={`${weekdayName(sample).toUpperCase()}${d.showDate ? ` — ${formatDateLabel(sample, true, d.showYear)}` : ''}`}
      />
      <Toggle
        checked={d.showYear}
        onChange={(showYear) => set({ showYear })}
        label="Mostrar ano"
        description={
          d.showDate || d.showPeriod
            ? `Nas datas e no período (${sample.slice(0, 4)})`
            : 'Fica guardado para quando a data ou o período estiverem visíveis'
        }
      />
      <div>
        <Toggle
          checked={d.showPeriod}
          onChange={(showPeriod) => set({ showPeriod })}
          label="Mostrar período geral"
          description={d.showPeriod ? formatPeriod(page.start, page.end, d.periodFormat, d.showYear).toUpperCase() : 'Oculto na arte'}
        />
        {d.showPeriod && (
          <div className="space-y-2 pb-3">
            <Segmented
              ariaLabel="Formato do período"
              size="sm"
              value={d.periodFormat}
              onChange={(periodFormat) => set({ periodFormat })}
              options={[
                { value: 'extenso', label: '21 a 27 de dez.' },
                { value: 'curto', label: '21/12 a 27/12' },
                { value: 'mes', label: 'Dezembro' },
              ]}
            />
          </div>
        )}
      </div>
      <p className="pt-2 text-xs text-gray-500">
        Ocultar datas na arte não altera as datas reais da agenda nem do projeto.
      </p>
    </div>
  );
}

export function DaysControls() {
  const { project, model } = useEditorContext();
  const update = useEditor((s) => s.update);
  const setPage = useEditor((s) => s.setPage);
  const excluded = new Set(project.excludedDates);
  const cal = getCalendarElement(project);
  const pag = project.pagination;
  const shownCount = model.shownDays.length;
  const setPag = (patch: Partial<Pagination>) => {
    update((p) => ({ ...p, pagination: { ...p.pagination, ...patch } }));
    setPage(0);
  };
  return (
    <div className="space-y-4">
      {/* @container: três colunas só quando o painel tem largura para "Dom 27/12" (no PC de 1024 px ele é estreito) */}
      <div className="@container">
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Dias exibidos na arte</p>
        <div className="grid grid-cols-2 gap-1.5 @sm:grid-cols-3">
          {model.periodDays.map((d) => {
            const on = !excluded.has(d.date);
            return (
              <button
                key={d.date}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() =>
                  update((p) => ({
                    ...p,
                    excludedDates: on ? [...p.excludedDates, d.date] : p.excludedDates.filter((x) => x !== d.date),
                  }))
                }
                className={cx(
                  'flex h-12 min-w-0 items-center gap-2 rounded-xl px-3 text-left text-sm ring-1 transition',
                  on ? 'bg-brand-50 ring-brand-300 hover:bg-brand-100' : 'bg-white text-gray-400 ring-black/10 hover:bg-gray-50',
                )}
              >
                <span className={cx('h-4 w-4 shrink-0 rounded ring-2', on ? 'bg-brand-600 ring-brand-600' : 'ring-gray-300')} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {weekdayName(d.date, 'short')} {formatDayMonth(d.date)}
                  </span>
                  <span className="block text-[11px] text-gray-500">{d.working ? `${d.slots.length} horários` : d.dayOff ? 'Folga' : 'Sem atendimento'}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-gray-500">Dias desmarcados continuam na sua agenda — só não aparecem neste Story.</p>
      </div>
      {cal && (
        <Toggle
          checked={cal.style.closedDays === 'show'}
          onChange={(v) =>
            update((p) => ({
              ...p,
              design: {
                ...p.design,
                elements: p.design.elements.map((e) =>
                  e.id === cal.id && e.type === 'calendar' ? { ...e, style: { ...e.style, closedDays: v ? 'show' : 'hide' } } : e,
                ),
              },
            }))
          }
          label="Mostrar dias sem atendimento"
          description="Exibe “Sem atendimento” nos dias de folga"
        />
      )}
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Dividir em vários Stories</p>
        <Segmented
          ariaLabel="Divisão em Stories"
          size="sm"
          value={pag.mode}
          onChange={(mode) => setPag({ mode })}
          options={[
            { value: 'single', label: 'Um Story' },
            { value: 'auto', label: 'Automático' },
            { value: 'manual', label: 'Dias por Story' },
          ]}
        />
        {pag.mode === 'manual' && shownCount > 1 && (
          <Slider
            label="Dias em cada Story"
            min={1}
            max={Math.max(1, shownCount)}
            value={Math.min(pag.daysPerStory, shownCount)}
            onChange={(daysPerStory) => setPag({ daysPerStory })}
          />
        )}
        <p className="mt-1.5 text-xs text-gray-500">
          {model.pages.length > 1
            ? `${model.pages.length} Stories serão gerados, todos com as mesmas opções de exibição.`
            : !model.singleFits && model.suggestedPages > 1
              ? `Os horários ficam pequenos demais em um Story. Sugestão: ${model.suggestedPages} Stories (modo Automático).`
              : 'Tudo cabe em um Story.'}
        </p>
      </div>
    </div>
  );
}

export function DatesPanel() {
  return (
    <div className="space-y-5 pt-3">
      <section>
        <p className="mb-2 text-sm font-bold">Período da agenda</p>
        <PeriodControls />
      </section>
      <section>
        <p className="mb-1 text-sm font-bold">Exibição de datas</p>
        <DisplayControls />
      </section>
      <section>
        <DaysControls />
      </section>
    </div>
  );
}
