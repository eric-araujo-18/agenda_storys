import { describe, expect, it } from 'vitest';
import { emptyAgenda, makeDay, type AgendaData } from '../src/lib/schedule';
import { makePeriod, shiftPeriod } from '../src/lib/periods';
import { EMPTY_BRAND } from '../src/lib/brand';
import { buildStoryModel, layoutForPage, renderedText, textContextFor, getCalendarElement } from '../src/engine/model';
import { createProjectFromTemplate } from '../src/engine/project';
import { BLANK_TEMPLATE, TEMPLATES } from '../src/templates/builtin';
import { layoutCalendar, MIN_FONT, chunkDays } from '../src/engine/calendarLayout';
import { DEFAULT_DISPLAY, type DisplayOptions, type Project, type TextElement } from '../src/engine/types';
import { approxMeasure } from './helpers';

function project(display: Partial<DisplayOptions> = {}, ref = '2026-12-21'): Project {
  return createProjectFromTemplate(BLANK_TEMPLATE, {
    period: makePeriod('week', ref),
    display: { ...DEFAULT_DISPLAY, ...display },
    ctx: { logoAspect: null },
  });
}

function periodText(p: Project, agenda: AgendaData, page = 0) {
  const m = buildStoryModel(p, agenda, approxMeasure);
  const el = p.design.elements.find((e) => e.type === 'text' && e.role === 'period') as TextElement;
  return renderedText(el, textContextFor(p, m.pages[page], EMPTY_BRAND));
}

describe('preferências de data, ano e período', () => {
  const agenda = emptyAgenda();

  it('data e ano ativados', () => {
    const m = buildStoryModel(project({ showDate: true, showYear: true }), agenda, approxMeasure);
    expect(m.shownDays.map((d) => `${d.name} ${d.dateLabel}`)).toEqual([
      'Segunda-feira 21/12/2026',
      'Terça-feira 22/12/2026',
      'Quarta-feira 23/12/2026',
      'Quinta-feira 24/12/2026',
      'Sexta-feira 25/12/2026',
      'Sábado 26/12/2026',
      'Domingo 27/12/2026',
    ]);
  });

  it('data ativada e ano desativado', () => {
    const m = buildStoryModel(project({ showDate: true, showYear: false }), agenda, approxMeasure);
    expect(m.shownDays[0].dateLabel).toBe('21/12');
    expect(m.shownDays[6].dateLabel).toBe('27/12');
  });

  it('datas e ano ocultos: só o nome do dia — mas as datas reais continuam no modelo', () => {
    const p = project({ showDate: false, showYear: false, showPeriod: false });
    const m = buildStoryModel(p, agenda, approxMeasure);
    expect(m.shownDays.every((d) => d.dateLabel === '')).toBe(true);
    expect(m.shownDays.map((d) => d.date)).toEqual(m.periodDays.map((d) => d.date));
    expect(p.period).toEqual({ mode: 'week', start: '2026-12-21', end: '2026-12-27' });
    expect(periodText(p, agenda)).toBeNull();
  });

  it('somente o período geral ativado', () => {
    const p = project({ showDate: false, showYear: false, showPeriod: true });
    const m = buildStoryModel(p, agenda, approxMeasure);
    expect(m.shownDays.every((d) => d.dateLabel === '')).toBe(true);
    expect(periodText(p, agenda)).toBe('21 A 27 DE DEZEMBRO');
    p.display.showYear = true;
    expect(periodText(p, agenda)).toBe('21 A 27 DE DEZEMBRO DE 2026');
    p.display.periodFormat = 'curto';
    p.display.showYear = false;
    expect(periodText(p, agenda)).toBe('21/12 A 27/12');
  });

  it('ao trocar de semana as datas acompanham, inclusive na virada do ano', () => {
    const p = project({ showDate: true, showYear: true });
    p.period = shiftPeriod(p.period, 1);
    const m = buildStoryModel(p, agenda, approxMeasure);
    expect(m.shownDays.map((d) => `${d.name} ${d.dateLabel}`)).toEqual([
      'Segunda-feira 28/12/2026',
      'Terça-feira 29/12/2026',
      'Quarta-feira 30/12/2026',
      'Quinta-feira 31/12/2026',
      'Sexta-feira 01/01/2027',
      'Sábado 02/01/2027',
      'Domingo 03/01/2027',
    ]);
    expect(periodText(p, agenda)).toBe('28 DE DEZEMBRO DE 2026 A 3 DE JANEIRO DE 2027');
  });

  it('domingo aparece quando é dia de atendimento e some quando não é', () => {
    const p = project();
    expect(buildStoryModel(p, agenda, approxMeasure).shownDays.some((d) => d.name === 'Domingo')).toBe(true);
    const noSunday = emptyAgenda();
    noSunday.weekly[0] = makeDay(false, []);
    const m = buildStoryModel(p, noSunday, approxMeasure);
    expect(m.shownDays.some((d) => d.name === 'Domingo')).toBe(false);
    expect(m.periodDays.some((d) => d.weekday === 0)).toBe(true);
  });

  it('dias ocultos na arte continuam na agenda', () => {
    const p = project();
    p.excludedDates = ['2026-12-24', '2026-12-25'];
    const m = buildStoryModel(p, agenda, approxMeasure);
    expect(m.shownDays.map((d) => d.date)).not.toContain('2026-12-24');
    expect(m.periodDays.map((d) => d.date)).toContain('2026-12-24');
  });

  it('status reais da agenda chegam à arte', () => {
    const a = emptyAgenda();
    a.statuses['2026-12-21'] = { '09:00': 'busy', '10:00': 'unavailable' };
    const m = buildStoryModel(project(), a, approxMeasure);
    const mon = m.shownDays[0];
    expect(mon.slots.find((s) => s.time === '09:00')?.status).toBe('busy');
    expect(mon.slots.find((s) => s.time === '10:00')?.status).toBe('unavailable');
    expect(mon.slots.find((s) => s.time === '08:00')?.status).toBe('available');
  });
});

