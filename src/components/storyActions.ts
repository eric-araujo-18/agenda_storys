import { createProject, createProjectFromTemplate, repeatProject } from '../engine/project';
import { todayKey } from '../lib/dates';
import { backgroundKey, renderBackground } from '../engine/backgrounds/render';
import { makeLegible } from '../engine/legibility';
import { type Background, DEFAULT_DISPLAY, type Design, type DisplayOptions, type Project } from '../engine/types';
import type { Period } from '../lib/periods';
import { getLoadedImage, loadImage } from '../store/assets';
import { useBrand } from '../store/brand';
import { useProjects } from '../store/projects';
import { type UserTemplate, useSettings } from '../store/settings';
import { type TemplateDef, findTemplate } from '../templates/builtin';

export async function brandLogoAspect(): Promise<number | null> {
  const id = useBrand.getState().brand.logoAssetId;
  if (!id) return null;
  const img = await loadImage(id);
  return img ? img.naturalWidth / img.naturalHeight : null;
}

function logoAspectSync(): number | null {
  const img = getLoadedImage(useBrand.getState().brand.logoAssetId);
  return img ? img.naturalWidth / img.naturalHeight : null;
}

/* ------------------------------ foto de fundo ---------------------------- */

const samples = new Map<string, HTMLCanvasElement>();

/** Fundo reduzido (para medir o contraste), quando a foto já está carregada. */
export function backgroundSample(bg: Background): HTMLCanvasElement | undefined {
  if (bg.kind === 'image' && (!bg.imageAssetId || !getLoadedImage(bg.imageAssetId))) return undefined;
  const key = backgroundKey(bg, 0.1);
  const hit = samples.get(key);
  if (hit) return hit;
  const canvas = renderBackground(bg, { getImage: getLoadedImage }, 0.1);
  if (samples.size > 12) samples.clear();
  samples.set(key, canvas);
  return canvas;
}

/** Aplica a foto (ou outro fundo) ao design e ajusta o que ficaria ilegível. */
export function withBackground(design: Design, bg: Background): Design {
  const next = { ...design, background: { ...bg } };
  return makeLegible(next, backgroundSample(bg), { photo: bg.kind === 'image' }).design;
}

export interface StoryOptions {
  /** Foto escolhida para o fundo (vale para qualquer modelo). */
  cover?: Background | null;
}

export async function createStory(
  source: { template: TemplateDef } | { user: UserTemplate },
  period: Period,
  display: DisplayOptions,
  opts: StoryOptions = {},
): Promise<Project> {
  const settings = useSettings.getState();
  const ctx = { logoAspect: await brandLogoAspect() };
  if (opts.cover?.imageAssetId) await loadImage(opts.cover.imageAssetId);
  const p =
    'template' in source
      ? createProjectFromTemplate(source.template, { period, display, ctx, exportSettings: settings.exportDefaults })
      : createProject(source.user.design, source.user.id, {
          period,
          display,
          ctx,
          exportSettings: settings.exportDefaults,
          name: `${source.user.name} — ${period.start.split('-').reverse().slice(0, 2).join('/')}`,
        });
  if (opts.cover) p.design = withBackground(p.design, opts.cover);
  await useProjects.getState().save(p);
  settings.set({ lastProjectId: p.id });
  return p;
}

const previews = new Map<string, Project>();

/** Projeto temporário (estável) para miniaturas de modelos — não é salvo. */
export function previewProject(
  id: string,
  period: Period,
  display: DisplayOptions = DEFAULT_DISPLAY,
  cover: Background | null = null,
): Project | null {
  const aspect = logoAspectSync();
  const coverReady = !!cover?.imageAssetId && !!getLoadedImage(cover.imageAssetId);
  const key = JSON.stringify([id, period, display, aspect, cover, coverReady]);
  const hit = previews.get(key);
  if (hit) return hit;
  const tpl = findTemplate(id);
  let p: Project | null = null;
  if (tpl) {
    p = createProjectFromTemplate(tpl, { period, display, ctx: { logoAspect: aspect } });
  } else {
    const ut = useSettings.getState().userTemplates.find((t) => t.id === id);
    if (ut) p = createProject(ut.design, ut.id, { period, display, ctx: { logoAspect: aspect } });
  }
  if (!p) return null;
  if (cover) p.design = withBackground(p.design, cover);
  p.id = `preview_${id}`;
  if (previews.size > 120) previews.clear();
  previews.set(key, p);
  return p;
}

/** Cria e salva a mesma arte com as datas do próximo período (ou do atual, se o dela já passou). */
export async function repeatStory(id: string): Promise<Project | null> {
  const src = useProjects.getState().projects[id];
  if (!src) return null;
  const copy = repeatProject(src, todayKey());
  await useProjects.getState().save(copy);
  return copy;
}
