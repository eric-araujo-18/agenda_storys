import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, Sparkles } from 'lucide-react';
import { addDays, addMonths, diffDays, formatDateLabel, formatPeriod, isDateKey, startOfMonth, todayKey, weekdayName } from '../lib/dates';
import { type Period, describePeriod, isWeekendRef, makePeriod, remainingMonth, remainingWeek, suggestThemes, THEME_LABELS } from '../lib/periods';
import { countStatuses, getDays } from '../lib/schedule';
import { type Background, DEFAULT_DISPLAY, type DisplayOptions } from '../engine/types';
import { useAgendaData } from '../store/agenda';
import { useSettings } from '../store/settings';
import { toast } from '../store/ui';
import { BLANK_TEMPLATE, TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory, findTemplate } from '../templates/builtin';
import { TemplateCard, TemplatePreviewSheet } from '../components/TemplatePreview';
import { createStory } from '../components/storyActions';
import { CoverPicker } from '../components/CoverPicker';
import { Chip, Field, SectionTitle, Toggle, inputClass } from '../ui/controls';
import { HScroll } from '../ui/HScroll';

type PresetId = 'today' | 'tomorrow' | 'week' | 'nextweek' | 'fortnight' | 'month' | 'nextmonth' | 'custom';

function presetPeriod(id: PresetId, custom: { start: string; end: string }): Period {
  const t = todayKey();
  switch (id) {
    case 'today':
      return makePeriod('day', t);
    case 'tomorrow':
      return makePeriod('day', addDays(t, 1));
    case 'week':
      return remainingWeek(t);
    case 'nextweek':
      return makePeriod('week', addDays(t, 7));
    case 'fortnight':
      return makePeriod('fortnight', t);
    case 'month':
      return remainingMonth(t);
    case 'nextmonth':
      return makePeriod('month', addMonths(startOfMonth(t), 1));
    case 'custom':
      return makePeriod('custom', custom.start, custom.end);
  }
}

const PRESETS: Array<{ id: PresetId; label: string }> = [
  { id: 'today', label: 'Hoje' },
  { id: 'tomorrow', label: 'Amanhã' },
  { id: 'week', label: 'Esta semana' },
  { id: 'nextweek', label: 'Próxima semana' },
  { id: 'fortnight', label: '15 dias' },
  { id: 'month', label: 'Este mês' },
  { id: 'nextmonth', label: 'Próximo mês' },
  { id: 'custom', label: 'Personalizado' },
];

