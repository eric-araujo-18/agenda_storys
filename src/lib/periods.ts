import {
  type DateKey,
  addDays,
  addMonths,
  diffDays,
  endOfMonth,
  formatDayMonth,
  formatPeriod,
  monthName,
  startOfMonth,
  startOfWeek,
  weekdayName,
  weekdayOf,
  easterKey,
  makeKey,
  nthWeekdayOfMonth,
  parts,
} from './dates';
import type { StatusCounts } from './schedule';

export type PeriodMode = 'day' | 'week' | 'fortnight' | 'month' | 'custom';

export interface Period {
  mode: PeriodMode;
  start: DateKey;
  end: DateKey;
}

export const PERIOD_LABELS: Record<PeriodMode, string> = {
  day: 'Um dia',
  week: 'Semana',
  fortnight: '15 dias',
  month: 'Mês',
  custom: 'Personalizado',
};

/** Cria um período a partir de uma data de referência. */
export function makePeriod(mode: PeriodMode, ref: DateKey, customEnd?: DateKey): Period {
  switch (mode) {
    case 'day':
      return { mode, start: ref, end: ref };
    case 'week': {
      const start = startOfWeek(ref, 1);
      return { mode, start, end: addDays(start, 6) };
    }
    case 'fortnight':
      return { mode, start: ref, end: addDays(ref, 14) };
    case 'month':
      return { mode, start: startOfMonth(ref), end: endOfMonth(ref) };
    case 'custom': {
      const end = customEnd && customEnd >= ref ? customEnd : addDays(ref, 6);
      return { mode, start: ref, end };
    }
  }
}

/** Restante da semana atual, a partir de hoje (sem dias que já passaram). */
export function remainingWeek(today: DateKey): Period {
  return { mode: 'week', start: today, end: addDays(startOfWeek(today, 1), 6) };
}

/** Restante do mês atual, a partir de hoje. */
export function remainingMonth(today: DateKey): Period {
  return { mode: 'month', start: today, end: endOfMonth(today) };
}

/** Sábado e domingo: a semana que interessa é a próxima. */
export function isWeekendRef(today: DateKey): boolean {
  const wd = weekdayOf(today);
  return wd === 6 || wd === 0;
}

/** Período padrão de um novo Story: o restante desta semana ou, no fim de semana, a próxima semana. */
export function defaultStoryPeriod(today: DateKey): Period {
  return isWeekendRef(today) ? makePeriod('week', addDays(today, 7)) : remainingWeek(today);
}

/** Avança/retrocede o período mantendo o tipo (semana seguinte, mês anterior...). */
export function shiftPeriod(p: Period, direction: 1 | -1): Period {
  switch (p.mode) {
    case 'day':
      return makePeriod('day', addDays(p.start, direction));
    case 'week':
      return makePeriod('week', addDays(p.start, 7 * direction));
    case 'fortnight':
      return makePeriod('fortnight', addDays(p.start, 15 * direction));
    case 'month':
      return makePeriod('month', addMonths(p.start, direction));
    case 'custom': {
      const len = diffDays(p.start, p.end) + 1;
      return { mode: 'custom', start: addDays(p.start, len * direction), end: addDays(p.end, len * direction) };
    }
  }
}

export function periodLength(p: Period): number {
  return diffDays(p.start, p.end) + 1;
}

export function describePeriod(p: Period): string {
  if (p.start === p.end) return `${weekdayName(p.start)}, ${formatDayMonth(p.start)}`;
  return formatPeriod(p.start, p.end, 'extenso', true);
}

export const TITLE_PRESETS = [
  'AGENDA ABERTA!',
  'HORÁRIOS DISPONÍVEIS',
  'AGENDA DA SEMANA',
  'ÚLTIMOS HORÁRIOS!',
  'GARANTA SEU HORÁRIO!',
  'AGENDA LIBERADA',
  'MINHA AGENDA',
  'VAGAS DA SEMANA',
];

/** Título que combina com o período (ou null quando não há um título natural). */
export function periodTitle(p: Period): string | null {
  switch (p.mode) {
    case 'week':
      return 'AGENDA DA SEMANA';
    case 'month':
      return `AGENDA DE ${monthName(p.start).toLocaleUpperCase('pt-BR')}`;
    case 'fortnight':
      return 'PRÓXIMOS 15 DIAS';
    case 'day':
      return `HORÁRIOS DE ${weekdayName(p.start).split('-')[0].toLocaleUpperCase('pt-BR')}`;
    default:
      return null;
  }
}

