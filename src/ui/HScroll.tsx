import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(' ');
const mx = (...p: Array<string | false | null | undefined>) => twMerge(cx(...p));

/** Acompanha se uma faixa com rolagem horizontal está no começo e/ou no fim. */
export function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const atStart = el.scrollLeft <= 2;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdges((e) => (e.atStart === atStart && e.atEnd === atEnd ? e : { atStart, atEnd }));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    // itens que entram/saem (ex.: filtros) mudam a largura do conteúdo sem mudar a da faixa
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [update]);
  return { ref, update, ...edges };
}

const FADES = {
  white: { left: 'from-white', right: 'from-white' },
  app: { left: 'from-app', right: 'from-app' },
} as const;

/**
 * Faixa com rolagem lateral que funciona com dedo, mouse e teclado. Quando há mais
 * itens para os lados, esmaece a borda e mostra uma seta clicável; a rodinha do mouse
 * também rola a faixa. Com `wrapLg`, no computador os itens quebram linha em vez de rolar.
 */
export function HScroll({
  children,
  className,
  wrapperClassName,
  fade = 'white',
  wrapLg = false,
  role,
  ariaLabel,
}: {
  children: ReactNode;
  /** Classes da faixa (espaçamento entre itens, padding). */
  className?: string;
  /** Classes do contêiner externo (margens). */
  wrapperClassName?: string;
  /** Cor do fundo atrás da faixa, para o esmaecimento combinar. */
  fade?: keyof typeof FADES;
  wrapLg?: boolean;
  role?: string;
  ariaLabel?: string;
}) {
  const s = useScrollEdges<HTMLDivElement>();
  const ref = s.ref;

  // Rodinha vertical do mouse rola a faixa para os lados (sem isso, no PC, itens escondidos ficam inalcançáveis).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: 'smooth' });
  };
  const f = FADES[fade];

  return (
    <div className={mx('relative', wrapperClassName)}>
      <div
        ref={ref}
        onScroll={s.update}
        role={role}
        aria-label={ariaLabel}
        className={mx('scrollbar-none flex scroll-px-10 overflow-x-auto', wrapLg && 'lg:flex-wrap lg:overflow-x-visible', className)}
      >
        {children}
      </div>
      {!s.atStart && (
        <EdgeButton side="left" gradient={f.left} onClick={() => scrollBy(-1)} />
      )}
      {!s.atEnd && (
        <EdgeButton side="right" gradient={f.right} onClick={() => scrollBy(1)} />
      )}
    </div>
  );
}

function EdgeButton({ side, gradient, onClick }: { side: 'left' | 'right'; gradient: string; onClick: () => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={onClick}
      className={cx(
        // no toque a seta é só indicação (desliza-se a faixa); com mouse ela é clicável
        'pointer-events-none absolute top-0 bottom-0 z-[1] flex w-9 items-center text-gray-500 hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:pointer-events-auto',
        side === 'left' ? 'left-0 justify-start bg-linear-to-r pl-1' : 'right-0 justify-end bg-linear-to-l pr-1',
        gradient,
        'from-55%',
      )}
    >
      {side === 'left' ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
    </button>
  );
}
