/**
 * Regras de horários: geração de horários a partir da rotina semanal,
 * folgas/horários especiais por data e estado de cada horário.
 * Módulo puro — não conhece nada da composição gráfica.
 */
import {
  type DateKey,
  WEEK_ORDER,
  fromMinutes,
  rangeKeys,
  toMinutes,
  weekdayOf,
} from './dates';

export type SlotStatus = 'available' | 'busy' | 'unavailable';

export interface TimeRange {
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface Pause extends TimeRange {
  label: string;
}

export interface DaySchedule {
  enabled: boolean;
  /** Um ou mais períodos de trabalho (ex.: manhã e tarde). */
  periods: TimeRange[];
  /** Duração do atendimento em minutos. */
  duration: number;
  /** Intervalo entre atendimentos em minutos. */
  gap: number;
  /** Pausas dentro dos períodos (almoço, café...). */
  pauses: Pause[];
}

export interface DateOverride {
  /** Folga específica nesta data. */
  off?: boolean;
  /** Horário especial nesta data (substitui a rotina semanal). */
  schedule?: DaySchedule;
}

export interface AgendaData {
  /** Índice 0 = domingo ... 6 = sábado. */
  weekly: DaySchedule[];
  overrides: Record<DateKey, DateOverride>;
  /** Somente horários que não estão "disponíveis" são registrados. */
  statuses: Record<DateKey, Record<string, Exclude<SlotStatus, 'available'>>>;
}

export interface Slot {
  time: string;
  end: string;
  status: SlotStatus;
}

export interface DayInfo {
  date: DateKey;
  weekday: number;
  /** Dia de atendimento (rotina ou horário especial) e não está de folga. */
  working: boolean;
  /** Folga específica marcada para esta data. */
  dayOff: boolean;
  /** Usa horário especial em vez da rotina semanal. */
  custom: boolean;
  slots: Slot[];
}

export const DURATION_OPTIONS = [15, 20, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180];
export const GAP_OPTIONS = [0, 5, 10, 15, 20, 30, 45, 60];

export function makeDay(
  enabled: boolean,
  periods: TimeRange[],
  pauses: Pause[] = [],
  duration = 60,
  gap = 0,
): DaySchedule {
  return { enabled, periods, duration, gap, pauses };
}

/** Rotina inicial editável (exemplo do enunciado): domingo é dia de trabalho. */
export function defaultWeekly(): DaySchedule[] {
  const lunch: Pause[] = [{ start: '12:00', end: '13:00', label: 'Almoço' }];
  const weekday = () => makeDay(true, [{ start: '08:00', end: '18:00' }], lunch.map((p) => ({ ...p })));
  return [
    makeDay(true, [{ start: '08:00', end: '12:00' }]), // domingo
    weekday(), // segunda
    weekday(), // terça
    weekday(), // quarta
    weekday(), // quinta
    makeDay(true, [{ start: '08:00', end: '17:00' }], lunch.map((p) => ({ ...p }))), // sexta
    makeDay(true, [{ start: '08:00', end: '14:00' }]), // sábado
  ];
}

export function emptyAgenda(): AgendaData {
  return { weekly: defaultWeekly(), overrides: {}, statuses: {} };
}

export interface ScheduleProblem {
  message: string;
}

/** Valida uma configuração de dia; retorna problemas legíveis. */
export function validateSchedule(s: DaySchedule): ScheduleProblem[] {
  const problems: ScheduleProblem[] = [];
  if (!s.enabled) return problems;
  if (s.periods.length === 0) problems.push({ message: 'Adicione pelo menos um período de trabalho.' });
  if (!(s.duration >= 5)) problems.push({ message: 'A duração do atendimento deve ter pelo menos 5 minutos.' });
  const sorted = [...s.periods].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  sorted.forEach((p, i) => {
    if (toMinutes(p.end) <= toMinutes(p.start)) {
      problems.push({ message: `O período ${p.start}–${p.end} termina antes de começar.` });
    } else if (toMinutes(p.end) - toMinutes(p.start) < s.duration) {
      problems.push({ message: `O período ${p.start}–${p.end} é menor que a duração do atendimento.` });
    }
    const next = sorted[i + 1];
    if (next && toMinutes(next.start) < toMinutes(p.end)) {
      problems.push({ message: `Os períodos ${p.start}–${p.end} e ${next.start}–${next.end} se sobrepõem.` });
    }
  });
  s.pauses.forEach((p) => {
    if (toMinutes(p.end) <= toMinutes(p.start)) {
      problems.push({ message: `A pausa ${p.label || ''} ${p.start}–${p.end} é inválida.`.replace('  ', ' ') });
    }
  });
  return problems;
}

/** Gera os horários de atendimento de uma configuração de dia. */
export function generateSlots(s: DaySchedule): TimeRange[] {
  if (!s.enabled || !(s.duration >= 5)) return [];
  const pauses = s.pauses
    .map((p) => ({ start: toMinutes(p.start), end: toMinutes(p.end) }))
    .filter((p) => p.end > p.start);
  const out: TimeRange[] = [];
  const seen = new Set<number>();
  const periods = [...s.periods]
    .map((p) => ({ start: toMinutes(p.start), end: toMinutes(p.end) }))
    .filter((p) => p.end > p.start)
    .sort((a, b) => a.start - b.start);

  for (const period of periods) {
    let t = period.start;
    let guard = 0;
    while (t + s.duration <= period.end && guard++ < 500) {
      const end = t + s.duration;
      const clash = pauses.find((p) => t < p.end && end > p.start);
      if (clash) {
        t = clash.end;
        continue;
      }
      if (!seen.has(t)) {
        seen.add(t);
        out.push({ start: fromMinutes(t), end: fromMinutes(end) });
      }
      t = end + Math.max(0, s.gap);
    }
  }
  return out.sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

export function scheduleFor(data: AgendaData, date: DateKey): { schedule: DaySchedule; custom: boolean } {
  const override = data.overrides[date];
  if (override?.schedule) return { schedule: override.schedule, custom: true };
  return { schedule: data.weekly[weekdayOf(date)], custom: false };
}

export function getDayInfo(data: AgendaData, date: DateKey): DayInfo {
  const weekday = weekdayOf(date);
  const override = data.overrides[date];
  const dayOff = !!override?.off;
  const { schedule, custom } = scheduleFor(data, date);
  const ranges = dayOff ? [] : generateSlots(schedule);
  const marks = data.statuses[date] ?? {};
  const slots: Slot[] = ranges.map((r) => ({ time: r.start, end: r.end, status: marks[r.start] ?? 'available' }));
  return {
    date,
    weekday,
    working: !dayOff && schedule.enabled && slots.length > 0,
    dayOff,
    custom,
    slots,
  };
}

export function getDays(data: AgendaData, start: DateKey, end: DateKey): DayInfo[] {
  return rangeKeys(start, end).map((d) => getDayInfo(data, d));
}

export interface StatusCounts {
  available: number;
  busy: number;
  unavailable: number;
  total: number;
}

export function countStatuses(days: DayInfo[]): StatusCounts {
  const c: StatusCounts = { available: 0, busy: 0, unavailable: 0, total: 0 };
  for (const d of days) {
    for (const s of d.slots) {
      c[s.status]++;
      c.total++;
    }
  }
  return c;
}

/** Próximo estado ao tocar um horário: disponível ⇄ ocupado; indisponível → disponível. */
export function nextStatusOnTap(current: SlotStatus): SlotStatus {
  return current === 'available' ? 'busy' : 'available';
}

export function summarizeSchedule(s: DaySchedule): string {
  if (!s.enabled) return 'Não atende';
  const periods = s.periods.map((p) => `${p.start}–${p.end}`).join(', ');
  const n = generateSlots(s).length;
  return `${periods} · ${s.duration} min · ${n} horário${n === 1 ? '' : 's'}`;
}

export { WEEK_ORDER };