const AUTO_TITLES = [
  /^AGENDA DA SEMANA$/,
  /^AGENDA DE (JANEIRO|FEVEREIRO|MARÇO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)$/,
  /^PRÓXIMOS 15 DIAS$/,
  /^HORÁRIOS DE (SEGUNDA|TERÇA|QUARTA|QUINTA|SEXTA|SÁBADO|DOMINGO)$/,
];
const AUTO_SUBTITLES: Partial<Record<PeriodMode, string>> = {
  week: 'Horários da semana',
  month: 'Horários do mês',
  fortnight: 'Horários da quinzena',
  day: 'Horários do dia',
};

function keepCase(original: string, next: string): string {
  if (original === original.toLocaleUpperCase('pt-BR')) return next.toLocaleUpperCase('pt-BR');
  const lower = next.toLocaleLowerCase('pt-BR');
  return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
}

/**
 * Título/subtítulo automático para o novo período, quando o texto atual é um
 * dos títulos automáticos ("AGENDA DA SEMANA" num Story do mês vira "AGENDA
 * DE DEZEMBRO"). Textos escritos pelo usuário nunca mudam (devolve null).
 */
export function retitleForPeriod(text: string, p: Period, kind: 'title' | 'subtitle'): string | null {
  const t = text.trim();
  if (kind === 'title') {
    if (!AUTO_TITLES.some((re) => re.test(t.toLocaleUpperCase('pt-BR')))) return null;
    const next = periodTitle(p);
    if (!next) return null;
    const out = keepCase(t, next);
    return out === t ? null : out;
  }
  if (!Object.values(AUTO_SUBTITLES).some((s) => s.toLocaleLowerCase('pt-BR') === t.toLocaleLowerCase('pt-BR'))) return null;
  const next = AUTO_SUBTITLES[p.mode];
  if (!next) return null;
  const out = keepCase(t, next);
  return out === t ? null : out;
}

export const CTA_PRESETS = [
  'Agende pelo WhatsApp!',
  'Chame no direct para agendar',
  'Garanta já o seu horário',
  'Vagas limitadas — reserve agora',
  'Toque no link e agende',
];

/** Sugere títulos com base no período e na ocupação real da agenda. */
export function suggestTitles(p: Period, counts: StatusCounts): string[] {
  const out: string[] = [];
  const freeRatio = counts.total ? counts.available / counts.total : 0;
  if (counts.total > 0 && counts.available === 0) out.push('AGENDA LOTADA!');
  else if (counts.total > 0 && (freeRatio <= 0.25 || counts.available <= 3)) out.push('ÚLTIMOS HORÁRIOS!');
  else if (freeRatio >= 0.9) out.push('AGENDA ABERTA!');
  const natural = periodTitle(p);
  if (natural) out.push(natural);
  for (const t of TITLE_PRESETS) if (!out.includes(t)) out.push(t);
  return out.slice(0, 8);
}

/* ------------------------------------------------------------------------ */
/* Temas sazonais e datas comemorativas (Brasil — hemisfério sul)            */
/* ------------------------------------------------------------------------ */

export type ThemeId =
  | 'verao'
  | 'outono'
  | 'inverno'
  | 'primavera'
  | 'carnaval'
  | 'pascoa'
  | 'maes'
  | 'namorados'
  | 'juninas'
  | 'pais'
  | 'halloween'
  | 'blackfriday'
  | 'natal'
  | 'anonovo';

export const THEME_LABELS: Record<ThemeId, string> = {
  verao: 'Verão',
  outono: 'Outono',
  inverno: 'Inverno',
  primavera: 'Primavera',
  carnaval: 'Carnaval',
  pascoa: 'Páscoa',
  maes: 'Dia das Mães',
  namorados: 'Dia dos Namorados',
  juninas: 'Festas Juninas',
  pais: 'Dia dos Pais',
  halloween: 'Halloween',
  blackfriday: 'Black Friday',
  natal: 'Natal',
  anonovo: 'Ano Novo',
};

