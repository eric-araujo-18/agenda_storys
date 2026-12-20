/**
 * Utilitários de data puros. Todas as datas do aplicativo são tratadas como
 * "datas de calendário" locais no formato YYYY-MM-DD (DateKey), sem fuso,
 * para que o dia da semana sempre corresponda à data exibida — inclusive em
 * viradas de mês, de ano e em anos bissextos.
 */

export type DateKey = string;

export const WEEKDAY_LONG = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_MINI = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

export const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

/** Ordem de exibição da semana: segunda a domingo (domingo é um dia normal). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parts(key: DateKey): { year: number; month: number; day: number } {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

export function makeKey(year: number, month: number, day: number): DateKey {
  // Normaliza estouros (ex.: 32/12 -> 01/01 do ano seguinte) via UTC.
  const dt = new Date(Date.UTC(year, month - 1, day));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function toKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayKey(now: Date = new Date()): DateKey {
  return toKey(now);
}

/** Converte para Date local ao meio-dia (evita problemas de horário de verão). */
export function fromKey(key: DateKey): Date {
  const { year, month, day } = parts(key);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function utcDays(key: DateKey): number {
  const { year, month, day } = parts(key);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function addDays(key: DateKey, n: number): DateKey {
  const { year, month, day } = parts(key);
  return makeKey(year, month, day + n);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const { year, month, day } = parts(key);
  const target = new Date(Date.UTC(year, month - 1 + n, 1));
  const lastDay = daysInMonth(target.getUTCFullYear(), target.getUTCMonth() + 1);
  return makeKey(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(day, lastDay));
}

/** Diferença em dias (b - a). */
export function diffDays(a: DateKey, b: DateKey): number {
  return utcDays(b) - utcDays(a);
}

export function compareKeys(a: DateKey, b: DateKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 0 = domingo ... 6 = sábado (calculado em UTC, independente do fuso). */
export function weekdayOf(key: DateKey): number {
  const { year, month, day } = parts(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Início da semana (segunda-feira por padrão). */
export function startOfWeek(key: DateKey, weekStartsOn = 1): DateKey {
  const wd = weekdayOf(key);
  const delta = (wd - weekStartsOn + 7) % 7;
  return addDays(key, -delta);
}

export function startOfMonth(key: DateKey): DateKey {
  const { year, month } = parts(key);
  return makeKey(year, month, 1);
}

export function endOfMonth(key: DateKey): DateKey {
  const { year, month } = parts(key);
  return makeKey(year, month, daysInMonth(year, month));
}

export function rangeKeys(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  const n = diffDays(start, end);
  for (let i = 0; i <= n; i++) out.push(addDays(start, i));
  return out;
}

export function isWithin(key: DateKey, start: DateKey, end: DateKey): boolean {
  return key >= start && key <= end;
}

/** "21/12" */
export function formatDayMonth(key: DateKey): string {
  const { month, day } = parts(key);
  return `${pad(day)}/${pad(month)}`;
}

/** "21/12/2026" */
export function formatDayMonthYear(key: DateKey): string {
  const { year, month, day } = parts(key);
  return `${pad(day)}/${pad(month)}/${year}`;
}

/** Data de um dia conforme as preferências de exibição. Retorna '' quando oculta. */
export function formatDateLabel(key: DateKey, showDate: boolean, showYear: boolean): string {
  if (!showDate) return '';
  return showYear ? formatDayMonthYear(key) : formatDayMonth(key);
}

export function weekdayName(key: DateKey, format: 'long' | 'short' = 'long'): string {
  const wd = weekdayOf(key);
  return format === 'long' ? WEEKDAY_LONG[wd] : WEEKDAY_SHORT[wd];
}

export function monthName(key: DateKey): string {
  return MONTHS[parts(key).month - 1];
}

/** "sábado, 19 de dezembro" — usado na interface. */
export function formatHuman(key: DateKey, withYear = false): string {
  const { year, day } = parts(key);
  const base = `${WEEKDAY_LONG[weekdayOf(key)].toLowerCase()}, ${day} de ${monthName(key)}`;
  return withYear ? `${base} de ${year}` : base;
}

export type PeriodFormat = 'extenso' | 'curto' | 'mes';

/**
 * Período geral da agenda.
 *  extenso: "21 a 27 de dezembro de 2026"
 *  curto:   "21/12 a 27/12"
 *  mes:     "dezembro de 2026"
 */
export function formatPeriod(
  start: DateKey,
  end: DateKey,
  format: PeriodFormat,
  includeYear: boolean,
): string {
  const a = parts(start);
  const b = parts(end);
  const single = start === end;

  if (format === 'curto') {
    const f = (k: DateKey) => (includeYear ? formatDayMonthYear(k) : formatDayMonth(k));
    return single ? f(start) : `${f(start)} a ${f(end)}`;
  }

  if (format === 'mes') {
    const yearA = includeYear ? ` de ${a.year}` : '';
    const yearB = includeYear ? ` de ${b.year}` : '';
    const monthsBetween = (b.year - a.year) * 12 + (b.month - a.month);
    if (monthsBetween === 0) return `${MONTHS[a.month - 1]}${yearA}`;
    if (a.year !== b.year) {
      const sep = monthsBetween === 1 ? ' e ' : ' a ';
      return `${MONTHS[a.month - 1]}${yearA}${sep}${MONTHS[b.month - 1]}${yearB}`;
    }
    const sep = monthsBetween === 1 ? ' e ' : ' a ';
    return `${MONTHS[a.month - 1]}${sep}${MONTHS[b.month - 1]}${yearB}`;
  }

  // extenso
  const yearA = includeYear ? ` de ${a.year}` : '';
  const yearB = includeYear ? ` de ${b.year}` : '';
  if (single) return `${a.day} de ${MONTHS[a.month - 1]}${yearA}`;
  if (a.year === b.year && a.month === b.month) {
    return `${a.day} a ${b.day} de ${MONTHS[b.month - 1]}${yearB}`;
  }
  if (a.year === b.year) {
    return `${a.day} de ${MONTHS[a.month - 1]} a ${b.day} de ${MONTHS[b.month - 1]}${yearB}`;
  }
  return `${a.day} de ${MONTHS[a.month - 1]}${yearA} a ${b.day} de ${MONTHS[b.month - 1]}${yearB}`;
}

/** Converte "HH:MM" em minutos desde a meia-noite. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${pad(h)}:${pad(m)}`;
}

/** Calcula o domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function easterKey(year: number): DateKey {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeKey(year, month, day);
}

/** n-ésimo dia da semana de um mês (ex.: 2º domingo de maio). */
export function nthWeekdayOfMonth(year: number, month: number, weekday: number, n: number): DateKey {
  const first = makeKey(year, month, 1);
  const offset = (weekday - weekdayOf(first) + 7) % 7;
  return addDays(first, offset + (n - 1) * 7);
}
