import { type CSSProperties, type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, Maximize2 } from 'lucide-react';
import { useEditor } from '../store';
import { ArrangeTab, Tabs, useBrandColors, useTab } from '../common';
import { useEditorContext } from '../context';
import { DisplayControls, DaysControls, PeriodControls } from './PeriodPanel';
import { cssFamily } from '../../engine/fonts';
import { type CalendarLayout, MIN_FONT, layoutCalendar } from '../../engine/calendarLayout';
import { applyFix, canGrowCalendar } from '../../engine/checks';
import { canvasMeasure } from '../../engine/measure';
import type { CalendarElement, CalendarStyle } from '../../engine/types';
import { getDayInfo } from '../../lib/schedule';
import { readableOn, withAlpha } from '../../lib/color';
import { useAgenda, useAgendaData } from '../../store/agenda';
import { DayCard } from '../../components/SlotGrid';
import { FontPicker } from '../../components/FontPicker';
import { Button, ColorField, Segmented, Slider, Toggle, cx } from '../../ui/controls';

const TABS = [
  { id: 'horarios', label: 'Horários' },
  { id: 'periodo', label: 'Período e datas' },
  { id: 'dias', label: 'Dias' },
  { id: 'layout', label: 'Organização' },
  { id: 'cores', label: 'Cores' },
  { id: 'fonte', label: 'Fonte' },
  { id: 'organizar', label: 'Posição' },
];