describe('divisão em vários Stories', () => {
  const dense = emptyAgenda();
  for (let d = 0; d < 7; d++) dense.weekly[d] = makeDay(true, [{ start: '07:00', end: '21:00' }], [], 30, 0);

  it('sugere dividir quando não cabe legível e preserva as preferências em todas as imagens', () => {
    const p = project({ showDate: true, showYear: false, showPeriod: true });
    const single = buildStoryModel(p, dense, approxMeasure);
    expect(single.singleFits).toBe(false);
    expect(single.suggestedPages).toBeGreaterThan(1);
    expect(single.pages.length).toBe(1);

    p.pagination = { mode: 'auto', daysPerStory: 4 };
    const auto = buildStoryModel(p, dense, approxMeasure);
    expect(auto.pages.length).toBe(single.suggestedPages);
    const cal = getCalendarElement(p)!;
    for (const page of auto.pages) {
      expect(layoutForPage(cal, page, approxMeasure).fits).toBe(true);
      expect(layoutForPage(cal, page, approxMeasure).fontSize).toBeGreaterThanOrEqual(MIN_FONT);
      for (const d of page.days) expect(d.dateLabel).toMatch(/^\d{2}\/\d{2}$/);
    }
    // período de cada parte acompanha os dias da parte
    const first = auto.pages[0];
    expect(periodText(p, dense, 0)).toContain(String(Number(first.start.slice(8))));
    expect(auto.pages.flatMap((pg) => pg.days.map((d) => d.date))).toEqual(single.shownDays.map((d) => d.date));
  });

  it('divisão manual por número de dias', () => {
    const p = project({ showDate: false, showYear: false });
    p.pagination = { mode: 'manual', daysPerStory: 3 };
    const m = buildStoryModel(p, emptyAgenda(), approxMeasure);
    expect(m.pages.map((pg) => pg.days.length)).toEqual([3, 2, 2]);
    expect(m.pages.every((pg) => pg.days.every((d) => d.dateLabel === ''))).toBe(true);
  });

  it('chunkDays equilibra os grupos', () => {
    expect(chunkDays([1, 2, 3, 4, 5, 6, 7], 4).map((c) => c.length)).toEqual([4, 3]);
    expect(chunkDays([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], 8).map((c) => c.length)).toEqual([8, 7]);
  });
});

describe('composição do calendário', () => {
  it('uma semana padrão cabe na caixa de todos os modelos, sem sair dos limites', () => {
    for (const tpl of [BLANK_TEMPLATE, ...TEMPLATES]) {
      const p = createProjectFromTemplate(tpl, { period: makePeriod('week', '2026-12-21'), ctx: { logoAspect: null } });
      const cal = getCalendarElement(p)!;
      const m = buildStoryModel(p, emptyAgenda(), approxMeasure);
      for (const page of m.pages) expect(layoutForPage(cal, page, approxMeasure).fits, tpl.id).toBe(true);
      const layout = layoutForPage(cal, m.pages[0], approxMeasure);
      for (const pr of layout.prims) {
        if (pr.kind === 'rect' || pr.kind === 'text') {
          expect(pr.y, tpl.id).toBeGreaterThanOrEqual(-cal.style.maxFontSize);
          expect(pr.y, tpl.id).toBeLessThanOrEqual(cal.height + 1);
        }
        if (pr.kind === 'text') expect(pr.x + 0.01, tpl.id).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('ocultar a data não altera os horários', () => {
    const a = buildStoryModel(project({ showDate: true }), emptyAgenda(), approxMeasure);
    const b = buildStoryModel(project({ showDate: false }), emptyAgenda(), approxMeasure);
    expect(a.shownDays.map((d) => d.slots)).toEqual(b.shownDays.map((d) => d.slots));
  });

  it('dias de folga podem ser ocultados ou exibidos', () => {
    const a = emptyAgenda();
    a.overrides['2026-12-25'] = { off: true };
    const p = project();
    const cal = getCalendarElement(p)!;
    const hidden = layoutCalendar(buildStoryModel(p, a, approxMeasure).pages[0].days, cal.style, cal.width, cal.height, approxMeasure);
    expect(hidden.dayCount).toBe(6);
    cal.style.closedDays = 'show';
    const shown = layoutCalendar(buildStoryModel(p, a, approxMeasure).pages[0].days, cal.style, cal.width, cal.height, approxMeasure);
    expect(shown.dayCount).toBe(7);
  });
});
