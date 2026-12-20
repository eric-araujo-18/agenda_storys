import { describe, expect, it } from 'vitest';
import {
  WEEKDAY_LONG,
  addDays,
  addMonths,
  easterKey,
  formatDateLabel,
  formatPeriod,
  isDateKey,
  rangeKeys,
  startOfWeek,
  weekdayName,
  weekdayOf,
} from '../src/lib/dates';
import { defaultStoryPeriod, makePeriod, remainingMonth, remainingWeek, shiftPeriod, suggestThemes, suggestTitles } from '../src/lib/periods';

describe('datas', () => {
  it('21/12/2026 é segunda-feira e 27/12/2026 é domingo', () => {
    expect(weekdayName('2026-12-21')).toBe('Segunda-feira');
    expect(weekdayName('2026-12-25')).toBe('Sexta-feira');
    expect(weekdayName('2026-12-27')).toBe('Domingo');
  });

  it('o nome do dia corresponde à data em todos os dias de 2026 a 2028 (compara com Date)', () => {
    for (const k of rangeKeys('2026-01-01', '2028-12-31')) {
      const [y, m, d] = k.split('-').map(Number);
      expect(weekdayOf(k)).toBe(new Date(y, m - 1, d, 12).getDay());
    }
  });

  it('atravessa mudança de mês e de ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    const days = rangeKeys('2026-12-28', '2027-01-03');
    expect(days).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(days.map((d) => weekdayName(d))).toEqual([
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado',
      'Domingo',
    ]);
  });

  it('trata anos bissextos', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(isDateKey('2027-02-29')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
  });

  it('semana começa na segunda-feira', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28');
  });

  it('formata a data conforme as preferências (independentes)', () => {
    expect(formatDateLabel('2026-12-21', true, true)).toBe('21/12/2026');
    expect(formatDateLabel('2026-12-21', true, false)).toBe('21/12');
    expect(formatDateLabel('2026-12-21', false, true)).toBe('');
    expect(formatDateLabel('2026-12-21', false, false)).toBe('');
  });

  it('formata o período geral', () => {
    expect(formatPeriod('2026-12-21', '2026-12-27', 'extenso', true)).toBe('21 a 27 de dezembro de 2026');
    expect(formatPeriod('2026-12-21', '2026-12-27', 'extenso', false)).toBe('21 a 27 de dezembro');
    expect(formatPeriod('2026-12-21', '2026-12-27', 'curto', false)).toBe('21/12 a 27/12');
    expect(formatPeriod('2026-12-21', '2026-12-27', 'mes', true)).toBe('dezembro de 2026');
    expect(formatPeriod('2026-12-28', '2027-01-03', 'extenso', true)).toBe(
      '28 de dezembro de 2026 a 3 de janeiro de 2027',
    );
    expect(formatPeriod('2026-11-30', '2026-12-06', 'extenso', true)).toBe('30 de novembro a 6 de dezembro de 2026');
    expect(formatPeriod('2026-12-28', '2027-01-03', 'mes', true)).toBe('dezembro de 2026 e janeiro de 2027');
    expect(formatPeriod('2026-12-21', '2026-12-21', 'extenso', true)).toBe('21 de dezembro de 2026');
  });

  it('calcula a Páscoa', () => {
    expect(easterKey(2026)).toBe('2026-04-05');
    expect(easterKey(2027)).toBe('2027-03-28');
  });

  it('WEEKDAY_LONG inclui domingo como dia normal', () => {
    expect(WEEKDAY_LONG).toContain('Domingo');
  });
});

describe('períodos', () => {
  it('cria semana, 15 dias e mês', () => {
    expect(makePeriod('week', '2026-12-23')).toEqual({ mode: 'week', start: '2026-12-21', end: '2026-12-27' });
    expect(makePeriod('fortnight', '2026-12-21')).toEqual({ mode: 'fortnight', start: '2026-12-21', end: '2027-01-04' });
    expect(makePeriod('month', '2027-02-10')).toEqual({ mode: 'month', start: '2027-02-01', end: '2027-02-28' });
  });

  it('ao mudar a semana as datas são recalculadas', () => {
    const w = makePeriod('week', '2026-12-21');
    const next = shiftPeriod(w, 1);
    expect(next).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(shiftPeriod(next, -1)).toEqual(w);
    const m = shiftPeriod(makePeriod('month', '2026-12-05'), 1);
    expect(m).toEqual({ mode: 'month', start: '2027-01-01', end: '2027-01-31' });
  });

  it('"esta semana" e "este mês" começam hoje (sem dias que já passaram)', () => {
    expect(remainingWeek('2026-12-23')).toEqual({ mode: 'week', start: '2026-12-23', end: '2026-12-27' });
    expect(remainingMonth('2026-12-23')).toEqual({ mode: 'month', start: '2026-12-23', end: '2026-12-31' });
    // ao avançar, volta a ser a semana inteira seguinte
    expect(shiftPeriod(remainingWeek('2026-12-23'), 1)).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
  });

  it('período padrão: resto da semana, ou a próxima semana no sábado e no domingo', () => {
    expect(defaultStoryPeriod('2026-12-21')).toEqual({ mode: 'week', start: '2026-12-21', end: '2026-12-27' });
    expect(defaultStoryPeriod('2026-12-24')).toEqual({ mode: 'week', start: '2026-12-24', end: '2026-12-27' });
    expect(defaultStoryPeriod('2026-12-26')).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(defaultStoryPeriod('2026-12-27')).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
  });

  it('sugere títulos conforme a ocupação', () => {
    const w = makePeriod('week', '2026-12-21');
    expect(suggestTitles(w, { available: 1, busy: 20, unavailable: 0, total: 21 })[0]).toBe('ÚLTIMOS HORÁRIOS!');
    expect(suggestTitles(w, { available: 20, busy: 0, unavailable: 0, total: 20 })[0]).toBe('AGENDA ABERTA!');
  });

  it('recomenda Natal, Ano Novo e Verão em dezembro (sem trocar o modelo)', () => {
    const s = suggestThemes('2026-12-19').map((x) => x.theme);
    expect(s).toContain('natal');
    expect(s).toContain('anonovo');
    expect(s).toContain('verao');
  });
});
