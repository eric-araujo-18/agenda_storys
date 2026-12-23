import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Maximize2, PenLine } from 'lucide-react';
import { useEditor } from '../store';
import { ArrangeTab, Tabs, useBrandColors, useTab } from '../common';
import { useEditorContext } from '../context';
import { fontInfo } from '../../engine/fonts';
import { FontPicker } from '../../components/FontPicker';
import { measureTextElement } from '../../engine/measure';
import { renderedText } from '../../engine/model';
import type { TextElement } from '../../engine/types';
import { suggestTitles } from '../../lib/periods';
import { countStatuses } from '../../lib/schedule';
import { BRAND_TOKENS } from '../../lib/brand';
import { Button, ColorField, Segmented, Slider, Toggle, cx } from '../../ui/controls';
import { HScroll } from '../../ui/HScroll';
import { useIsDesktop } from '../../ui/useMediaQuery';

const TABS = [
  { id: 'texto', label: 'Texto' },
  { id: 'fonte', label: 'Fonte' },
  { id: 'cor', label: 'Cor' },
  { id: 'estilo', label: 'Estilo' },
  { id: 'efeitos', label: 'Efeitos' },
  { id: 'organizar', label: 'Organizar' },
];

export const TOKENS = [{ token: '{periodo}', label: 'Período' }, { token: '{mes}', label: 'Mês' }, ...BRAND_TOKENS];

export function TokenButtons({ onInsert, keepFocus }: { onInsert: (token: string) => void; keepFocus?: boolean }) {
  return (
    <HScroll wrapLg wrapperClassName="-mx-4" className="gap-1.5 px-4 pb-1">
      {TOKENS.map((t) => (
        <button
          key={t.token}
          type="button"
          // keepFocus: o campo de texto continua com o foco (no celular, o teclado não fecha e reabre)
          onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
          onClick={() => onInsert(t.token)}
          className="h-8 shrink-0 rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 active:bg-brand-100"
        >
          + {t.label}
        </button>
      ))}
    </HScroll>
  );
}

