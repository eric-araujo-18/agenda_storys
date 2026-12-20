import { beforeEach, describe, expect, it } from 'vitest';
import { defaultWeekly, emptyAgenda, generateSlots, getDayInfo, makeDay, validateSchedule } from '../src/lib/schedule';
import { useAgenda, getAgendaData } from '../src/store/agenda';

describe('geração de horários', () => {
  it('rotina padrão: segunda 08h–18h com almoço, domingo 08h–12h (domingo é dia de trabalho)', () => {
    const w = defaultWeekly();
    expect(generateSlots(w[1]).map((s) => s.start)).toEqual([
      '08:00',
      '09:00',
      '10:00',
      '11:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
    expect(w[0].enabled).toBe(true);
    expect(generateSlots(w[0]).map((s) => s.start)).toEqual(['08:00', '09:00', '10:00', '11:00']);
    expect(generateSlots(w[5]).map((s) => s.start).at(-1)).toBe('16:00');
    expect(generateSlots(w[6]).length).toBe(6);
  });

  it('respeita duração, intervalo entre atendimentos e pausas', () => {
    const d = makeDay(true, [{ start: '08:00', end: '12:00' }], [], 45, 15);
    expect(generateSlots(d).map((s) => s.start)).toEqual(['08:00', '09:00', '10:00', '11:00']);
    const p = makeDay(true, [{ start: '09:00', end: '12:00' }], [{ start: '10:15', end: '10:45', label: 'Café' }], 30, 0);
    expect(generateSlots(p).map((s) => s.start)).toEqual(['09:00', '09:30', '10:45', '11:15']);
  });

  it('aceita mais de um período de trabalho', () => {
    const d = makeDay(true, [
      { start: '14:00', end: '16:00' },
      { start: '08:00', end: '10:00' },
    ]);
    expect(generateSlots(d).map((s) => s.start)).toEqual(['08:00', '09:00', '14:00', '15:00']);
  });

  it('valida configurações inválidas', () => {
    expect(validateSchedule(makeDay(true, [{ start: '10:00', end: '09:00' }])).length).toBeGreaterThan(0);
    expect(validateSchedule(makeDay(true, [{ start: '08:00', end: '12:00' }]))).toEqual([]);
  });

  it('folga específica e horário especial por data', () => {
    const a = emptyAgenda();
    a.overrides['2026-12-24'] = { off: true };
    a.overrides['2026-12-27'] = { schedule: makeDay(true, [{ start: '09:00', end: '11:00' }]) };
    expect(getDayInfo(a, '2026-12-24').working).toBe(false);
    expect(getDayInfo(a, '2026-12-24').dayOff).toBe(true);
    const sun = getDayInfo(a, '2026-12-27');
    expect(sun.custom).toBe(true);
    expect(sun.slots.map((s) => s.time)).toEqual(['09:00', '10:00']);
  });
});

describe('marcação de horários (store)', () => {
  beforeEach(() => useAgenda.getState().replaceAll(emptyAgenda()));

  it('tocar alterna disponível ⇄ ocupado, com desfazer/refazer', () => {
    const s = useAgenda.getState();
    s.toggleSlot('2026-12-21', '09:00');
    expect(getDayInfo(getAgendaData(), '2026-12-21').slots.find((x) => x.time === '09:00')?.status).toBe('busy');
    useAgenda.getState().toggleSlot('2026-12-21', '09:00');
    expect(getDayInfo(getAgendaData(), '2026-12-21').slots.find((x) => x.time === '09:00')?.status).toBe('available');
    useAgenda.getState().undo();
    expect(getDayInfo(getAgendaData(), '2026-12-21').slots.find((x) => x.time === '09:00')?.status).toBe('busy');
    useAgenda.getState().redo();
    expect(getDayInfo(getAgendaData(), '2026-12-21').slots.find((x) => x.time === '09:00')?.status).toBe('available');
  });

  it('operações em lote, liberar dia inteiro e copiar dia', () => {
    useAgenda.getState().setSlots(
      [
        { date: '2026-12-27', time: '08:00' },
        { date: '2026-12-27', time: '09:00' },
      ],
      'unavailable',
    );
    let sun = getDayInfo(getAgendaData(), '2026-12-27');
    expect(sun.slots.filter((s) => s.status === 'unavailable').length).toBe(2);
    useAgenda.getState().setDayStatus('2026-12-27', 'busy');
    sun = getDayInfo(getAgendaData(), '2026-12-27');
    expect(sun.slots.every((s) => s.status === 'busy')).toBe(true);
    useAgenda.getState().setDayStatus('2026-12-27', 'available');
    sun = getDayInfo(getAgendaData(), '2026-12-27');
    expect(sun.slots.every((s) => s.status === 'available')).toBe(true);

    useAgenda.getState().copyWeekday(6, [0]);
    expect(getAgendaData().weekly[0]).toEqual(getAgendaData().weekly[6]);
  });

  it('marcar e remover folga', () => {
    useAgenda.getState().setDayOff('2026-12-25', true);
    expect(getDayInfo(getAgendaData(), '2026-12-25').working).toBe(false);
    useAgenda.getState().setDayOff('2026-12-25', false);
    expect(getDayInfo(getAgendaData(), '2026-12-25').working).toBe(true);
  });
});
