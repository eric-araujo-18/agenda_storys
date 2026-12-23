import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Star, Wand2 } from 'lucide-react';
import { canvasMeasure } from '../engine/measure';
import { buildStoryModel } from '../engine/model';
import { type Background, DEFAULT_DISPLAY, type DisplayOptions, type Project } from '../engine/types';
import type { Period } from '../lib/periods';
import { useAgendaData } from '../store/agenda';
import { useSettings } from '../store/settings';
import { Button, cx } from '../ui/controls';
import { Sheet } from '../ui/Sheet';
import { CoverPicker } from './CoverPicker';
import { StoryThumb } from './Thumb';
import { previewProject } from './storyActions';

export function FavoriteButton({ id, className }: { id: string; className?: string }) {
  const fav = useSettings((s) => s.favorites.includes(id));
  const toggle = useSettings((s) => s.toggleFavorite);
  return (
    <button
      type="button"
      aria-label={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
      aria-pressed={fav}
      onClick={(e) => {
        e.stopPropagation();
        toggle(id);
      }}
      title={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
      className={cx(
        'focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow ring-1 ring-black/5 backdrop-blur transition hover:bg-white hover:text-amber-500',
        className,
      )}
    >
      <Star className={cx('h-4.5 w-4.5', fav ? 'fill-amber-400 text-amber-500' : 'text-gray-500')} />
    </button>
  );
}

/** Quantos Stories o período vira com este modelo (todos os horários legíveis). */
function usePageCount(project: Project | null): number {
  const agenda = useAgendaData();
  return useMemo(() => (project ? buildStoryModel(project, agenda, canvasMeasure).pages.length : 1), [project, agenda]);
}

export function TemplateCard({
  id,
  name,
  period,
  display = DEFAULT_DISPLAY,
  cover = null,
  onOpen,
  badge,
}: {
  id: string;
  name: string;
  period: Period;
  display?: DisplayOptions;
  cover?: Background | null;
  onOpen: () => void;
  badge?: string;
}) {
  const p = previewProject(id, period, display, cover);
  const pages = usePageCount(p);
  if (!p) return null;
  return (
    <div className="group relative">
      <button type="button" onClick={onOpen} className="focus-ring block w-full rounded-2xl text-left" aria-label={`Visualizar modelo ${name}`} title={name}>
        <span className="relative block">
          <StoryThumb
            project={p}
            alt={`Modelo ${name}`}
            className="rounded-2xl shadow-sm ring-1 ring-black/5 transition group-hover:shadow-md group-hover:ring-brand-300"
          />
          {pages > 1 && (
            <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
              <Layers className="h-3 w-3" />
              {pages} Stories
            </span>
          )}
        </span>
        {/* nome inteiro em até duas linhas (cortar no meio escondia o nome dos modelos em cartões estreitos) */}
        <span className="mt-1.5 line-clamp-2 text-[13px] leading-tight font-semibold break-words">{name}</span>
      </button>
      {badge && (
        <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-amber-950 shadow">{badge}</span>
      )}
      <FavoriteButton id={id} className="absolute top-2 right-2" />
    </div>
  );
}

export function TemplatePreviewSheet({
  template,
  period,
  display = DEFAULT_DISPLAY,
  cover = null,
  onCoverChange,
  siblings,
  onNavigate,
  onClose,
  onUse,
}: {
  template: { id: string; name: string } | null;
  period: Period;
  display?: DisplayOptions;
  cover?: Background | null;
  /** Permite escolher a foto de fundo direto na prévia. */
  onCoverChange?: (bg: Background | null) => void;
  /** Modelos vizinhos (para passar de um para outro sem fechar a prévia). */
  siblings?: Array<{ id: string; name: string }>;
  onNavigate?: (t: { id: string; name: string }) => void;
  onClose: () => void;
  onUse: (id: string) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const p = template ? previewProject(template.id, period, display, cover) : null;
  const pages = usePageCount(p);
  useEffect(() => setPageIndex(0), [template?.id, pages]);

  const at = template && siblings ? siblings.findIndex((s) => s.id === template.id) : -1;
  const prev = at > 0 ? siblings![at - 1] : null;
  const next = at >= 0 && at < siblings!.length - 1 ? siblings![at + 1] : null;
  const page = Math.min(pageIndex, pages - 1);

  return (
    <Sheet
      open={!!template}
      onClose={onClose}
      title={template?.name}
      footer={
        <div className="flex gap-2">
          {/* mesma altura do botão ao lado (size lg = h-14) */}
          {template && <FavoriteButton id={template.id} className="h-14 w-14 shrink-0 rounded-2xl" />}
          <Button
            variant="primary"
            size="lg"
            block
            disabled={busy}
            icon={<Wand2 className="h-5 w-5" />}
            onClick={async () => {
              if (!template) return;
              setBusy(true);
              try {
                await onUse(template.id);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Criando…' : pages > 1 ? `Criar ${pages} Stories` : 'Usar este modelo'}
          </Button>
        </div>
      }
    >
      {p && (
        <div className="mx-auto w-full max-w-[340px]">
          <div className={cx('relative mx-auto max-w-[260px]', onNavigate ? 'w-[calc(100%-6rem)]' : 'w-full')}>
            <StoryThumb
              project={p}
              pageIndex={page}
              scale={0.5}
              alt={`Prévia do modelo ${template?.name}${pages > 1 ? `, Story ${page + 1} de ${pages}` : ''}`}
              className="rounded-2xl shadow-lg ring-1 ring-black/10"
            />
            {onNavigate && prev && (
              <button
                type="button"
                aria-label={`Modelo anterior: ${prev.name}`}
                onClick={() => onNavigate(prev)}
                title={`Modelo anterior: ${prev.name}`}
                className="focus-ring absolute top-1/2 -left-12 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-gray-700 shadow ring-1 ring-black/10 transition hover:bg-gray-50 hover:text-ink"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {onNavigate && next && (
              <button
                type="button"
                aria-label={`Próximo modelo: ${next.name}`}
                onClick={() => onNavigate(next)}
                title={`Próximo modelo: ${next.name}`}
                className="focus-ring absolute top-1/2 -right-12 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-gray-700 shadow ring-1 ring-black/10 transition hover:bg-gray-50 hover:text-ink"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {pages > 1 && (
            <div className="mt-3">
              <p className="text-center text-xs text-gray-600">
                Para todos os horários ficarem legíveis, este período vira <b>{pages} Stories</b>:
              </p>
              <div role="tablist" aria-label="Stories gerados" className="mt-2 flex justify-center gap-2 overflow-x-auto pb-1">
                {Array.from({ length: pages }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    role="tab"
                    aria-selected={i === page}
                    aria-label={`Ver Story ${i + 1} de ${pages}`}
                    onClick={() => setPageIndex(i)}
                    className={cx('focus-ring w-12 shrink-0 rounded-lg', i === page && 'ring-2 ring-brand-600 ring-offset-2')}
                  >
                    <StoryThumb project={p} pageIndex={i} alt="" className="rounded-lg ring-1 ring-black/10" />
                    <span className="mt-0.5 block text-center text-[10px] font-semibold text-gray-600">{i + 1}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {onCoverChange && (
            <div className="mt-4">
              <CoverPicker compact value={cover} onChange={onCoverChange} />
            </div>
          )}
          <p className="mt-3 text-center text-xs text-gray-500">
            Prévia com os horários reais da sua agenda. Tudo é editável depois: textos, cores, fundo e datas.
          </p>
        </div>
      )}
    </Sheet>
  );
}