export function TextPanel({ el }: { el: TextElement }) {
  const [tab, setTab] = useTab(TABS);
  const desktop = useIsDesktop();
  const { updateElement, editText } = useEditor.getState();
  const { project, model, ctx } = useEditorContext();
  const brandColors = useBrandColors();
  const set = (patch: Partial<TextElement>, key?: string) => updateElement(el.id, patch, key);
  const shown = renderedText(el, ctx);
  const m = shown ? measureTextElement(el, shown) : null;

  return (
    <div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <div className="pt-3">
        {tab === 'texto' && (
          <div className="space-y-3">
            {desktop ? (
              <div className="relative">
                <textarea
                  aria-label="Conteúdo do texto"
                  value={el.text}
                  rows={2}
                  onChange={(e) => set({ text: e.target.value }, 'text')}
                  className="w-full resize-none rounded-xl bg-white p-3 pr-11 text-[16px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="button"
                  aria-label="Editar em tela cheia"
                  onClick={() => editText(el.id)}
                  className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-black/5 active:bg-black/5"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              // No celular, digitar aqui embaixo deixaria o campo atrás do teclado: a edição abre no topo da tela.
              <button
                type="button"
                aria-label="Conteúdo do texto"
                aria-haspopup="dialog"
                onClick={() => editText(el.id)}
                className="focus-ring flex w-full items-start gap-3 rounded-xl bg-white p-3 text-left ring-1 ring-black/10 hover:bg-gray-50 active:bg-gray-50"
              >
                <span className={cx('line-clamp-3 min-w-0 flex-1 text-[16px] break-words whitespace-pre-line', !el.text && 'text-gray-400')}>
                  {el.text || 'Toque para escrever'}
                </span>
                <span className="flex shrink-0 items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-700">
                  <PenLine className="h-3.5 w-3.5" /> Escrever
                </span>
              </button>
            )}
            {el.role === 'period' && !project.display.showPeriod && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Este texto está oculto porque “Mostrar período geral” está desligado (aba Datas).
              </p>
            )}
            {shown === null && el.role !== 'period' && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Este texto fica oculto porque os campos usados estão vazios. Preencha-os em Identidade visual.
              </p>
            )}
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Campos automáticos</p>
              <TokenButtons onInsert={(t) => set({ text: `${el.text}${el.text && !el.text.endsWith(' ') ? ' ' : ''}${t}` })} />
            </div>
            {(el.role === 'title' || el.role === 'custom') && (
              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Sugestões</p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestTitles(project.period, countStatuses(model.periodDays)).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => set({ text: t })}
                      className="h-9 rounded-full bg-gray-50 px-3 text-xs font-bold ring-1 ring-black/10 hover:bg-gray-100 active:bg-gray-100"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'fonte' && (
          <div className="space-y-3">
            <FontPicker
              label="Fonte"
              value={el.fontFamily}
              sample={(shown ?? el.text).split('\n')[0].slice(0, 40) || undefined}
              onChange={(fontFamily) => set({ fontFamily })}
            />
            <Slider
              label="Tamanho"
              min={14}
              max={240}
              value={Math.round(el.fontSize)}
              format={(v) => `${v}px${m && m.fontSize !== el.fontSize ? ` (ajustado: ${m.fontSize}px)` : ''}`}
              onChange={(v) => set({ fontSize: v, fitHeight: el.fitHeight ? Math.round((el.fitHeight * v) / el.fontSize) : undefined }, 'size')}
            />
            <div className="flex gap-2">
              <Button
                block
                variant={el.bold ? 'soft' : 'secondary'}
                disabled={!fontInfo(el.fontFamily).bold}
                icon={<Bold className="h-4 w-4" />}
                onClick={() => set({ bold: !el.bold })}
              >
                Negrito
              </Button>
              <Button
                block
                variant={el.italic ? 'soft' : 'secondary'}
                disabled={!fontInfo(el.fontFamily).italic}
                icon={<Italic className="h-4 w-4" />}
                onClick={() => set({ italic: !el.italic })}
              >
                Itálico
              </Button>
            </div>
            {(!fontInfo(el.fontFamily).bold || !fontInfo(el.fontFamily).italic) && (
              <p className="text-xs text-gray-500">Esta fonte não possui {!fontInfo(el.fontFamily).bold ? 'negrito' : 'itálico'} próprio.</p>
            )}
          </div>
        )}

        {tab === 'cor' && (
          <div className="space-y-2">
            <ColorField label="Cor do texto" value={el.fill} extra={brandColors} onChange={(fill) => set({ fill }, 'fill')} />
          </div>
        )}

        {tab === 'estilo' && (
          <div className="space-y-3">
            <Segmented
              ariaLabel="Alinhamento"
              value={el.align}
              onChange={(align) => set({ align })}
              options={[
                { value: 'left', label: '', icon: <AlignLeft className="h-4.5 w-4.5" aria-label="Esquerda" /> },
                { value: 'center', label: '', icon: <AlignCenter className="h-4.5 w-4.5" aria-label="Centro" /> },
                { value: 'right', label: '', icon: <AlignRight className="h-4.5 w-4.5" aria-label="Direita" /> },
              ]}
            />
            <Segmented
              ariaLabel="Maiúsculas"
              value={el.textCase}
              onChange={(textCase) => set({ textCase })}
              options={[
                { value: 'none', label: 'Normal' },
                { value: 'upper', label: 'MAIÚSC.' },
                { value: 'lower', label: 'minúsc.' },
              ]}
            />
            <Slider label="Espaçamento entre letras" min={-4} max={30} step={0.5} value={el.letterSpacing} onChange={(v) => set({ letterSpacing: v }, 'ls')} />
            <Slider label="Altura da linha" min={0.8} max={2} step={0.05} value={el.lineHeight} format={(v) => v.toFixed(2)} onChange={(v) => set({ lineHeight: v }, 'lh')} />
            <Slider label="Largura da caixa" min={120} max={1080} value={Math.round(el.width)} format={(v) => `${v}px`} onChange={(v) => set({ width: v }, 'w')} />
            <Toggle
              checked={!!el.fitHeight}
              onChange={(on) => set({ fitHeight: on ? Math.round(m?.height ?? el.fontSize * el.lineHeight) : undefined })}
              label="Ajustar ao espaço"
              description="Reduz a fonte automaticamente se o texto ficar maior que o espaço"
            />
            {el.fitHeight && (
              <Slider label="Altura máxima" min={30} max={900} value={Math.round(el.fitHeight)} format={(v) => `${v}px`} onChange={(v) => set({ fitHeight: v }, 'fit')} />
            )}
          </div>
        )}

        {tab === 'efeitos' && (
          <div className="space-y-2 divide-y divide-black/5">
            <div>
              <Toggle checked={el.shadow.enabled} onChange={(enabled) => set({ shadow: { ...el.shadow, enabled } })} label="Sombra" />
              {el.shadow.enabled && (
                <div className="pb-2">
                  <ColorField label="Cor da sombra" value={el.shadow.color} onChange={(color) => set({ shadow: { ...el.shadow, color } }, 'sh-c')} />
                  <Slider label="Desfoque" min={0} max={60} value={el.shadow.blur} onChange={(blur) => set({ shadow: { ...el.shadow, blur } }, 'sh-b')} />
                  <Slider label="Distância" min={-30} max={30} value={el.shadow.offsetY} onChange={(offsetY) => set({ shadow: { ...el.shadow, offsetY } }, 'sh-y')} />
                  <Slider label="Intensidade" min={0.1} max={1} step={0.05} value={el.shadow.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => set({ shadow: { ...el.shadow, opacity } }, 'sh-o')} />
                </div>
              )}
            </div>
            <div>
              <Toggle checked={el.stroke.enabled} onChange={(enabled) => set({ stroke: { ...el.stroke, enabled } })} label="Contorno" />
              {el.stroke.enabled && (
                <div className="pb-2">
                  <ColorField label="Cor do contorno" value={el.stroke.color} extra={brandColors} onChange={(color) => set({ stroke: { ...el.stroke, color } }, 'st-c')} />
                  <Slider label="Espessura" min={1} max={20} step={0.5} value={el.stroke.width} onChange={(width) => set({ stroke: { ...el.stroke, width } }, 'st-w')} />
                </div>
              )}
            </div>
            <div>
              <Toggle
                checked={el.background.enabled}
                onChange={(enabled) => set({ background: { ...el.background, enabled } })}
                label="Fundo do texto"
                description="Caixa atrás do texto para destacar"
              />
              {el.background.enabled && (
                <div className="pb-2">
                  <ColorField label="Cor da caixa" value={el.background.color} extra={brandColors} onChange={(color) => set({ background: { ...el.background, color } }, 'bg-c')} />
                  <Slider label="Opacidade" min={0.1} max={1} step={0.05} value={el.background.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => set({ background: { ...el.background, opacity } }, 'bg-o')} />
                  <Slider label="Margem interna" min={0} max={80} value={el.background.padding} onChange={(padding) => set({ background: { ...el.background, padding } }, 'bg-p')} />
                  <Slider label="Arredondamento" min={0} max={80} value={el.background.radius} onChange={(radius) => set({ background: { ...el.background, radius } }, 'bg-r')} />
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'organizar' && <ArrangeTab el={el} />}
      </div>
    </div>
  );
}
