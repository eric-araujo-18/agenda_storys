/**
 * Modelo de renderização: liga o projeto (design + preferências) aos dados
 * reais da agenda (fonte única) e à identidade visual. Não altera nada —
 * apenas deriva o que deve ser desenhado em cada Story.
 */
import {
  type DateKey,
  formatDateLabel,
  formatPeriod,
  monthName,
  weekdayName,
} from '../lib/dates';
import { type AgendaData, type DayInfo, getDays } from '../lib/schedule';
import { type Brand, formatInstagram, formatWhatsapp } from '../lib/brand';
import {
  type CalDay,
  type CalendarLayout,
  type Measure,
  autoDaysPerStory,
  chunkDays,
  layoutCalendar,
} from './calendarLayout';
import {
  BRAND_LOGO,
  type CalendarElement,
  type DisplayOptions,
  type Project,
  type StoryElement,
  type TextElement,
} from './types';

export interface PageModel {
  index: number;
  total: number;
  days: CalDay[];
  start: DateKey;
  end: DateKey;
}

export interface StoryModel {
  /** Todos os dias do período (dados reais, inclusive os ocultos na arte). */
  periodDays: DayInfo[];
  /** Dias que entram na arte, já com rótulos conforme as preferências. */
  shownDays: CalDay[];
  pages: PageModel[];
  /** Quantos Stories seriam necessários para tudo caber legível. */
  suggestedPages: number;
  singleFits: boolean;
}

export function getCalendarElement(project: Project): CalendarElement | undefined {
  return project.design.elements.find((e): e is CalendarElement => e.type === 'calendar' && !e.hidden);
}

export function toCalDays(days: DayInfo[], display: DisplayOptions, nameFormat: 'long' | 'short'): CalDay[] {
  return days.map((d) => ({
    date: d.date,
    name: weekdayName(d.date, nameFormat),
    dateLabel: formatDateLabel(d.date, display.showDate, display.showYear),
    closed: !d.working,
    slots: d.slots.map((s) => ({ time: s.time, status: s.status })),
  }));
}

export function buildStoryModel(project: Project, agenda: AgendaData, measure: Measure): StoryModel {
  const { period, display } = project;
  const periodDays = getDays(agenda, period.start, period.end);
  const excluded = new Set(project.excludedDates);
  const cal = getCalendarElement(project);
  const style = cal?.style;
  const calDays = toCalDays(
    periodDays.filter((d) => !excluded.has(d.date)),
    display,
    style?.dayNameFormat ?? 'long',
  );
  const shownDays = style?.closedDays === 'show' ? calDays : calDays.filter((d) => !d.closed);

  let pages: PageModel[];
  let suggestedPages = 1;
  let singleFits = true;
  if (!cal || shownDays.length <= 1) {
    pages = [{ index: 0, total: 1, days: calDays, start: period.start, end: period.end }];
  } else {
    singleFits = layoutCalendar(calDays, cal.style, cal.width, cal.height, measure, { probe: true }).fits;
    if (!singleFits) {
      const per = autoDaysPerStory(calDays, cal.style, cal.width, cal.height, measure);
      suggestedPages = Math.ceil(shownDays.length / per);
    }
    let per = shownDays.length;
    if (project.pagination.mode === 'manual') {
      per = Math.max(1, Math.min(shownDays.length, Math.round(project.pagination.daysPerStory)));
    } else if (project.pagination.mode === 'auto' && !singleFits) {
      per = Math.ceil(shownDays.length / suggestedPages);
    }
    const chunks = per >= shownDays.length ? [shownDays] : chunkDays(shownDays, per);
    pages = chunks.map((days, index) => ({
      index,
      total: chunks.length,
      days,
      start: chunks.length > 1 && days.length ? days[0].date : period.start,
      end: chunks.length > 1 && days.length ? days[days.length - 1].date : period.end,
    }));
  }
  return { periodDays, shownDays, pages, suggestedPages, singleFits };
}

export function layoutForPage(cal: CalendarElement, page: PageModel, measure: Measure): CalendarLayout {
  return layoutCalendar(page.days, cal.style, cal.width, cal.height, measure);
}

/* ------------------------------ textos ----------------------------------- */

export interface TextContext {
  display: DisplayOptions;
  pageStart: DateKey;
  pageEnd: DateKey;
  brand: Brand;
}

const SEP = '[\\s]*[—–\\-•|·:,][\\s]*';

function tidy(s: string): string {
  return s
    .split('\n')
    .map((line) =>
      line
        .replace(new RegExp(`(${SEP}){2,}`, 'g'), (m) => {
          const sep = m.trim()[0];
          return ` ${sep} `;
        })
        .replace(new RegExp(`^(${SEP})+`), '')
        .replace(new RegExp(`(${SEP})+$`), '')
        .replace(/\s{2,}/g, ' ')
        .trim(),
    )
    .filter((line, i, arr) => line !== '' || (i > 0 && i < arr.length - 1 && arr[i - 1] !== ''))
    .join('\n')
    .trim();
}

export function resolveTokens(text: string, ctx: TextContext): { text: string; hadTokens: boolean } {
  let hadTokens = false;
  const values: Record<string, string> = {
    periodo: ctx.display.showPeriod
      ? formatPeriod(ctx.pageStart, ctx.pageEnd, ctx.display.periodFormat, ctx.display.showYear)
      : '',
    mes: monthName(ctx.pageStart),
    nome: ctx.brand.professionalName.trim(),
    empresa: ctx.brand.companyName.trim(),
    instagram: formatInstagram(ctx.brand.instagram),
    whatsapp: formatWhatsapp(ctx.brand.whatsapp),
    endereco: ctx.brand.address.trim(),
    info: ctx.brand.extraInfo.trim(),
  };
  const out = text.replace(/\{(\w+)\}/g, (m, key: string) => {
    if (!(key in values)) return m;
    hadTokens = true;
    return values[key];
  });
  return { text: hadTokens ? tidy(out) : out, hadTokens };
}

export function applyCase(text: string, c: TextElement['textCase']): string {
  if (c === 'upper') return text.toLocaleUpperCase('pt-BR');
  if (c === 'lower') return text.toLocaleLowerCase('pt-BR');
  return text;
}

/** Texto final de um elemento, ou null quando ele não deve aparecer na arte. */
export function renderedText(el: TextElement, ctx: TextContext): string | null {
  if (el.hidden) return null;
  if (el.role === 'period' && !ctx.display.showPeriod) return null;
  const { text } = resolveTokens(el.text, ctx);
  if (!text.trim()) return null;
  return applyCase(text, el.textCase);
}

/** Indica se o elemento aparece na arte (mesma regra na prévia e na exportação). */
export function isRendered(el: StoryElement, ctx: TextContext): boolean {
  if (el.hidden) return false;
  if (el.type === 'text') return renderedText(el, ctx) !== null;
  if (el.type === 'image') return el.assetId === BRAND_LOGO ? !!ctx.brand.logoAssetId : !!el.assetId;
  return true;
}

export function resolveAssetId(assetId: string, brand: Brand): string | null {
  return assetId === BRAND_LOGO ? brand.logoAssetId : assetId;
}

export function textContextFor(project: Project, page: PageModel, brand: Brand): TextContext {
  return { display: project.display, pageStart: page.start, pageEnd: page.end, brand };
}
