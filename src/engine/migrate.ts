/**
 * Normaliza projetos lidos do armazenamento (versões anteriores ou dados
 * incompletos), garantindo que todos os campos existam.
 */
import { isDateKey, todayKey } from '../lib/dates';
import { makePeriod } from '../lib/periods';
import { createCalendar, createImage, createShape, createText, defaultBackground, defaultCalendarStyle } from './factory';
import { DEFAULT_DISPLAY, type Project, type StoryElement } from './types';

function migrateElement(el: StoryElement): StoryElement | null {
  if (!el || typeof el !== 'object' || !('type' in el)) return null;
  switch (el.type) {
    case 'text': {
      const base = createText();
      return {
        ...base,
        ...el,
        shadow: { ...base.shadow, ...(el.shadow ?? {}) },
        stroke: { ...base.stroke, ...(el.stroke ?? {}) },
        background: { ...base.background, ...(el.background ?? {}) },
      };
    }
    case 'image':
      return { ...createImage(el.assetId ?? '', el.width ?? 200, el.height ?? 200), ...el };
    case 'shape':
      return { ...createShape(), ...el };
    case 'calendar': {
      const base = createCalendar();
      const style = defaultCalendarStyle({ ...(el.style ?? {}) });
      style.colors = { ...base.style.colors, ...(el.style?.colors ?? {}) };
      style.dayCard = { ...base.style.dayCard, ...(el.style?.dayCard ?? {}) };
      return { ...base, ...el, style };
    }
    default:
      return null;
  }
}

export function migrateProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Project>;
  if (!p.id || !p.design) return null;
  const period =
    p.period && isDateKey(p.period.start) && isDateKey(p.period.end) && p.period.start <= p.period.end
      ? p.period
      : makePeriod('week', todayKey());
  const bgBase = defaultBackground();
  const bg = p.design.background ?? bgBase;
  return {
    id: p.id,
    name: p.name || 'Story sem nome',
    createdAt: p.createdAt ?? Date.now(),
    updatedAt: p.updatedAt ?? Date.now(),
    templateId: p.templateId,
    period,
    display: { ...DEFAULT_DISPLAY, ...(p.display ?? {}) },
    excludedDates: Array.isArray(p.excludedDates) ? p.excludedDates.filter(isDateKey) : [],
    pagination: { mode: 'single', daysPerStory: 4, ...(p.pagination ?? {}) },
    design: {
      background: {
        ...bgBase,
        ...bg,
        gradient: { ...bgBase.gradient, ...(bg.gradient ?? {}) },
        fit: { ...bgBase.fit, ...(bg.fit ?? {}) },
        filters: { ...bgBase.filters, ...(bg.filters ?? {}) },
        overlay: { ...bgBase.overlay, ...(bg.overlay ?? {}) },
      },
      elements: (p.design.elements ?? []).map(migrateElement).filter((e): e is StoryElement => !!e),
    },
    exportSettings: { format: 'png', quality: 0.95, ...(p.exportSettings ?? {}) },
    lastExportAt: p.lastExportAt,
  };
}
