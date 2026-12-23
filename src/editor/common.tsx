import { type ReactNode, useEffect, useRef } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useEditor } from './store';
import { useEditorContext } from './context';
import { elementSize } from '../engine/checks';
import { type StoryElement, SAFE_SIDE, STORY_H, STORY_W } from '../engine/types';
import { Slider, cx } from '../ui/controls';
import { HScroll } from '../ui/HScroll';
import { useBrand } from '../store/brand';

export function Tabs({ tabs, value, onChange }: { tabs: Array<{ id: string; label: string }>; value: string; onChange: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  // A aba ativa nunca fica cortada na borda (ex.: painel reaberto direto em "Posição").
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);
  return (
    <div ref={box}>
      {/* No celular: faixa com rolagem lateral. No computador: todas as abas à vista, quebrando linha (nada escondido atrás da seta). */}
      <HScroll role="tablist" wrapLg wrapperClassName="-mx-4 border-b border-black/5" className="gap-1 px-3 lg:gap-1.5 lg:px-4 lg:py-2.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === value}
            onClick={() => onChange(t.id)}
            className={cx(
              'relative h-11 shrink-0 px-3 text-sm font-semibold whitespace-nowrap transition lg:h-8 lg:rounded-full',
              t.id === value ? 'text-brand-700 lg:bg-brand-100' : 'text-gray-500 hover:text-ink lg:hover:bg-gray-100',
            )}
          >
            {t.label}
            {t.id === value && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-600 lg:hidden" />}
          </button>
        ))}
      </HScroll>
    </div>
  );
}

export function useTab(tabs: Array<{ id: string }>): [string, (id: string) => void] {
  const tab = useEditor((s) => s.tab);
  const setTab = useEditor((s) => s.setTab);
  const current = tab && tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
  return [current, setTab];
}

export function ToolButton({
  icon,
  label,
  onClick,
  active,
  danger,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cx(
        'focus-ring flex min-h-16 flex-col items-center justify-start gap-1 rounded-2xl px-1.5 pt-3 pb-2 text-center text-[11px] font-semibold transition disabled:opacity-35',
        active
          ? 'bg-brand-100 text-brand-800'
          : danger
            ? 'bg-red-50 text-red-700 hover:bg-red-100'
            : 'bg-gray-50 text-gray-700 hover:bg-gray-100 active:bg-gray-200',
      )}
    >
      {icon}
      <span className="leading-tight">{label}</span>
    </button>
  );
}

export function useBrandColors(): string[] {
  const c = useBrand((s) => s.brand.colors);
  return [c.primary, c.secondary, c.text];
}

/** Ações comuns: duplicar, excluir, bloquear, camadas, alinhamento e rotação. */
export function ArrangeTab({ el }: { el: StoryElement }) {
  const { duplicateElement, removeElement, updateElement, moveLayer } = useEditor.getState();
  const { project, page, brand } = useEditorContext();
  const size = elementSize(el, project, page, brand);
  const r = (el.rotation * Math.PI) / 180;
  const halfW = (Math.abs(size.w * Math.cos(r)) + Math.abs(size.h * Math.sin(r))) / 2;
  const halfH = (Math.abs(size.w * Math.sin(r)) + Math.abs(size.h * Math.cos(r))) / 2;
  const set = (patch: Partial<StoryElement>) => updateElement(el.id, patch);

  return (
    <div className="space-y-4 pt-3">
      <div className="grid grid-cols-4 gap-2">
        <ToolButton icon={<Copy className="h-5 w-5" />} label="Duplicar" onClick={() => duplicateElement(el.id)} />
        <ToolButton
          icon={el.locked ? <LockOpen className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          label={el.locked ? 'Desbloquear' : 'Bloquear'}
          active={el.locked}
          onClick={() => set({ locked: !el.locked })}
        />
        <ToolButton
          icon={el.hidden ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
          label={el.hidden ? 'Mostrar' : 'Ocultar'}
          onClick={() => set({ hidden: !el.hidden })}
        />
        <ToolButton icon={<Trash2 className="h-5 w-5" />} label="Excluir" danger onClick={() => removeElement(el.id)} />
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Camada</p>
        <div className="grid grid-cols-4 gap-2">
          <ToolButton icon={<ArrowUpToLine className="h-5 w-5" />} label="Para frente" onClick={() => moveLayer(el.id, 'top')} />
          <ToolButton icon={<ChevronUp className="h-5 w-5" />} label="Avançar" onClick={() => moveLayer(el.id, 'up')} />
          <ToolButton icon={<ChevronDown className="h-5 w-5" />} label="Recuar" onClick={() => moveLayer(el.id, 'down')} />
          <ToolButton icon={<ArrowDownToLine className="h-5 w-5" />} label="Para trás" onClick={() => moveLayer(el.id, 'bottom')} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Alinhar na arte</p>
        <div className="grid grid-cols-4 gap-2">
          <ToolButton icon={<AlignCenterVertical className="h-5 w-5" />} label="Centralizar" disabled={el.locked} onClick={() => set({ x: STORY_W / 2 })} />
          <ToolButton icon={<AlignCenterHorizontal className="h-5 w-5" />} label="Meio vertical" disabled={el.locked} onClick={() => set({ y: STORY_H / 2 })} />
          <ToolButton icon={<span className="text-base font-black">⇤</span>} label="Esquerda" disabled={el.locked} onClick={() => set({ x: SAFE_SIDE + halfW })} />
          <ToolButton icon={<span className="text-base font-black">⇥</span>} label="Direita" disabled={el.locked} onClick={() => set({ x: STORY_W - SAFE_SIDE - halfW })} />
        </div>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Slider
            label="Rotação"
            min={-180}
            max={180}
            value={Math.round(el.rotation)}
            format={(v) => `${v}°`}
            onChange={(v) => updateElement(el.id, { rotation: v }, 'rotation')}
          />
        </div>
        <button
          type="button"
          aria-label="Zerar rotação"
          onClick={() => set({ rotation: 0 })}
          title="Zerar rotação"
          className="focus-ring mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 hover:bg-gray-100 active:bg-gray-200"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <Slider
        label="Transparência"
        min={0.05}
        max={1}
        step={0.01}
        value={el.opacity}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(v) => updateElement(el.id, { opacity: v }, 'opacity')}
      />
      <p className="text-xs text-gray-500">
        Posição: {Math.round(el.x - halfW)}, {Math.round(el.y - halfH)} px · Tamanho: {Math.round(halfW * 2)} × {Math.round(halfH * 2)} px
      </p>
    </div>
  );
}
