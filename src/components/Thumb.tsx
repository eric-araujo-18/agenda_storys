/**
 * Miniaturas 9:16 renderizadas com o mesmo motor da exportação, usando os
 * dados reais da agenda. Geradas sob demanda (quando aparecem na tela).
 */
import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { renderThumbnail } from '../engine/export';
import type { Project } from '../engine/types';
import { getAgendaData, useAgenda } from '../store/agenda';
import { useBrand } from '../store/brand';
import { cx } from '../ui/controls';

const cache = new Map<string, string>();
let agendaVersion = 0;
useAgenda.subscribe(() => {
  agendaVersion++;
});

function remember(key: string, url: string) {
  cache.set(key, url);
  if (cache.size > 90) {
    const oldest = cache.keys().next().value as string;
    URL.revokeObjectURL(cache.get(oldest)!);
    cache.delete(oldest);
  }
}

function useVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return { ref, visible };
}

/** Miniatura de um projeto qualquer (inclusive temporário, como um modelo). */
export function StoryThumb({
  project,
  pageIndex = 0,
  className,
  scale = 0.25,
  alt,
}: {
  project: Project;
  pageIndex?: number;
  className?: string;
  scale?: number;
  alt: string;
}) {
  const brand = useBrand((s) => s.brand);
  useAgenda((s) => s.statuses);
  useAgenda((s) => s.weekly);
  useAgenda((s) => s.overrides);
  const { ref, visible } = useVisible<HTMLDivElement>();
  const key = JSON.stringify([
    project.design,
    project.period,
    project.display,
    project.excludedDates,
    project.pagination,
    pageIndex,
    scale,
    agendaVersion,
    brand,
  ]);
  const [state, setState] = useState<{ key: string; url?: string; error?: boolean }>({ key, url: cache.get(key) });

  useEffect(() => {
    if (!visible) return;
    const hit = cache.get(key);
    if (hit) {
      setState({ key, url: hit });
      return;
    }
    let alive = true;
    const ac = new AbortController();
    renderThumbnail(project, getAgendaData(), brand, pageIndex, scale, ac.signal)
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        remember(key, url);
        if (alive) setState({ key, url });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.warn('Miniatura falhou', err);
        if (alive) setState({ key, error: true });
      });
    return () => {
      alive = false;
      ac.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, visible]);

  const url = state.key === key ? state.url : (state.url ?? cache.get(key));
  return (
    <div ref={ref} className={cx('relative aspect-[9/16] overflow-hidden bg-gray-100', className)}>
      {url ? (
        <img src={url} alt={alt} className="h-full w-full object-cover" draggable={false} />
      ) : state.error ? (
        <div className="flex h-full items-center justify-center text-gray-400">
          <ImageOff className="h-6 w-6" />
        </div>
      ) : (
        <div className="h-full w-full animate-pulse bg-gradient-to-b from-gray-100 to-gray-200" />
      )}
    </div>
  );
}
