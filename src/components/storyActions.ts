import { createProject, createProjectFromTemplate } from '../engine/project';
import { DEFAULT_DISPLAY, type DisplayOptions, type Project } from '../engine/types';
import type { Period } from '../lib/periods';
import { loadImage } from '../store/assets';
import { useBrand } from '../store/brand';
import { useProjects } from '../store/projects';
import { type UserTemplate, useSettings } from '../store/settings';
import { type TemplateDef, findTemplate } from '../templates/builtin';
import { getLoadedImage } from '../store/assets';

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

export async function createStory(
  source: { template: TemplateDef } | { user: UserTemplate },
  period: Period,
  display: DisplayOptions,
): Promise<Project> {
  const settings = useSettings.getState();
  const ctx = { logoAspect: await brandLogoAspect() };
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
  await useProjects.getState().save(p);
  settings.set({ lastProjectId: p.id });
  return p;
}

const previews = new Map<string, Project>();

/** Projeto temporário (estável) para miniaturas de modelos — não é salvo. */
export function previewProject(id: string, period: Period, display: DisplayOptions = DEFAULT_DISPLAY): Project | null {
  const aspect = logoAspectSync();
  const key = JSON.stringify([id, period, display, aspect]);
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
  p.id = `preview_${id}`;
  if (previews.size > 120) previews.clear();
  previews.set(key, p);
  return p;
}
