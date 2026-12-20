import { deepClone, uid } from '../lib/id';
import type { Period } from '../lib/periods';
import { describePeriod } from '../lib/periods';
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
    pagination: { mode: 'single', daysPerStory: 4 },
    design: freshIds(design),
    exportSettings: { ...(opts.exportSettings ?? { format: 'png', quality: 0.95 }) },
  };
}

export function createProjectFromTemplate(tpl: TemplateDef, opts: NewProjectOptions): Project {
  const p = createProject(tpl.build(opts.ctx), tpl.id, opts);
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
