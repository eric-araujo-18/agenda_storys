import { useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useEditor } from '../store';
import { ArrangeTab, Tabs, useBrandColors, useTab } from '../common';
import { useEditorContext } from '../context';
import { DisplayControls, DaysControls, PeriodControls } from './PeriodPanel';
import { FONTS } from '../../engine/fonts';
import { layoutCalendar } from '../../engine/calendarLayout';
import { canvasMeasure } from '../../engine/measure';
import type { CalendarElement, CalendarStyle } from '../../engine/types';
import { getDayInfo } from '../../lib/schedule';
import { useAgenda, useAgendaData } from '../../store/agenda';
import { DayCard } from '../../components/SlotGrid';
import { Button, ColorField, Segmented, Slider, Toggle, cx, inputClass } from '../../ui/controls';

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
            <div className={cx('rounded-xl px-3 py-2 text-xs', layout.fits ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-900')}>
              {layout.fits
                ? `Organização automática: texto de ${layout.fontSize}px em ${layout.columns} coluna${layout.columns === 1 ? '' : 's'}.`
                : 'Os horários não cabem legíveis nesta caixa. Aumente a caixa, use o layout Tabela, exiba menos dias ou divida em vários Stories.'}
            </div>
            <Segmented
              ariaLabel="Layout"
              value={st.layout}
              onChange={(layout) => set({ layout })}
              options={[
                { value: 'chips', label: 'Etiquetas' },
                { value: 'list', label: 'Lista' },
                { value: 'grid', label: 'Tabela' },
              ]}
            />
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
                <Segmented
                  ariaLabel="Estilo dos horários"
                  size="sm"
                  value={st.chipStyle}
                  onChange={(chipStyle) => set({ chipStyle })}
                  options={[
                    { value: 'filled', label: 'Preenchido' },
                    { value: 'soft', label: 'Suave' },
                    { value: 'outline', label: 'Contorno' },
                  ]}
                />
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

        {tab === 'fonte' && (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-gray-600">Fonte dos horários</span>
              <select className={inputClass} value={st.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })} style={{ fontFamily: `"${st.fontFamily}"` }}>
                {FONTS.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-gray-600">Fonte dos dias</span>
              <select className={inputClass} value={st.headerFontFamily} onChange={(e) => set({ headerFontFamily: e.target.value })} style={{ fontFamily: `"${st.headerFontFamily}"` }}>
                {FONTS.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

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