export function NewStoryPage() {
  const navigate = useNavigate();
  const agenda = useAgendaData();
  const userTemplates = useSettings((s) => s.userTemplates);
  const [preset, setPreset] = useState<PresetId>(() => (isWeekendRef(todayKey()) ? 'nextweek' : 'week'));
  const [custom, setCustom] = useState({ start: todayKey(), end: addDays(todayKey(), 6) });
  const [display, setDisplay] = useState<DisplayOptions>(DEFAULT_DISPLAY);
  const [category, setCategory] = useState<TemplateCategory | 'Sugeridos' | 'Todos'>('Sugeridos');
  const [preview, setPreview] = useState<{ id: string; name: string } | null>(null);
  const [cover, setCover] = useState<Background | null>(null);

  const period = useMemo(() => presetPeriod(preset, custom), [preset, custom]);
  const counts = useMemo(() => countStatuses(getDays(agenda, period.start, period.end)), [agenda, period]);
  const suggestions = useMemo(() => suggestThemes(todayKey()), []);
  const suggested = useMemo(
    () => TEMPLATES.filter((t) => t.themes.some((th) => suggestions.some((s) => s.theme === th))),
    [suggestions],
  );

  const list =
    category === 'Sugeridos'
      ? [...suggested, ...TEMPLATES.filter((t) => !suggested.includes(t) && t.category !== 'Temáticos').slice(0, 8)]
      : category === 'Todos'
        ? TEMPLATES
        : TEMPLATES.filter((t) => t.category === category);

  const use = async (id: string) => {
    const tpl = findTemplate(id);
    const ut = userTemplates.find((u) => u.id === id);
    try {
      const p = await createStory(tpl ? { template: tpl } : { user: ut! }, period, display, { cover });
      navigate(`/editor/${p.id}`);
    } catch (err) {
      console.error(err);
      toast('Não foi possível criar o Story.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 pb-6">
      <section className="card p-4">
        <SectionTitle>1. Período da agenda</SectionTitle>
        <HScroll wrapLg wrapperClassName="-mx-4" className="gap-2 px-4 pb-1">
          {PRESETS.map((p) => (
            <Chip key={p.id} active={preset === p.id} onClick={() => setPreset(p.id)}>
              {p.label}
            </Chip>
          ))}
        </HScroll>
        {preset === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Field label="De">
              <input
                type="date"
                className={inputClass}
                value={custom.start}
                onChange={(e) =>
                  isDateKey(e.target.value) &&
                  setCustom({ start: e.target.value, end: custom.end < e.target.value ? e.target.value : custom.end })
                }
              />
            </Field>
            <Field label="Até">
              <input
                type="date"
                className={inputClass}
                min={custom.start}
                value={custom.end}
                onChange={(e) =>
                  isDateKey(e.target.value) &&
                  e.target.value >= custom.start &&
                  setCustom({ ...custom, end: diffDays(custom.start, e.target.value) > 62 ? addDays(custom.start, 62) : e.target.value })
                }
              />
            </Field>
          </div>
        )}
        <p className="mt-3 flex items-center gap-2 text-sm text-gray-600">
          <CalendarRange className="h-4 w-4 text-brand-600" />
          <span className="first-letter:uppercase">{describePeriod(period)}</span>
          <span className="ml-auto font-semibold text-green-700">{counts.available} livres</span>
          <span className="font-semibold text-red-700">{counts.busy} ocupados</span>
        </p>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>2. O que mostrar na arte</SectionTitle>
        <div className="divide-y divide-black/5">
          <Toggle
            checked={display.showDate}
            onChange={(showDate) => setDisplay({ ...display, showDate })}
            label="Mostrar data"
            description={`Ex.: ${weekdayName(period.start).toUpperCase()}${display.showDate ? ` — ${formatDateLabel(period.start, true, display.showYear)}` : ''}`}
          />
          <Toggle
            checked={display.showYear}
            onChange={(showYear) => setDisplay({ ...display, showYear })}
            label="Mostrar ano"
            description={`Nas datas e no período (${period.start.slice(0, 4)})`}
          />
          <Toggle
            checked={display.showPeriod}
            onChange={(showPeriod) => setDisplay({ ...display, showPeriod })}
            label="Mostrar período geral"
            description={display.showPeriod ? `Ex.: ${formatPeriod(period.start, period.end, display.periodFormat, display.showYear).toUpperCase()}` : 'Oculto na arte'}
          />
        </div>
        <p className="mt-1 text-xs text-gray-500">Você pode mudar essas opções a qualquer momento no editor.</p>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>3. Foto de fundo (opcional)</SectionTitle>
        <CoverPicker value={cover} onChange={setCover} />
      </section>

      <section className="mt-5">
        <SectionTitle>4. Escolha um modelo</SectionTitle>
        <HScroll wrapLg fade="app" wrapperClassName="-mx-4 mb-3" className="gap-2 px-4">
          {(['Sugeridos', 'Todos', ...TEMPLATE_CATEGORIES] as const).map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c === 'Sugeridos' ? '✨ Sugeridos' : c}
            </Chip>
          ))}
        </HScroll>
        {category === 'Sugeridos' && suggestions.length > 0 && (
          <p className="mb-3 flex items-center gap-1.5 text-xs text-gray-600">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Para esta época: {suggestions.map((s) => s.reason).join(' · ')}
          </p>
        )}
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <TemplateCard id={BLANK_TEMPLATE.id} name="Em branco" period={period} display={display} cover={cover} onOpen={() => setPreview({ id: BLANK_TEMPLATE.id, name: 'Em branco' })} />
          {userTemplates.map((u) => (
            <TemplateCard key={u.id} id={u.id} name={u.name} period={period} display={display} cover={cover} badge="Meu" onOpen={() => setPreview({ id: u.id, name: u.name })} />
          ))}
          {list.map((t) => (
            <TemplateCard
              key={t.id}
              id={t.id}
              name={t.name}
              period={period}
              display={display}
              cover={cover}
              badge={suggested.includes(t) ? THEME_LABELS[t.themes[0]] : undefined}
              onOpen={() => setPreview({ id: t.id, name: t.name })}
            />
          ))}
        </div>
      </section>

      <TemplatePreviewSheet
        template={preview}
        period={period}
        display={display}
        cover={cover}
        onCoverChange={setCover}
        siblings={[{ id: BLANK_TEMPLATE.id, name: 'Em branco' }, ...userTemplates.map((u) => ({ id: u.id, name: u.name })), ...list.map((t) => ({ id: t.id, name: t.name }))]}
        onNavigate={setPreview}
        onClose={() => setPreview(null)}
        onUse={use}
      />
    </div>
  );
}