export function CalendarPanel({ el }: { el: CalendarElement }) {
  const [tab, setTab] = useTab(TABS);
  const navigate = useNavigate();
  const { page } = useEditorContext();
  const agenda = useAgendaData();
  const updateElement = useEditor((s) => s.updateElement);
  const brandColors = useBrandColors();
  const toggleSlot = useAgenda((s) => s.toggleSlot);
  const st = el.style;
  const set = (patch: Partial<CalendarStyle>, key?: string) => updateElement(el.id, { style: { ...st, ...patch } }, key);
  const layout = layoutCalendar(page.days, st, el.width, el.height, canvasMeasure);

  return (
    <div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <div className="pt-3">
        {tab === 'horarios' && (
          <div className="space-y-2.5">
            <p className="text-xs text-gray-500">
              Toque para marcar livre/ocupado. As mudanças vão direto para a sua agenda e aparecem na arte na hora.
            </p>
            {page.days.length === 0 && <p className="text-sm text-gray-500">Nenhum dia de atendimento neste Story.</p>}
            {page.days.map((d) => (
              <DayCard
                key={d.date}
                day={getDayInfo(agenda, d.date)}
                selecting={false}
                selected={new Set()}
                compactHeader
                onTapSlot={(s) => toggleSlot(d.date, s.time)}
              />
            ))}
            <Button size="sm" variant="ghost" icon={<ExternalLink className="h-4 w-4" />} onClick={() => navigate('/agenda')}>
              Abrir agenda completa
            </Button>
          </div>
        )}

        {tab === 'periodo' && (
          <div className="space-y-4">
            <PeriodControls />
            <DisplayControls />
          </div>
        )}

        {tab === 'dias' && <DaysControls />}

        {tab === 'layout' && (
          <div className="space-y-3">
            <FitStatus el={el} layout={layout} />
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Como mostrar os horários</p>
              <div role="radiogroup" aria-label="Layout" className="grid grid-cols-3 gap-2">
                {LAYOUTS.map((o) => (
                  <VisualOption key={o.value} active={st.layout === o.value} label={o.label} hint={o.hint} onClick={() => set({ layout: o.value })}>
                    <LayoutSketch kind={o.value} st={st} />
                  </VisualOption>
                ))}
              </div>
            </div>
            {st.layout !== 'grid' && (
              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Colunas</p>
                <Segmented
                  ariaLabel="Colunas"
                  size="sm"
                  value={st.columns}
                  onChange={(columns) => set({ columns })}
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 1, label: '1' },
                    { value: 2, label: '2' },
                    { value: 3, label: '3' },
                  ]}
                />
              </div>
            )}
            {st.layout !== 'list' && (
              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Estilo dos horários</p>
                <div role="radiogroup" aria-label="Estilo dos horários" className="grid grid-cols-3 gap-2">
                  {CHIP_STYLES.map((o) => (
                    <VisualOption key={o.value} active={st.chipStyle === o.value} label={o.label} onClick={() => set({ chipStyle: o.value })}>
                      <ChipSample st={st} kind={o.value} />
                    </VisualOption>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Cabeçalho do dia</p>
              <div className="grid grid-cols-2 gap-2">
                <Segmented
                  ariaLabel="Formato do cabeçalho"
                  size="sm"
                  value={st.headerFormat}
                  onChange={(headerFormat) => set({ headerFormat })}
                  options={[
                    { value: 'inline', label: 'Em linha' },
                    { value: 'stacked', label: 'Empilhado' },
                  ]}
                />
                <Segmented
                  ariaLabel="Nome do dia"
                  size="sm"
                  value={st.dayNameFormat}
                  onChange={(dayNameFormat) => set({ dayNameFormat })}
                  options={[
                    { value: 'long', label: 'Segunda' },
                    { value: 'short', label: 'Seg' },
                  ]}
                />
              </div>
            </div>
            <Segmented
              ariaLabel="Alinhamento"
              size="sm"
              value={st.align}
              onChange={(align) => set({ align })}
              options={[
                { value: 'left', label: 'À esquerda' },
                { value: 'center', label: 'Centralizado' },
              ]}
            />
            <Slider
              label="Tamanho máximo do texto"
              min={24}
              max={72}
              value={st.maxFontSize}
              format={(v) => `${v}px`}
              onChange={(maxFontSize) => set({ maxFontSize }, 'maxf')}
            />
            <div className="divide-y divide-black/5">
              <Toggle checked={st.uppercase} onChange={(uppercase) => set({ uppercase })} label="Nome do dia em maiúsculas" />
              <Toggle checked={st.onlyAvailable} onChange={(onlyAvailable) => set({ onlyAvailable })} label="Mostrar só horários disponíveis" />
              {st.layout === 'list' && (
                <Toggle checked={st.showStatusText} onChange={(showStatusText) => set({ showStatusText })} label="Escrever o status" description="08:00 — Disponível" />
              )}
              <Toggle checked={st.busyStrike} onChange={(busyStrike) => set({ busyStrike })} label="Riscar horários ocupados" />
              <Toggle checked={st.showLegend} onChange={(showLegend) => set({ showLegend })} label="Mostrar legenda" description="Verde: disponível · Vermelho: ocupado · Cinza: indisponível" />
            </div>
          </div>
        )}

        {tab === 'cores' && (
          <div className="space-y-1">
            <ColorField label="Disponível" value={st.colors.available} onChange={(available) => set({ colors: { ...st.colors, available } }, 'c-a')} />
            <ColorField label="Ocupado" value={st.colors.busy} onChange={(busy) => set({ colors: { ...st.colors, busy } }, 'c-b')} />
            <ColorField label="Indisponível" value={st.colors.unavailable} onChange={(unavailable) => set({ colors: { ...st.colors, unavailable } }, 'c-u')} />
            <ColorField label="Texto dos horários" value={st.textColor} extra={brandColors} onChange={(textColor) => set({ textColor }, 'c-t')} />
            <ColorField label="Nome dos dias" value={st.headerColor} extra={brandColors} onChange={(headerColor) => set({ headerColor }, 'c-h')} />
            <Toggle checked={st.dayCard.enabled} onChange={(enabled) => set({ dayCard: { ...st.dayCard, enabled } })} label="Cartão atrás de cada dia" />
            {st.dayCard.enabled && (
              <>
                <ColorField label="Cor do cartão" value={st.dayCard.fill} extra={brandColors} onChange={(fill) => set({ dayCard: { ...st.dayCard, fill } }, 'c-f')} />
                <Slider label="Opacidade do cartão" min={0.05} max={1} step={0.05} value={st.dayCard.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => set({ dayCard: { ...st.dayCard, opacity } }, 'c-o')} />
                <Slider label="Arredondamento" min={0} max={60} value={st.dayCard.radius} onChange={(radius) => set({ dayCard: { ...st.dayCard, radius } }, 'c-r')} />
              </>
            )}
          </div>
        )}

        {tab === 'fonte' && <CalendarFonts st={st} set={set} />}

        {tab === 'organizar' && (
          <div>
            <Slider label="Largura da caixa" min={300} max={1080} value={Math.round(el.width)} format={(v) => `${v}px`} onChange={(width) => updateElement(el.id, { width }, 'cw')} />
            <Slider label="Altura da caixa" min={200} max={1800} value={Math.round(el.height)} format={(v) => `${v}px`} onChange={(height) => updateElement(el.id, { height }, 'ch')} />
            <ArrangeTab el={el} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------- organização (visual) -------------------------- */

const LAYOUTS: Array<{ value: CalendarStyle['layout']; label: string; hint: string }> = [
  { value: 'chips', label: 'Etiquetas', hint: 'lado a lado' },
  { value: 'list', label: 'Lista', hint: 'um por linha' },
  { value: 'grid', label: 'Tabela', hint: 'dias em colunas' },
];

const CHIP_STYLES: Array<{ value: CalendarStyle['chipStyle']; label: string }> = [
  { value: 'filled', label: 'Preenchido' },
  { value: 'soft', label: 'Suave' },
  { value: 'outline', label: 'Contorno' },
];

function VisualOption({
  active,
  label,
  hint,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  hint?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cx(
        'focus-ring flex min-w-0 flex-col items-center gap-1 rounded-xl px-1.5 pt-2.5 pb-2 text-center ring-1 transition',
        active ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-black/10 hover:bg-gray-50 active:bg-gray-50',
      )}
    >
      <span className="flex h-11 w-full items-center justify-center" aria-hidden="true">
        {children}
      </span>
      <span className="text-[13px] leading-tight font-semibold">{label}</span>
      {hint && <span className="text-[11px] leading-tight text-gray-500">{hint}</span>}
    </button>
  );
}

/** Desenho em miniatura de cada organização (orienta a escolha). */
function LayoutSketch({ kind, st }: { kind: CalendarStyle['layout']; st: CalendarStyle }) {
  const a = st.colors.available;
  const b = st.colors.busy;
  const bar = <span className="block h-1.5 w-7 rounded-full bg-gray-400" />;
  if (kind === 'chips') {
    return (
      <span className="flex w-16 flex-col gap-1">
        {bar}
        <span className="flex flex-wrap gap-1">
          {[a, b, a, a, b, a].map((c, i) => (
            <span key={i} className="block h-2.5 w-4 rounded-full" style={{ background: c }} />
          ))}
        </span>
      </span>
    );
  }
  if (kind === 'list') {
    return (
      <span className="flex w-16 flex-col gap-1">
        {bar}
        {[a, b, a].map((c, i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="block h-2 w-2 rounded-full" style={{ background: c }} />
            <span className="block h-1.5 flex-1 rounded-full bg-gray-300" />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="grid w-16 grid-cols-3 gap-0.5">
      {[0, 1, 2].map((i) => (
        <span key={`h${i}`} className="block h-1.5 rounded-sm bg-gray-400" />
      ))}
      {[a, b, a, a, a, b, b, a, a].map((c, i) => (
        <span key={i} className="block h-2.5 rounded-sm" style={{ background: c }} />
      ))}
    </span>
  );
}

function ChipSample({ st, kind }: { st: CalendarStyle; kind: CalendarStyle['chipStyle'] }) {
  const c = st.colors.available;
  const look: CSSProperties =
    kind === 'filled'
      ? { background: c, color: readableOn(c) }
      : kind === 'soft'
        ? { background: withAlpha(c, 0.16), boxShadow: `inset 0 0 0 1.5px ${withAlpha(c, 0.5)}`, color: '#111827' }
        : { boxShadow: `inset 0 0 0 2px ${c}`, color: '#111827' };
  return (
    <span
      className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold"
      style={{ ...look, fontFamily: cssFamily(st.fontFamily) }}
    >
      {kind !== 'filled' && <span className="block h-2 w-2 rounded-full" style={{ background: c }} />}
      09:00
    </span>
  );
}

/** Situação da organização automática, com atalhos quando não cabe legível. */
function FitStatus({ el, layout }: { el: CalendarElement; layout: CalendarLayout }) {
  const { project, model, page, brand } = useEditorContext();
  const update = useEditor((s) => s.update);
  const setPage = useEditor((s) => s.setPage);
  const canSplit = !layout.fits && model.suggestedPages > 1 && project.pagination.mode !== 'auto';
  const canGrow = canGrowCalendar(project, el, page, brand);
  const grow = () => update((p) => applyFix(p, { type: 'grow-calendar', id: el.id }, page, brand));
  if (layout.fits) {
    return (
      <div className="rounded-xl bg-green-50 px-3 py-2 text-xs text-green-900">
        <p>
          Organização automática: texto de {layout.fontSize}px em {layout.columns} coluna{layout.columns === 1 ? '' : 's'}.
        </p>
        {canGrow && layout.fontSize < el.style.maxFontSize && (
          <button type="button" onClick={grow} className="mt-1 inline-flex items-center gap-1 font-semibold text-green-800 underline underline-offset-2">
            <Maximize2 className="h-3.5 w-3.5" />
            Aumentar a agenda até o espaço livre (letras maiores)
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950 ring-1 ring-amber-200">
      <p>
        {layout.squeezed
          ? `Para caber todos os horários nesta caixa, o texto ficou pequeno (${layout.fontSize}px; o ideal é a partir de ${MIN_FONT}px).`
          : 'A caixa da agenda está estreita demais para os horários.'}
      </p>
      {canSplit || canGrow ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {canSplit && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                update((p) => applyFix(p, { type: 'split' }, page, brand));
                setPage(0);
              }}
            >
              Dividir em {model.suggestedPages} Stories
            </Button>
          )}
          {canGrow && (
            <Button size="sm" icon={<Maximize2 className="h-4 w-4" />} onClick={grow}>
              Usar o espaço livre
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-1">Exiba menos dias (aba Dias) ou ative “Mostrar só horários disponíveis”.</p>
      )}
    </div>
  );
}

function CalendarFonts({ st, set }: { st: CalendarStyle; set: (patch: Partial<CalendarStyle>) => void }) {
  // Separar as fontes só mostra a escolha de cada parte: nada muda na arte até escolher.
  const [separate, setSeparate] = useState(st.fontFamily !== st.headerFontFamily);
  const [target, setTarget] = useState<'horarios' | 'dias'>('horarios');
  const editing = separate ? target : 'ambos';
  return (
    <div className="space-y-3">
      <Toggle
        checked={!separate}
        onChange={(on) => {
          setSeparate(!on);
          if (on && st.headerFontFamily !== st.fontFamily) set({ headerFontFamily: st.fontFamily });
        }}
        label="Mesma fonte nos dias e nos horários"
      />
      {separate && (
        <Segmented
          ariaLabel="Qual fonte mudar"
          size="sm"
          value={target}
          onChange={setTarget}
          options={[
            { value: 'horarios', label: 'Horários' },
            { value: 'dias', label: 'Nome dos dias' },
          ]}
        />
      )}
      {editing === 'dias' ? (
        <FontPicker label="Fonte do nome dos dias" value={st.headerFontFamily} sample="SEGUNDA-FEIRA" onChange={(headerFontFamily) => set({ headerFontFamily })} />
      ) : (
        <FontPicker
          label={editing === 'ambos' ? 'Fonte da agenda' : 'Fonte dos horários'}
          value={st.fontFamily}
          sample={editing === 'ambos' ? 'SEGUNDA · 08:00 09:30' : '08:00 · 09:30 · 14:00'}
          onChange={(fontFamily) => set(editing === 'ambos' ? { fontFamily, headerFontFamily: fontFamily } : { fontFamily })}
        />
      )}
    </div>
  );
}
