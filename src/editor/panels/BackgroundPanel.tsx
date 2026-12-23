import { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Shuffle, Sparkles, Trash2 } from 'lucide-react';
import { useEditor } from '../store';
import { Tabs, useBrandColors, useTab } from '../common';
import { BACKGROUND_CATEGORIES, BACKGROUND_PRESETS, type BackgroundCategory } from '../../engine/backgrounds/library';
import { getPattern, PATTERNS } from '../../engine/backgrounds/patterns';
import { renderBackground } from '../../engine/backgrounds/render';
import type { Background } from '../../engine/types';
import { makeLegible, PHOTO_OVERLAY } from '../../engine/legibility';
import { backgroundSample } from '../../components/storyActions';
import { getLoadedImage, importImageFile } from '../../store/assets';
import { toast } from '../../store/ui';
import { deepClone } from '../../lib/id';
import { suggestThemes } from '../../lib/periods';
import { todayKey } from '../../lib/dates';
import { Button, Chip, ColorField, Segmented, Slider, cx } from '../../ui/controls';
import { HScroll } from '../../ui/HScroll';

const TABS = [
  { id: 'biblioteca', label: 'Biblioteca' },
  { id: 'cor', label: 'Cor e padrão' },
  { id: 'foto', label: 'Foto' },
  { id: 'ajustes', label: 'Ajustes' },
];

/* Miniaturas de fundos: geradas sob demanda, uma por vez. */
const swatchCache = new Map<string, string>();
let swatchQueue: Promise<unknown> = Promise.resolve();

function BgSwatch({ bg, label, active, onClick }: { bg: Background; label: string; active: boolean; onClick: () => void }) {
  const key = JSON.stringify(bg);
  const [url, setUrl] = useState(swatchCache.get(key));
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (url) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      swatchQueue = swatchQueue.then(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
              try {
                const c = renderBackground(bg, { getImage: getLoadedImage }, 0.12);
                const u = c.toDataURL('image/jpeg', 0.75);
                c.width = 0;
                swatchCache.set(key, u);
                if (alive) setUrl(u);
              } catch {
                /* ignora */
              }
              resolve();
            });
          }),
      );
    });
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [key, url, bg]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={`Fundo ${label}`}
      aria-pressed={active}
      title={label}
      className={cx('focus-ring group block w-full rounded-xl text-left', active && 'ring-2 ring-brand-600 ring-offset-2')}
    >
      <span className="block aspect-[9/16] overflow-hidden rounded-xl bg-gray-100 ring-1 ring-black/10 transition group-hover:ring-brand-300">
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full animate-pulse bg-gray-200" />}
      </span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-tight font-semibold break-words text-gray-600">{label}</span>
    </button>
  );
}

