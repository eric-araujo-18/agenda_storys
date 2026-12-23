import { describe, expect, it } from 'vitest';
import { emptyAgenda, getDays, makeDay } from '../src/lib/schedule';
import { EMPTY_BRAND } from '../src/lib/brand';
import { makePeriod, remainingWeek } from '../src/lib/periods';
import { availabilityText, countUpcomingFree, whatsappShareUrl } from '../src/lib/availabilityText';
import { createProjectFromTemplate, repeatPeriod, repeatProject } from '../src/engine/project';
import { freeBandCenter } from '../src/engine/checks';
import { TEMPLATES } from '../src/templates/builtin';
import { DEFAULT_DISPLAY, SAFE_BOTTOM, SAFE_TOP, STORY_H, type TextElement } from '../src/engine/types';

/** Agenda simples: todo dia das 9h às 12h, atendimentos de 1h (9h, 10h, 11h). */
function agenda() {
  const a = emptyAgenda();
  a.weekly = a.weekly.map(() => makeDay(true, [{ start: '09:00', end: '12:00' }], [], 60, 0));
  return a;
}

describe('horários em texto (WhatsApp / legenda)', () => {
  const now = new Date(2026, 11, 22, 10, 30); // terça, 22/12/2026, 10:30

  it('lista só horários livres que ainda não passaram, com contato da marca', () => {
    const a = agenda();
    a.statuses['2026-12-23'] = { '10:00': 'busy' };
    a.overrides['2026-12-24'] = { off: true };
    const days = getDays(a, '2026-12-21', '2026-12-25');
    const brand = { ...EMPTY_BRAND, companyName: 'Studio Bela', whatsapp: '11987654321', instagram: 'studiobela' };
    const text = availabilityText({ days, start: '2026-12-21', end: '2026-12-25', brand, now });
    expect(text.split('\n')).toEqual([
      '✨ Studio Bela',
      '📅 Horários disponíveis · 21 a 25 de dezembro',
      '',
      // segunda já passou; terça só a partir das 10:30; quarta sem o horário ocupado; quinta é folga
      '• Terça, 22/12: 11:00',
      '• Quarta, 23/12: 09:00, 11:00',
      '• Sexta, 25/12: 09:00, 10:00, 11:00',
      '',
      '📲 Agende pelo WhatsApp: (11) 98765-4321',
      '📸 @studiobela',
    ]);
    expect(countUpcomingFree(days, now)).toBe(6);
  });

  it('avisa quando não há nenhum horário livre', () => {
    const a = agenda();
    a.statuses['2026-12-26'] = { '09:00': 'busy', '10:00': 'busy', '11:00': 'unavailable' };
    const text = availabilityText({ days: getDays(a, '2026-12-26', '2026-12-26'), start: '2026-12-26', end: '2026-12-26', brand: EMPTY_BRAND, now });
    expect(text).toBe('📅 Horários disponíveis · Sábado, 26/12\n\nTodos os horários deste período já estão preenchidos.');
  });

  it('link do WhatsApp leva o texto codificado', () => {
    expect(whatsappShareUrl('Olá 9:00 & 10:00')).toBe('https://wa.me/?text=Ol%C3%A1%209%3A00%20%26%2010%3A00');
  });
});

describe('repetir arte com novas datas', () => {
  it('período que ainda não acabou: o seguinte, do mesmo tipo', () => {
    expect(repeatPeriod(makePeriod('week', '2026-12-21'), '2026-12-22')).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(repeatPeriod(remainingWeek('2026-12-23'), '2026-12-23')).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(repeatPeriod(makePeriod('month', '2026-12-01'), '2026-12-22')).toEqual({ mode: 'month', start: '2027-01-01', end: '2027-01-31' });
    expect(repeatPeriod(makePeriod('day', '2026-12-22'), '2026-12-22')).toEqual({ mode: 'day', start: '2026-12-23', end: '2026-12-23' });
  });

  it('período que já passou: o atual, a partir de hoje', () => {
    const oldWeek = makePeriod('week', '2026-12-07');
    expect(repeatPeriod(oldWeek, '2026-12-22')).toEqual({ mode: 'week', start: '2026-12-22', end: '2026-12-27' });
    // no fim de semana, a semana que vem
    expect(repeatPeriod(oldWeek, '2026-12-26')).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(repeatPeriod(makePeriod('month', '2026-11-01'), '2026-12-22')).toEqual({ mode: 'month', start: '2026-12-22', end: '2026-12-31' });
    expect(repeatPeriod({ mode: 'custom', start: '2026-12-01', end: '2026-12-10' }, '2026-12-22')).toEqual({ mode: 'custom', start: '2026-12-22', end: '2026-12-31' });
  });

  it('mantém o visual, troca as datas, adapta o título automático e não altera a original', () => {
    const tpl = TEMPLATES[0];
    const src = createProjectFromTemplate(tpl, { period: makePeriod('month', '2026-11-01'), display: DEFAULT_DISPLAY, ctx: { logoAspect: null } });
    src.excludedDates = ['2026-11-15'];
    src.lastExportAt = 123;
    const title = src.design.elements.find((e) => e.type === 'text' && e.role === 'title') as TextElement;
    title.text = 'AGENDA DE NOVEMBRO';
    const before = JSON.stringify(src);

    const copy = repeatProject(src, '2026-12-22');
    expect(JSON.stringify(src)).toBe(before);
    expect(copy.id).not.toBe(src.id);
    expect(copy.period).toEqual({ mode: 'month', start: '2026-12-22', end: '2026-12-31' });
    expect(copy.excludedDates).toEqual([]);
    expect(copy.lastExportAt).toBeUndefined();
    expect(copy.name).toBe('Story — 22 a 31 de dezembro de 2026');
    expect((copy.design.elements.find((e) => e.type === 'text' && e.role === 'title') as TextElement).text).toBe('AGENDA DE DEZEMBRO');
    expect(copy.design.background).toEqual(src.design.background);
    expect(copy.design.elements.map((e) => e.type)).toEqual(src.design.elements.map((e) => e.type));
    // ids novos: editar uma não mexe na outra
    expect(copy.design.elements.some((e) => src.design.elements.some((o) => o.id === e.id))).toBe(false);

    src.name = 'Minha agenda';
    expect(repeatProject(src, '2026-12-22').name).toBe('Minha agenda');
  });
});

describe('posição de um elemento novo', () => {
  it('vai para o maior espaço livre da área segura, não para cima da agenda', () => {
    // título em cima, agenda grande no meio, chamada embaixo
    const occupied = [
      { top: 400, bottom: 520 },
      { top: 655, bottom: 1560 },
      { top: 1590, bottom: 1630 },
    ];
    const y = freeBandCenter(occupied);
    expect(y).toBe(Math.round((SAFE_TOP + 400) / 2));
    expect(occupied.every((o) => y < o.top || y > o.bottom)).toBe(true);
  });

  it('sem nada na arte, o meio da área segura', () => {
    expect(freeBandCenter([])).toBe(Math.round((SAFE_TOP + STORY_H - SAFE_BOTTOM) / 2));
  });

  it('tudo ocupado: o meio da área segura', () => {
    expect(freeBandCenter([{ top: 0, bottom: STORY_H }])).toBe(Math.round((SAFE_TOP + STORY_H - SAFE_BOTTOM) / 2));
  });
});
