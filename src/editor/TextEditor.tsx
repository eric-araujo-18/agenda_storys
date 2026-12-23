import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useEditor } from './store';
import { TokenButtons } from './panels/TextPanel';
import { NEW_TEXT } from '../engine/factory';
import { cssFamily, effectiveBold } from '../engine/fonts';
import type { TextElement } from '../engine/types';
import { contrastRatio, parseColor } from '../lib/color';
import { Sheet, useDialogFocus } from '../ui/Sheet';
import { Button } from '../ui/controls';
import { useIsDesktop } from '../ui/useMediaQuery';

const FIELD_DARK = '#26213a';
const FIELD_LIGHT = '#f6f4fa';

/** O campo mostra o texto como ele sai na arte: fonte, estilo, maiúsculas, alinhamento e cor. */
function fieldStyle(el: TextElement): CSSProperties {
  const color = parseColor(el.fill);
  const onDark = contrastRatio(color, parseColor(FIELD_DARK)) > contrastRatio(color, parseColor(FIELD_LIGHT));
  return {
    fontFamily: cssFamily(el.fontFamily),
    fontWeight: effectiveBold(el.fontFamily, el.bold) ? 700 : 400,
    fontStyle: el.italic ? 'italic' : 'normal',
    textTransform: el.textCase === 'upper' ? 'uppercase' : el.textCase === 'lower' ? 'lowercase' : 'none',
    textAlign: el.align,
    color: el.fill,
    backgroundColor: onDark ? FIELD_DARK : FIELD_LIGHT,
  };
}

/**
 * Escrever um texto da arte. No computador é uma janela; no celular, um painel preso
 * ao topo da tela: o teclado ocupa a parte de baixo e nunca cobre o campo nem o
 * "Concluído", e a arte continua visível atrás enquanto se digita.
 */
export function TextEditor() {
  const el = useEditor((s) => s.project?.design.elements.find((e) => e.id === s.editingTextId));
  const desktop = useIsDesktop();
  if (el?.type !== 'text') return null;
  return <OpenTextEditor key={el.id} el={el} desktop={desktop} />;
}

function OpenTextEditor({ el, desktop }: { el: TextElement; desktop: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const close = () => useEditor.getState().editText(null);
  const setText = (text: string) => useEditor.getState().updateElement(el.id, { text }, 'text');

  // Foca ainda dentro do toque que abriu a edição: é o que faz o teclado do celular abrir.
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    // Texto de exemplo de um texto novo: já vem selecionado, digitar substitui.
    if (ta.value === NEW_TEXT) ta.select();
    else ta.setSelectionRange(ta.value.length, ta.value.length);
  }, []);

  const insert = (token: string) => {
    const ta = ref.current;
    const start = ta?.selectionStart ?? el.text.length;
    const end = ta?.selectionEnd ?? el.text.length;
    setText(el.text.slice(0, start) + token + el.text.slice(end));
    requestAnimationFrame(() => {
      ta?.focus({ preventScroll: true });
      ta?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const body = (
    <>
      <textarea
        ref={ref}
        aria-label="Texto"
        value={el.text}
        rows={3}
        placeholder="Escreva aqui"
        onChange={(e) => setText(e.target.value)}
        className="block max-h-[30dvh] min-h-24 w-full resize-none rounded-2xl p-4 text-lg leading-snug ring-1 ring-black/10 outline-none [field-sizing:content] placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500"
        style={fieldStyle(el)}
      />
      <p className="mt-3 mb-1.5 text-xs font-semibold text-gray-500">Inserir dado automático</p>
      <TokenButtons onInsert={insert} keepFocus />
    </>
  );

  if (desktop) {
    return (
      <Sheet
        open
        onClose={close}
        title="Editar texto"
        footer={
          <Button variant="primary" block onClick={close}>
            Concluído
          </Button>
        }
      >
        {/* respiro para a borda de foco do campo não ser cortada pela rolagem da janela */}
        <div className="pt-1">{body}</div>
        <p className="mt-2 text-xs text-gray-500">Campos como {'{periodo}'} e {'{instagram}'} são preenchidos com seus dados reais na arte.</p>
      </Sheet>
    );
  }
  return <TopSheet onClose={close}>{body}</TopSheet>;
}

function TopSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(true, ref, onClose);
  return createPortal(
    <div className="fixed inset-0 z-50" role="presentation">
      <div className="animate-fade absolute inset-0 bg-ink/40" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Editar texto"
        tabIndex={-1}
        className="animate-drop pt-safe absolute inset-x-0 top-0 rounded-b-3xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center gap-2 px-4 pt-2.5 pb-2">
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold">Editar texto</h2>
          <Button size="sm" variant="primary" icon={<Check className="h-4 w-4" />} onClick={onClose}>
            Concluído
          </Button>
        </div>
        <div className="px-4 pb-4">{children}</div>
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-gray-300" />
      </div>
    </div>,
    document.body,
  );
}