export function BackgroundPanel({ bg }: { bg: Background }) {
  const [tab, setTab] = useTab(TABS);
  const update = useEditor((s) => s.update);
  const brandColors = useBrandColors();
  const [category, setCategory] = useState<BackgroundCategory | 'Sugeridos'>('Sugeridos');
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Background>, key?: string) =>
    update((p) => ({ ...p, design: { ...p.design, background: { ...p.design.background, ...patch } } }), key ? `bg:${key}` : undefined);

  const themes = suggestThemes(todayKey()).map((s) => s.theme);
  const presets =
    category === 'Sugeridos'
      ? BACKGROUND_PRESETS.filter((p) => p.themes?.some((t) => themes.includes(t)))
      : BACKGROUND_PRESETS.filter((p) => p.category === category);
  const currentKey = JSON.stringify({ ...bg, filters: undefined, overlay: undefined, opacity: undefined });

  /** Troca o fundo e, se algum texto ou horário ficar difícil de ler, ajusta as cores (com Desfazer). */
  const applyBackground = (next: Background, message: string) => {
    update((p) => ({ ...p, design: { ...p.design, background: next } }));
    const project = useEditor.getState().project;
    if (!project) return;
    const { design, changed } = makeLegible(project.design, backgroundSample(next), { photo: next.kind === 'image' });
    if (!changed) return;
    update((p) => ({ ...p, design: { ...p.design, elements: design.elements } }));
    toast(message, 'success', { label: 'Desfazer', run: () => useEditor.getState().undo() });
  };

  const choosePhoto = async (file: File) => {
    setBusy(true);
    try {
      const img = await importImageFile(file);
      const cur = useEditor.getState().project?.design.background ?? bg;
      applyBackground(
        {
          ...cur,
          kind: 'image',
          imageAssetId: img.id,
          fit: { zoom: 1, offsetX: 0, offsetY: 0 },
          opacity: 1,
          overlay: cur.kind === 'image' && cur.overlay.opacity > 0 ? cur.overlay : { color: '#000000', opacity: PHOTO_OVERLAY },
        },
        'Cores ajustadas para ler bem sobre a foto',
      );
      setTab('foto');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível usar esta foto.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void choosePhoto(f);
        }}
      />
      <div className="pt-3">
        {tab === 'biblioteca' && (
          <div>
            <HScroll wrapLg wrapperClassName="-mx-4 mb-3" className="gap-2 px-4">
              <Chip active={category === 'Sugeridos'} onClick={() => setCategory('Sugeridos')}>
                <Sparkles className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
                Da época
              </Chip>
              {BACKGROUND_CATEGORIES.map((c) => (
                <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
                  {c}
                </Chip>
              ))}
            </HScroll>
            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="focus-ring flex aspect-[9/16] flex-col items-center justify-center gap-1 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200"
              >
                <ImagePlus className="h-6 w-6" />
                <span className="px-1 text-center text-[11px] font-bold">{busy ? 'Carregando…' : 'Foto da galeria'}</span>
              </button>
              {presets.map((p) => (
                <BgSwatch
                  key={p.id}
                  bg={p.bg}
                  label={p.name}
                  active={JSON.stringify({ ...p.bg, filters: undefined, overlay: undefined, opacity: undefined }) === currentKey}
                  onClick={() => applyBackground(deepClone(p.bg), 'Cores dos textos ajustadas ao novo fundo')}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'cor' && (
          <div className="space-y-3">
            <Segmented
              ariaLabel="Tipo de fundo"
              size="sm"
              value={bg.kind === 'image' ? 'image' : bg.kind}
              onChange={(kind) => (kind === 'image' ? fileRef.current?.click() : set({ kind }))}
              options={[
                { value: 'solid', label: 'Cor' },
                { value: 'gradient', label: 'Gradiente' },
                { value: 'pattern', label: 'Padrão' },
                { value: 'image', label: 'Foto' },
              ]}
            />
            {bg.kind === 'solid' && <ColorField label="Cor de fundo" value={bg.color} extra={brandColors} onChange={(color) => set({ color }, 'color')} />}
            {bg.kind === 'gradient' && (
              <>
                {bg.gradient.colors.map((c, i) => (
                  <ColorField
                    key={i}
                    label={`Cor ${i + 1}`}
                    value={c}
                    extra={brandColors}
                    onChange={(v) => set({ gradient: { ...bg.gradient, colors: bg.gradient.colors.map((x, j) => (j === i ? v : x)) } }, `g${i}`)}
                  />
                ))}
                <div className="flex gap-2">
                  {bg.gradient.colors.length < 3 && (
                    <Button size="sm" variant="soft" onClick={() => set({ gradient: { ...bg.gradient, colors: [...bg.gradient.colors, '#ffffff'] } })}>
                      + Cor
                    </Button>
                  )}
                  {bg.gradient.colors.length > 2 && (
                    <Button size="sm" variant="ghost" onClick={() => set({ gradient: { ...bg.gradient, colors: bg.gradient.colors.slice(0, -1) } })}>
                      − Cor
                    </Button>
                  )}
                </div>
                <Slider label="Direção" min={0} max={360} value={bg.gradient.angle} format={(v) => `${v}°`} onChange={(angle) => set({ gradient: { ...bg.gradient, angle } }, 'angle')} />
              </>
            )}
            {bg.kind === 'pattern' && (
              <>
                <HScroll wrapLg wrapperClassName="-mx-4" className="gap-2 px-4">
                  {PATTERNS.map((pt) => (
                    <Chip key={pt.id} active={bg.patternId === pt.id} onClick={() => set({ patternId: pt.id, palette: fitPalette(bg.palette, pt.colors.length) })}>
                      {pt.name}
                    </Chip>
                  ))}
                </HScroll>
                {getPattern(bg.patternId).colors.map((label, i) => (
                  <ColorField
                    key={`${bg.patternId}-${i}`}
                    label={label}
                    value={bg.palette[i] ?? '#ffffff'}
                    extra={brandColors}
                    onChange={(v) => {
                      const palette = fitPalette(bg.palette, getPattern(bg.patternId).colors.length);
                      palette[i] = v;
                      set({ palette }, `p${i}`);
                    }}
                  />
                ))}
                <Button size="sm" icon={<Shuffle className="h-4 w-4" />} onClick={() => set({ seed: Math.floor(Math.random() * 100000) })}>
                  Variar desenho
                </Button>
              </>
            )}
            {bg.kind === 'image' && <p className="text-sm text-gray-600">Fundo com foto. Use a aba “Foto” para enquadrar.</p>}
          </div>
        )}

        {tab === 'foto' && (
          <div className="space-y-3">
            <Button variant="primary" block icon={<ImagePlus className="h-4 w-4" />} disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Carregando foto…' : bg.kind === 'image' ? 'Trocar foto' : 'Escolher foto da galeria'}
            </Button>
            {bg.kind === 'image' && bg.imageAssetId ? (
              <>
                <Slider label="Zoom" min={1} max={3} step={0.01} value={bg.fit.zoom} format={(v) => `${Math.round(v * 100)}%`} onChange={(zoom) => set({ fit: { ...bg.fit, zoom } }, 'zoom')} />
                <Slider label="Posição horizontal" min={-1} max={1} step={0.01} value={bg.fit.offsetX} format={(v) => `${Math.round(v * 100)}`} onChange={(offsetX) => set({ fit: { ...bg.fit, offsetX } }, 'ox')} />
                <Slider label="Posição vertical" min={-1} max={1} step={0.01} value={bg.fit.offsetY} format={(v) => `${Math.round(v * 100)}`} onChange={(offsetY) => set({ fit: { ...bg.fit, offsetY } }, 'oy')} />
                <ColorField label="Cor atrás da foto" value={bg.color} onChange={(color) => set({ color }, 'color')} />
                <Button variant="ghost" className="text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ kind: 'solid', imageAssetId: null })}>
                  Remover foto
                </Button>
              </>
            ) : (
              <p className="text-sm text-gray-500">A foto é ajustada para cobrir toda a arte (1080 × 1920). Depois você pode dar zoom e reposicionar.</p>
            )}
          </div>
        )}

        {tab === 'ajustes' && (
          <div className="space-y-1">
            <Slider label="Brilho" min={0.4} max={1.6} step={0.01} value={bg.filters.brightness} format={(v) => `${Math.round(v * 100)}%`} onChange={(brightness) => set({ filters: { ...bg.filters, brightness } }, 'f-b')} />
            <Slider label="Contraste" min={0.4} max={1.6} step={0.01} value={bg.filters.contrast} format={(v) => `${Math.round(v * 100)}%`} onChange={(contrast) => set({ filters: { ...bg.filters, contrast } }, 'f-c')} />
            <Slider label="Saturação" min={0} max={2} step={0.01} value={bg.filters.saturation} format={(v) => `${Math.round(v * 100)}%`} onChange={(saturation) => set({ filters: { ...bg.filters, saturation } }, 'f-s')} />
            <Slider label="Desfoque" min={0} max={40} step={1} value={bg.filters.blur} format={(v) => `${v}px`} onChange={(blur) => set({ filters: { ...bg.filters, blur } }, 'f-bl')} />
            <Slider label="Opacidade da imagem" min={0} max={1} step={0.01} value={bg.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => set({ opacity }, 'op')} />
            <ColorField label="Película (melhora a leitura)" value={bg.overlay.color} onChange={(color) => set({ overlay: { ...bg.overlay, color } }, 'ov-c')} />
            <Slider label="Intensidade da película" min={0} max={0.85} step={0.01} value={bg.overlay.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => set({ overlay: { ...bg.overlay, opacity } }, 'ov-o')} />
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={() => set({ filters: { brightness: 1, contrast: 1, saturation: 1, blur: 0 }, opacity: 1, overlay: { ...bg.overlay, opacity: 0 } })}
            >
              Restaurar ajustes
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function fitPalette(palette: string[], n: number): string[] {
  const out = palette.slice(0, n);
  while (out.length < n) out.push(out[out.length - 1] ?? '#ffffff');
  return out;
}
