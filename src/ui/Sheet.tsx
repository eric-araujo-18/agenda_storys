import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button, cx } from './controls';

/** Campo de digitação: devolver o foco a ele reabriria o teclado do celular sem a pessoa pedir. */
function isTypingField(el: Element | null): boolean {
  return !!el && (el.matches('input, textarea, select') || (el as HTMLElement).isContentEditable);
}

/**
 * Leva o foco para dentro da janela ao abrir e o devolve a quem a abriu ao fechar.
 * Roda só quando a janela abre/fecha: se rodasse a cada atualização da tela, o foco
 * sairia do campo a cada letra digitada (no celular, o teclado fechava).
 */
export function useDialogFocus(open: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.activeElement as HTMLElement | null;
    const box = ref.current;
    // Um campo com foco automático (ou focado ao abrir) continua com o foco.
    if (box && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      // Só devolve o foco se ele ficou "perdido" (a janela sumiu com ele). Se já está em outro
      // lugar — por exemplo, no campo de outra janela que abriu no mesmo toque — fica onde está.
      const now = document.activeElement;
      const lost = !now || now === document.body || !now.isConnected;
      if (lost && prev?.isConnected && !isTypingField(prev)) prev.focus({ preventScroll: true });
    };
  }, [open, ref]);
}

/**
 * Painel deslizante: sobe da parte inferior no celular e vira uma janela
 * centralizada no computador.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg' | 'full';
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(open, ref, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" role="presentation">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        className={cx(
          'animate-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl outline-none lg:animate-pop lg:rounded-3xl',
          size === 'md' && 'lg:max-w-lg',
          size === 'lg' && 'lg:max-w-3xl',
          size === 'full' && 'h-[92dvh] lg:max-w-5xl',
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-gray-300 lg:hidden" />
        {title && (
          <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-2">
            <h2 className="line-clamp-2 min-w-0 text-lg leading-snug font-bold tracking-tight">{title}</h2>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="focus-ring -mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-black/5 active:bg-black/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        {/* pt-1: o contorno (anel) do primeiro botão da lista não fica cortado pela borda da rolagem */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-4">{children}</div>
        {footer && <div className="border-t border-black/5 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = 'Confirmar',
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <Button block onClick={onClose}>
            Cancelar
          </Button>
          <Button
            block
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {text && <p className="text-[15px] text-gray-600">{text}</p>}
    </Sheet>
  );
}
