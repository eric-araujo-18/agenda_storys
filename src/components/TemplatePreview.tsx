import { useState } from 'react';
import { Star, Wand2 } from 'lucide-react';
import { DEFAULT_DISPLAY, type DisplayOptions } from '../engine/types';
import type { Period } from '../lib/periods';
import { useSettings } from '../store/settings';
import { Button, cx } from '../ui/controls';
import { Sheet } from '../ui/Sheet';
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
      className={cx(
        'focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow ring-1 ring-black/5 backdrop-blur',
        className,
      )}
    >
      <Star className={cx('h-4.5 w-4.5', fav ? 'fill-amber-400 text-amber-500' : 'text-gray-500')} />
    </button>
  );
}

export function TemplateCard({
  id,
  name,
  period,
  display = DEFAULT_DISPLAY,
  onOpen,
  badge,
}: {
  id: string;
  name: string;
  period: Period;
  display?: DisplayOptions;
  onOpen: () => void;
  badge?: string;
}) {
  const p = previewProject(id, period, display);
  if (!p) return null;
  return (
    <div className="relative">
      <button type="button" onClick={onOpen} className="focus-ring block w-full text-left" aria-label={`Visualizar modelo ${name}`}>
        <StoryThumb project={p} alt={`Modelo ${name}`} className="rounded-2xl shadow-sm ring-1 ring-black/5" />
        <span className="mt-1.5 block truncate text-[13px] font-semibold">{name}</span>
      </button>
      {badge && (
        <span className="absolute top-2 left-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-amber-950 shadow">{badge}</span>
      )}
      <FavoriteButton id={id} className="absolute top-2 right-2" />
    </div>
  );
}

export function TemplatePreviewSheet({
  template,
  period,
  display = DEFAULT_DISPLAY,
  onClose,
  onUse,
}: {
  template: { id: string; name: string } | null;
  period: Period;
  display?: DisplayOptions;
  onClose: () => void;
  onUse: (id: string) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const p = template ? previewProject(template.id, period, display) : null;
  return (
    <Sheet
      open={!!template}
      onClose={onClose}
      title={template?.name}
      footer={
        <div className="flex gap-2">
          {template && <FavoriteButton id={template.id} className="h-12 w-12 shrink-0 rounded-xl" />}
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
            {busy ? 'Criando…' : 'Usar este modelo'}
          </Button>
        </div>
      }
    >
      {p && (
        <div className="mx-auto w-full max-w-[300px]">
          <StoryThumb project={p} scale={0.5} alt={`Prévia do modelo ${template?.name}`} className="rounded-2xl shadow-lg ring-1 ring-black/10" />
          <p className="mt-3 text-center text-xs text-gray-500">
            Prévia com os horários reais da sua agenda. Tudo é editável depois: textos, cores, fundo e datas.
          </p>
        </div>
      )}
    </Sheet>
  );
}