export type StyleId =
  | 'luxuoso'
  | 'minimalista'
  | 'moderno'
  | 'delicado'
  | 'feminino'
  | 'masculino'
  | 'elegante'
  | 'divertido'
  | 'sofisticado'
  | 'corporativo';

export const STYLE_LABELS: Record<StyleId, string> = {
  luxuoso: 'Luxuoso',
  minimalista: 'Minimalista',
  moderno: 'Moderno',
  delicado: 'Delicado',
  feminino: 'Feminino',
  masculino: 'Masculino',
  elegante: 'Elegante',
  divertido: 'Divertido',
  sofisticado: 'Sofisticado',
  corporativo: 'Corporativo',
};

interface Occasion {
  theme: ThemeId;
  date: DateKey;
  label: string;
}

function occasionsForYear(year: number): Occasion[] {
  const easter = easterKey(year);
  const carnival = addDays(easter, -47);
  const thanksgiving = nthWeekdayOfMonth(year, 11, 4, 4);
  return [
    { theme: 'anonovo', date: makeKey(year, 1, 1), label: 'Ano Novo' },
    { theme: 'carnaval', date: carnival, label: 'Carnaval' },
    { theme: 'pascoa', date: easter, label: 'Páscoa' },
    { theme: 'maes', date: nthWeekdayOfMonth(year, 5, 0, 2), label: 'Dia das Mães' },
    { theme: 'namorados', date: makeKey(year, 6, 12), label: 'Dia dos Namorados' },
    { theme: 'juninas', date: makeKey(year, 6, 24), label: 'Festas Juninas' },
    { theme: 'pais', date: nthWeekdayOfMonth(year, 8, 0, 2), label: 'Dia dos Pais' },
    { theme: 'halloween', date: makeKey(year, 10, 31), label: 'Halloween' },
    { theme: 'blackfriday', date: addDays(thanksgiving, 1), label: 'Black Friday' },
    { theme: 'natal', date: makeKey(year, 12, 25), label: 'Natal' },
    { theme: 'anonovo', date: makeKey(year + 1, 1, 1), label: 'Ano Novo' },
  ];
}

export function seasonOf(date: DateKey): ThemeId {
  const { month, day } = parts(date);
  const md = month * 100 + day;
  if (md >= 1221 || md < 320) return 'verao';
  if (md < 621) return 'outono';
  if (md < 923) return 'inverno';
  return 'primavera';
}

export interface ThemeSuggestion {
  theme: ThemeId;
  reason: string;
  daysUntil: number;
}

/**
 * Recomenda temas para a época (datas comemorativas nos próximos 35 dias e a
 * estação atual). Apenas sugere — nunca altera o modelo escolhido.
 */
export function suggestThemes(today: DateKey): ThemeSuggestion[] {
  const { year } = parts(today);
  const out: ThemeSuggestion[] = [];
  const all = [...occasionsForYear(year - 1), ...occasionsForYear(year)];
  for (const o of all) {
    const until = diffDays(today, o.date);
    const windowBefore = o.theme === 'juninas' ? 30 : 35;
    if (until >= -2 && until <= windowBefore && !out.some((s) => s.theme === o.theme)) {
      out.push({
        theme: o.theme,
        daysUntil: until,
        reason:
          until > 1
            ? `${o.label} em ${until} dias`
            : until === 1
              ? `${o.label} é amanhã`
              : until === 0
                ? `Hoje é ${o.label}`
                : `${o.label} foi há ${-until} dia${until === -1 ? '' : 's'}`,
      });
    }
  }
  out.sort((a, b) => a.daysUntil - b.daysUntil);
  const season = seasonOf(today);
  if (!out.some((s) => s.theme === season)) {
    out.push({ theme: season, daysUntil: 0, reason: `Estação: ${THEME_LABELS[season]}` });
  }
  // Ex.: no fim de dezembro o verão começa em 21/12.
  const nextSeason = seasonOf(addDays(today, 10));
  if (nextSeason !== season && !out.some((s) => s.theme === nextSeason)) {
    out.push({ theme: nextSeason, daysUntil: 10, reason: `${THEME_LABELS[nextSeason]} está chegando` });
  }
  return out;
}
