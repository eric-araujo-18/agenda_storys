import { deepClone, uid } from '../lib/id';
import type { Period } from '../lib/periods';
import { describePeriod, retitleForPeriod } from '../lib/periods';
import type { TemplateContext, TemplateDef } from '../templates/builtin';
import { DEFAULT_DISPLAY, type Design, type DisplayOptions, type ExportSettings, type Project, type StoryElement } from './types';

export function freshIds(design: Design): Design {
  const copy = deepClone(design);
  copy.elements = copy.elements.map((e: StoryElement) => ({ ...e, id: uid(e.type.slice(0, 3)) }));
  return copy;
}

export interface NewProjectOptions {
  period: Period;
  display?: DisplayOptions;
  exportSettings?: ExportSettings;
  name?: string;
  ctx: TemplateContext;
}

export function createProject(design: Design, templateId: string | undefined, opts: NewProjectOptions): Project {
  const now = Date.now();
  return {
    id: uid('prj'),
    name: opts.name ?? `Story — ${describePeriod(opts.period)}`,
    createdAt: now,
    updatedAt: now,
    templateId,
    period: { ...opts.period },
    display: { ...(opts.display ?? DEFAULT_DISPLAY) },
    excludedDates: [],
    // Automático: divide em vários Stories só quando os horários não cabem legíveis em um.
    pagination: { mode: 'auto', daysPerStory: 4 },
    design: freshIds(design),
    exportSettings: { ...(opts.exportSettings ?? { format: 'png', quality: 0.95 }) },
  };
}

/** Ajusta títulos automáticos ("AGENDA DA SEMANA") ao período escolhido. */
export function adaptTextsToPeriod(design: Design, period: Period): Design {
  let changed = false;
  const elements = design.elements.map((e) => {
    if (e.type !== 'text' || (e.role !== 'title' && e.role !== 'subtitle')) return e;
    const text = retitleForPeriod(e.text, period, e.role);
    if (text === null) return e;
    changed = true;
    return { ...e, text };
  });
  return changed ? { ...design, elements } : design;
}

export function createProjectFromTemplate(tpl: TemplateDef, opts: NewProjectOptions): Project {
  const p = createProject(adaptTextsToPeriod(tpl.build(opts.ctx), opts.period), tpl.id, opts);
  if (tpl.pagination) p.pagination = { ...tpl.pagination };
  return p;
}

/**
 * Troca o modelo de um projeto mantendo período, datas, preferências de
 * exibição e o título digitado pelo usuário.
 */
export function applyDesign(project: Project, design: Design, templateId?: string): Project {
  const next = freshIds(design);
  const oldTitle = project.design.elements.find((e) => e.type === 'text' && e.role === 'title');
  const newTitle = next.elements.find((e) => e.type === 'text' && e.role === 'title');
  if (oldTitle?.type === 'text' && newTitle?.type === 'text') newTitle.text = oldTitle.text;
  return { ...project, design: next, templateId, updatedAt: Date.now() };
}
