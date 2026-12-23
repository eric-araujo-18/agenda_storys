/**
 * Foto de fundo opcional na criação do Story: a foto vale para qualquer
 * modelo e as cores são ajustadas para os horários continuarem legíveis.
 */
import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, X } from 'lucide-react';
import { photoBackground } from '../engine/legibility';
import type { Background } from '../engine/types';
import { importImageFile, useAssetImage } from '../store/assets';
import { toast } from '../store/ui';
import { Button, cx } from '../ui/controls';

export function CoverPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Background | null;
  onChange: (bg: Background | null) => void;
  /** Versão de uma linha (dentro da prévia do modelo). */
  compact?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const img = useAssetImage(value?.imageAssetId);

  const pick = async (file: File) => {
    setBusy(true);
    try {
      const r = await importImageFile(file);
      onChange(photoBackground(r.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível usar esta foto.', 'error');
    } finally {
      setBusy(false);
    }
  };
  const open = () => fileRef.current?.click();

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        aria-label="Escolher foto de fundo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void pick(f);
        }}
      />
      {value && compact ? (
        <div className="flex items-center gap-3 rounded-2xl bg-gray-50 p-2 ring-1 ring-black/5">
          <span className="block aspect-[9/16] w-10 shrink-0 overflow-hidden rounded-lg bg-gray-100 ring-1 ring-black/10">
            {img && <img src={img.src} alt="Foto de fundo escolhida" className="h-full w-full object-cover" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Sua foto está no fundo</p>
            <div className="flex gap-3 text-[13px] font-semibold">
              <button type="button" onClick={open} disabled={busy} className="focus-ring inline-flex min-h-8 items-center rounded px-1 text-brand-700">
                {busy ? 'Carregando…' : 'Trocar foto'}
              </button>
              <button type="button" onClick={() => onChange(null)} className="focus-ring inline-flex min-h-8 items-center rounded px-1 text-red-600">
                Remover
              </button>
            </div>
          </div>
        </div>
      ) : value ? (
        <div className="flex items-center gap-3">
          <span className="block aspect-[9/16] w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100 ring-1 ring-black/10">
            {img && <img src={img.src} alt="Foto de fundo escolhida" className="h-full w-full object-cover" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Foto de fundo</p>
            <p className="text-xs text-gray-500">Aplicada em todos os modelos, com película para os horários ficarem legíveis.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
            <Button size="sm" icon={<RefreshCw className="h-4 w-4" />} disabled={busy} onClick={open}>
              {busy ? 'Carregando…' : 'Trocar'}
            </Button>
            <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => onChange(null)}>
              Remover
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={open}
          disabled={busy}
          className={cx(
            'focus-ring flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/60 text-left transition hover:bg-brand-50 active:bg-brand-50',
            compact ? 'px-3 py-2' : 'px-4 py-3',
          )}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 ring-1 ring-brand-100">
            <ImagePlus className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-brand-800">{busy ? 'Carregando foto…' : 'Usar uma foto minha como fundo'}</span>
            <span className="block text-xs text-gray-600">Opcional. Funciona com qualquer modelo; dá para ajustar depois.</span>
          </span>
        </button>
      )}
    </div>
  );
}
