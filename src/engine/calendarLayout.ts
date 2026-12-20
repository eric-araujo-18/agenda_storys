/**
 * Composição automática do calendário. Converte os dias/horários da agenda em
 * primitivas gráficas (retângulos, textos, círculos) dentro da caixa do
 * elemento "Agenda", escolhendo o maior tamanho de fonte legível e o número de
 * colunas que cabem — sem cortar textos. Puro e testável: a medição de texto
 * é injetada.
 */
import type { SlotStatus } from '../lib/schedule';
import type { DateKey } from '../lib/dates';
import { readableOn, withAlpha } from '../lib/color';
import type { CalendarStyle } from './types';

export interface CalSlot {
  time: string;
  status: SlotStatus;
}

export interface CalDay {
  date: DateKey;
  name: string;
  /** Data já formatada conforme as preferências ('' quando oculta). */
  dateLabel: string;
  closed: boolean;
  slots: CalSlot[];
}

export interface FontSpec {
  family: string;
  size: number;
  bold: boolean;
}

export type Measure = (text: string, font: FontSpec) => number;

export type Prim =
  | {
      kind: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      fill?: string;
      radius?: number;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      kind: 'text';
      x: number;
      y: number;
      w: number;
      text: string;
      size: number;
      family: string;
      bold: boolean;
      fill: string;
      align: 'left' | 'center' | 'right';
    }
  | { kind: 'circle'; x: number; y: number; r: number; fill: string }
  | { kind: 'line'; points: number[]; stroke: string; width: number };

export interface CalendarLayout {
  /** Todos os horários cabem com texto legível (>= MIN_FONT). */
  fits: boolean;
  /**
   * Não havia tamanho legível que coubesse: o texto foi reduzido abaixo do
   * mínimo para que nenhum horário ficasse escondido (a verificação avisa).
   */
  squeezed?: boolean;
  fontSize: number;
  columns: number;
  contentHeight: number;
  overflowBy: number;
  prims: Prim[];
  dayCount: number;
  emptyReason?: string;
}

export const MIN_FONT = 24;
/** Menor tamanho usado ao reduzir a agenda para caber inteira na caixa. */
export const SQUEEZE_MIN_FONT = 10;

export interface LayoutOptions {
  /**
   * Só responde se cabe legível, sem montar o desenho de reserva (mais rápido;
   * usado para decidir a divisão em vários Stories).
   */
  probe?: boolean;
}
export const STATUS_LABEL: Record<SlotStatus, string> = {
  available: 'Disponível',
  busy: 'Ocupado',
  unavailable: 'Indisponível',
};

interface Ctx {
  style: CalendarStyle;
  measure: Measure;
  W: number;
  H: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function upper(style: CalendarStyle, s: string) {
  return style.uppercase ? s.toLocaleUpperCase('pt-BR') : s;
}

function visibleSlots(day: CalDay, style: CalendarStyle): CalSlot[] {
  return style.onlyAvailable ? day.slots.filter((s) => s.status === 'available') : day.slots;
}

/* ---------------------------- blocos de dia ------------------------------ */

interface Block {
  height: number;
  draw: (x: number, y: number, w: number, out: Prim[]) => void;
}

function headerText(day: CalDay, style: CalendarStyle) {
  return upper(style, day.name);
}

function buildDayBlock(day: CalDay, f: number, colW: number, c: Ctx): Block | null {
  const { style, measure } = c;
  const hf = Math.round(f * 1.12);
  const card = style.dayCard.enabled;
  const pad = card ? Math.round(f * 0.65) : 0;
  const inner = colW - pad * 2;
  const name = headerText(day, style);
  const nameW = measure(name, { family: style.headerFontFamily, size: hf, bold: true });

  // Cabeçalho: em linha ("SEGUNDA-FEIRA — 21/12") ou empilhado (data abaixo).
  let stacked = style.headerFormat === 'stacked' && !!day.dateLabel;
  const dateF = stacked ? Math.round(f * 0.92) : hf;
  const inlineText = day.dateLabel ? `${name} — ${day.dateLabel}` : name;
  if (!stacked) {
    const w = measure(inlineText, { family: style.headerFontFamily, size: hf, bold: true });
    if (w > inner) {
      if (!day.dateLabel) return null;
      stacked = true; // não cabe em linha: empilha automaticamente
    }
  }
  if (stacked) {
    const dw = measure(day.dateLabel, { family: style.fontFamily, size: Math.round(f * 0.92), bold: false });
    if (nameW > inner || dw > inner) return null;
  }
  const headerH = stacked ? Math.round(hf * 1.2 + f * 0.92 * 1.25) : Math.round(hf * 1.25);
  const headerGap = Math.round(f * 0.45);

  const slots = visibleSlots(day, style);
  const isList = style.layout === 'list';
  const chipH = Math.round(isList ? f * 1.5 : f * 1.75);
  const gap = Math.round(isList ? f * 0.15 : f * 0.38);
  const colGap = Math.round(isList ? f * 0.9 : f * 0.38);
  const padX = isList ? 0 : Math.round(f * 0.5);
  const dotR = r1(f * 0.27);
  const showDot = isList || style.chipStyle !== 'filled';
  const timeW = Math.max(
    measure('00:00', { family: style.fontFamily, size: f, bold: true }),
    ...slots.map((s) => measure(s.time, { family: style.fontFamily, size: f, bold: true })),
  );
  const statusW =
    isList && style.showStatusText
      ? Math.max(
          ...slots.map((s) => measure(` — ${STATUS_LABEL[s.status]}`, { family: style.fontFamily, size: f, bold: false })),
          0,
        )
      : 0;
  const dotSpace = showDot ? dotR * 2 + f * 0.32 : 0;
  const itemW = Math.ceil(padX * 2 + dotSpace + timeW + statusW + (isList ? 0 : 2));
  if (itemW > inner) return null;
  const perRow = Math.max(1, Math.floor((inner + colGap) / (itemW + colGap)));

  let bodyH: number;
  let message = '';
  if (day.closed) {
    message = 'Sem atendimento';
    bodyH = chipH;
  } else if (slots.length === 0) {
    message = style.onlyAvailable && day.slots.length ? 'Sem horários disponíveis' : 'Sem horários';
    bodyH = chipH;
  } else {
    const rows = Math.ceil(slots.length / perRow);
    bodyH = rows * chipH + (rows - 1) * gap;
  }
  if (message) {
    const mw = measure(message, { family: style.fontFamily, size: Math.round(f * 0.9), bold: false });
    if (mw > inner) return null;
  }

  const height = pad + headerH + headerGap + bodyH + pad;
  const centered = style.align === 'center';

  const draw = (x: number, y: number, w: number, out: Prim[]) => {
    if (card) {
      out.push({
        kind: 'rect',
        x,
        y,
        w,
        h: height,
        fill: withAlpha(style.dayCard.fill, style.dayCard.opacity),
        radius: style.dayCard.radius,
      });
    }
    const ix = x + pad;
    const iw = w - pad * 2;
    let cy = y + pad;
    const align = centered ? 'center' : 'left';
    if (stacked) {
      out.push({ kind: 'text', x: ix, y: cy, w: iw, text: name, size: hf, family: style.headerFontFamily, bold: true, fill: style.headerColor, align });
      cy += Math.round(hf * 1.2);
      out.push({
        kind: 'text',
        x: ix,
        y: cy,
        w: iw,
        text: day.dateLabel,
        size: dateF,
        family: style.fontFamily,
        bold: false,
        fill: style.headerColor,
        align,
      });
      cy = y + pad + headerH;
    } else {
      out.push({
        kind: 'text',
        x: ix,
        y: cy + Math.round((headerH - hf) / 2),
        w: iw,
        text: inlineText,
        size: hf,
        family: style.headerFontFamily,
        bold: true,
        fill: style.headerColor,
        align,
      });
      cy += headerH;
    }
    cy += headerGap;

    if (message) {
      const ms = Math.round(f * 0.9);
      out.push({
        kind: 'text',
        x: ix,
        y: cy + Math.round((chipH - ms) / 2),
        w: iw,
        text: message,
        size: ms,
        family: style.fontFamily,
        bold: false,
        fill: withAlpha(style.textColor, 0.7),
        align,
      });
      return;
    }

    const rowsCount = Math.ceil(slots.length / perRow);
    for (let r = 0; r < rowsCount; r++) {
      const rowItems = slots.slice(r * perRow, (r + 1) * perRow);
      const rowW = rowItems.length * itemW + (rowItems.length - 1) * colGap;
      let sx = centered ? ix + (iw - rowW) / 2 : ix;
      const sy = cy + r * (chipH + gap);
      for (const s of rowItems) {
        drawItem(out, s, sx, sy, itemW, chipH, f, dotR, showDot, padX, c, isList);
        sx += itemW + colGap;
      }
    }
  };
  return { height, draw };
}

function drawItem(
  out: Prim[],
  s: CalSlot,
  x: number,
  y: number,
  w: number,
  h: number,
  f: number,
  dotR: number,
  showDot: boolean,
  padX: number,
  c: Ctx,
  isList: boolean,
) {
  const { style, measure } = c;
  const color = style.colors[s.status];
  let textFill = style.textColor;
  if (!isList) {
    if (style.chipStyle === 'filled') {
      out.push({ kind: 'rect', x, y, w, h, fill: color, radius: h / 2 });
      textFill = readableOn(color);
    } else if (style.chipStyle === 'soft') {
      out.push({ kind: 'rect', x, y, w, h, fill: withAlpha(color, 0.16), radius: h / 2, stroke: withAlpha(color, 0.5), strokeWidth: Math.max(1.5, f * 0.05) });
    } else {
      out.push({ kind: 'rect', x, y, w, h, radius: h / 2, stroke: color, strokeWidth: Math.max(2, f * 0.08) });
    }
  }
  let tx = x + padX;
  if (showDot) {
    out.push({ kind: 'circle', x: tx + dotR, y: y + h / 2, r: dotR, fill: color });
    tx += dotR * 2 + f * 0.32;
  }
  const label = isList && style.showStatusText ? `${s.time} — ${STATUS_LABEL[s.status]}` : s.time;
  const tw = measure(label, { family: style.fontFamily, size: f, bold: true });
  out.push({
    kind: 'text',
    x: tx,
    y: y + (h - f) / 2,
    w: Math.ceil(tw) + 4,
    text: label,
    size: f,
    family: style.fontFamily,
    bold: true,
    fill: s.status === 'unavailable' && style.chipStyle !== 'filled' ? withAlpha(textFill, 0.55) : textFill,
    align: 'left',
  });
  if (s.status === 'busy' && style.busyStrike) {
    const timeW = measure(s.time, { family: style.fontFamily, size: f, bold: true });
    out.push({
      kind: 'line',
      points: [tx - 2, y + h / 2, tx + timeW + 2, y + h / 2],
      stroke: style.chipStyle === 'filled' ? textFill : color,
      width: Math.max(2, f * 0.08),
    });
  }
}

/* ------------------------------- legenda --------------------------------- */

function legendLayout(f: number, c: Ctx) {
  const { style, measure } = c;
  const ls = Math.round(f * 0.85);
  const items: SlotStatus[] = ['available', 'busy', 'unavailable'];
  const dotR = r1(ls * 0.32);
  const itemGap = Math.round(ls * 1.1);
  const widths = items.map((s) => dotR * 2 + ls * 0.35 + measure(STATUS_LABEL[s], { family: style.fontFamily, size: ls, bold: false }));
  const total = widths.reduce((a, b) => a + b, 0) + itemGap * (items.length - 1);
  const card = style.dayCard.enabled;
  const height = Math.round(ls * 1.6);
  const cardPad = card ? Math.round(ls * 0.8) : 0;
  return {
    height,
    width: total + cardPad * 2,
    draw(x: number, y: number, w: number, out: Prim[]) {
      let cx = x + (w - total) / 2;
      if (card) {
        // A legenda ganha o mesmo cartão dos dias: continua legível sobre fotos e fundos estampados.
        out.push({
          kind: 'rect',
          x: cx - cardPad,
          y,
          w: total + cardPad * 2,
          h: height,
          fill: withAlpha(style.dayCard.fill, style.dayCard.opacity),
          radius: Math.min(style.dayCard.radius, height / 2),
        });
      }
      items.forEach((s, i) => {
        out.push({ kind: 'circle', x: cx + dotR, y: y + height / 2, r: dotR, fill: style.colors[s] });
        out.push({
          kind: 'text',
          x: cx + dotR * 2 + ls * 0.35,
          y: y + (height - ls) / 2,
          w: Math.ceil(widths[i]),
          text: STATUS_LABEL[s],
          size: ls,
          family: style.fontFamily,
          bold: false,
          fill: style.textColor,
          align: 'left',
        });
        cx += widths[i] + itemGap;
      });
    },
  };
}

/* --------------------------- distribuição ------------------------------- */

/** Divide blocos em k colunas contíguas minimizando a coluna mais alta. */
export function partition(heights: number[], k: number, gap: number): number[][] {
  const n = heights.length;
  if (k <= 1 || n <= 1) return [heights.map((_, i) => i)];
  const sum = (a: number, b: number) => {
    let s = 0;
    for (let i = a; i < b; i++) s += heights[i];
    return s + Math.max(0, b - a - 1) * gap;
  };
  let best: number[][] = [];
  let bestMax = Infinity;
  if (k === 2) {
    for (let i = 1; i < n; i++) {
      const m = Math.max(sum(0, i), sum(i, n));
      if (m < bestMax) {
        bestMax = m;
        best = [range(0, i), range(i, n)];
      }
    }
  } else {
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const m = Math.max(sum(0, i), sum(i, j), sum(j, n));
        if (m < bestMax) {
          bestMax = m;
          best = [range(0, i), range(i, j), range(j, n)];
        }
      }
    }
  }
  return best.length ? best : [heights.map((_, i) => i)];
}

const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);

/* ------------------------------ layouts --------------------------------- */

interface Attempt {
  height: number;
  columns: number;
  draw: (out: Prim[]) => void;
}

function tryStacked(days: CalDay[], f: number, cols: number, c: Ctx): Attempt | null {
  const colGap = Math.round(f * 0.6);
  const blockGap = Math.round(f * 0.55);
  const colW = (c.W - (cols - 1) * colGap) / cols;
  const blocks: Block[] = [];
  for (const d of days) {
    const b = buildDayBlock(d, f, colW, c);
    if (!b) return null;
    blocks.push(b);
  }
  const groups = partition(
    blocks.map((b) => b.height),
    Math.min(cols, blocks.length),
    blockGap,
  );
  const colHeights = groups.map((g) => g.reduce((s, i) => s + blocks[i].height, 0) + Math.max(0, g.length - 1) * blockGap);
  const daysH = Math.max(0, ...colHeights);
  const legend = c.style.showLegend && !c.style.onlyAvailable ? legendLayout(f, c) : null;
  if (legend && legend.width > c.W) return null;
  const legendGap = Math.round(f * 0.7);
  const height = daysH + (legend ? legendGap + legend.height : 0);
  const usedCols = groups.length;
  const realColW = (c.W - (usedCols - 1) * colGap) / usedCols;
  return {
    height,
    columns: usedCols,
    draw(out) {
      const top = Math.max(0, (c.H - height) / 2);
      groups.forEach((g, ci) => {
        let y = top;
        const x = ci * (realColW + colGap);
        for (const i of g) {
          blocks[i].draw(x, y, realColW, out);
          y += blocks[i].height + blockGap;
        }
      });
      if (legend) legend.draw(0, top + daysH + legendGap, c.W, out);
    },
  };
}

function tryGrid(days: CalDay[], f: number, c: Ctx): Attempt | null {
  const { style, measure } = c;
  const n = days.length;
  if (n === 0) return null;
  const g = Math.max(4, Math.round(f * 0.22));
  const cellW = (c.W - (n - 1) * g) / n;
  const cellH = Math.round(f * 1.6);
  const hf = Math.round(f * 0.95);
  const timeW = measure('00:00', { family: style.fontFamily, size: f, bold: true });
  if (timeW + 10 > cellW) return null;
  const longNames = days.map((d) => upper(style, d.name));
  const shortNames = days.map((d) => upper(style, d.name.slice(0, 3)));
  const fitsNames = (names: string[]) =>
    names.every((t) => measure(t, { family: style.headerFontFamily, size: hf, bold: true }) <= cellW - 6);
  const names = style.dayNameFormat === 'long' && fitsNames(longNames) ? longNames : shortNames;
  if (!fitsNames(names)) return null;
  const df = Math.round(f * 0.78);
  if (days.some((d) => d.dateLabel && measure(d.dateLabel, { family: style.fontFamily, size: df, bold: false }) > cellW - 6)) {
    return null;
  }
  const hasDates = days.some((d) => d.dateLabel);
  const headerH = Math.round(hf * 1.3 + (hasDates ? df * 1.25 : 0) + f * 0.3);
  const times = Array.from(
    new Set(days.flatMap((d) => (d.closed ? [] : d.slots.filter((s) => !style.onlyAvailable || s.status === 'available').map((s) => s.time)))),
  ).sort();
  const rows = Math.max(1, times.length);
  const gridH = rows * cellH + (rows - 1) * g;
  const legend = style.showLegend && !style.onlyAvailable ? legendLayout(f, c) : null;
  if (legend && legend.width > c.W) return null;
  const legendGap = Math.round(f * 0.7);
  const height = headerH + gridH + (legend ? legendGap + legend.height : 0);

  return {
    height,
    columns: n,
    draw(out) {
      const top = Math.max(0, (c.H - height) / 2);
      if (style.dayCard.enabled) {
        out.push({
          kind: 'rect',
          x: -Math.round(f * 0.5),
          y: top - Math.round(f * 0.5),
          w: c.W + Math.round(f),
          h: headerH + gridH + Math.round(f),
          fill: withAlpha(style.dayCard.fill, style.dayCard.opacity),
          radius: style.dayCard.radius,
        });
      }
      days.forEach((d, i) => {
        const x = i * (cellW + g);
        out.push({ kind: 'text', x, y: top, w: cellW, text: names[i], size: hf, family: style.headerFontFamily, bold: true, fill: style.headerColor, align: 'center' });
        if (d.dateLabel) {
          out.push({
            kind: 'text',
            x,
            y: top + Math.round(hf * 1.3),
            w: cellW,
            text: d.dateLabel,
            size: df,
            family: style.fontFamily,
            bold: false,
            fill: style.headerColor,
            align: 'center',
          });
        }
        const gy = top + headerH;
        if (d.closed) {
          out.push({ kind: 'rect', x, y: gy, w: cellW, h: gridH, fill: withAlpha(style.colors.unavailable, 0.18), radius: Math.round(f * 0.4) });
          const fs = Math.min(Math.round(f * 0.8), Math.floor((cellW - 8) / 3.2));
          out.push({ kind: 'text', x, y: gy + gridH / 2 - fs / 2, w: cellW, text: 'Folga', size: fs, family: style.fontFamily, bold: false, fill: withAlpha(style.textColor, 0.7), align: 'center' });
          return;
        }
        const map = new Map(d.slots.map((s) => [s.time, s]));
        times.forEach((t, r) => {
          const y = gy + r * (cellH + g);
          const s = map.get(t);
          if (!s || (style.onlyAvailable && s.status !== 'available')) {
            out.push({ kind: 'rect', x, y, w: cellW, h: cellH, fill: withAlpha(style.colors.unavailable, 0.1), radius: Math.round(f * 0.4) });
            return;
          }
          const color = style.colors[s.status];
          let fill = style.textColor;
          if (style.chipStyle === 'filled') {
            out.push({ kind: 'rect', x, y, w: cellW, h: cellH, fill: color, radius: Math.round(f * 0.4) });
            fill = readableOn(color);
          } else if (style.chipStyle === 'soft') {
            out.push({ kind: 'rect', x, y, w: cellW, h: cellH, fill: withAlpha(color, 0.18), radius: Math.round(f * 0.4), stroke: withAlpha(color, 0.55), strokeWidth: Math.max(1.5, f * 0.05) });
          } else {
            out.push({ kind: 'rect', x, y, w: cellW, h: cellH, radius: Math.round(f * 0.4), stroke: color, strokeWidth: Math.max(2, f * 0.08) });
          }
          out.push({ kind: 'text', x, y: y + (cellH - f) / 2, w: cellW, text: t, size: f, family: style.fontFamily, bold: true, fill, align: 'center' });
          if (s.status === 'busy' && style.busyStrike) {
            const tw = measure(t, { family: style.fontFamily, size: f, bold: true });
            const cx = x + cellW / 2;
            out.push({ kind: 'line', points: [cx - tw / 2 - 2, y + cellH / 2, cx + tw / 2 + 2, y + cellH / 2], stroke: style.chipStyle === 'filled' ? fill : color, width: Math.max(2, f * 0.08) });
          }
        });
      });
      if (legend) legend.draw(0, top + headerH + gridH + legendGap, c.W, out);
    },
  };
}

/** Reduz um desenho pronto proporcionalmente (último recurso para caber na caixa). */
function scalePrims(prims: Prim[], s: number, dx: number, dy: number): Prim[] {
  return prims.map((p): Prim => {
    switch (p.kind) {
      case 'rect':
        return {
          ...p,
          x: p.x * s + dx,
          y: p.y * s + dy,
          w: p.w * s,
          h: p.h * s,
          radius: p.radius === undefined ? undefined : p.radius * s,
          strokeWidth: p.strokeWidth === undefined ? undefined : p.strokeWidth * s,
        };
      case 'text':
        return { ...p, x: p.x * s + dx, y: p.y * s + dy, w: p.w * s, size: p.size * s };
      case 'circle':
        return { ...p, x: p.x * s + dx, y: p.y * s + dy, r: p.r * s };
      case 'line':
        return { ...p, points: p.points.map((v, i) => (i % 2 === 0 ? v * s + dx : v * s + dy)), width: p.width * s };
    }
  });
}

/**
 * Calcula o layout. Tenta do maior tamanho (style.maxFontSize) até o mínimo
 * legível (MIN_FONT), com 1 a 3 colunas no modo automático. Se nada couber
 * legível, a agenda é reduzida até caber inteira na caixa: nenhum horário fica
 * escondido atrás de outros elementos ou fora da imagem (a verificação avisa e
 * sugere dividir em vários Stories).
 */
export function layoutCalendar(
  days: CalDay[],
  style: CalendarStyle,
  W: number,
  H: number,
  measure: Measure,
  opts: LayoutOptions = {},
): CalendarLayout {
  const c: Ctx = { style, measure, W, H };
  const shown = style.closedDays === 'hide' ? days.filter((d) => !d.closed) : days;
  if (shown.length === 0) {
    const f = Math.max(MIN_FONT, Math.min(style.maxFontSize, 40));
    const text = days.length ? 'Sem atendimento no período' : 'Nenhum dia selecionado';
    return {
      fits: true,
      fontSize: f,
      columns: 1,
      contentHeight: f * 1.6,
      overflowBy: 0,
      dayCount: 0,
      emptyReason: text,
      prims: [{ kind: 'text', x: 0, y: H / 2 - f / 2, w: W, text, size: f, family: style.fontFamily, bold: true, fill: style.textColor, align: 'center' }],
    };
  }

  const maxF = Math.max(MIN_FONT, Math.round(style.maxFontSize));
  const colOptions: number[] =
    style.columns === 'auto' ? [1, 2, 3].filter((k) => k <= shown.length) : [Math.min(style.columns, shown.length)];
  const attemptsAt = (f: number, kind: 'grid' | 'stacked'): Attempt[] => {
    if (kind === 'grid') {
      const a = tryGrid(shown, f, c);
      return a ? [a] : [];
    }
    const out: Attempt[] = [];
    for (const k of colOptions) {
      const a = tryStacked(shown, f, k, c);
      if (a) out.push(a);
    }
    return out;
  };
  const result = (a: Attempt, f: number, fits: boolean): CalendarLayout => {
    const prims: Prim[] = [];
    a.draw(prims);
    return { fits, squeezed: !fits, fontSize: f, columns: a.columns, contentHeight: a.height, overflowBy: 0, prims, dayCount: shown.length };
  };
  const primary = style.layout === 'grid' ? 'grid' : 'stacked';

  if (opts.probe) {
    // Letras menores nunca ocupam mais espaço: basta testar o menor tamanho legível.
    const fits = attemptsAt(MIN_FONT, primary).some((a) => a.height <= H);
    return { fits, fontSize: MIN_FONT, columns: 1, contentHeight: fits ? H : H + 1, overflowBy: fits ? 0 : 1, prims: [], dayCount: shown.length };
  }

  // 1) Maior tamanho legível que cabe.
  for (let f = maxF; f >= MIN_FONT; f--) {
    const fit = attemptsAt(f, primary).find((a) => a.height <= H);
    if (fit) return result(fit, f, true);
  }

  // 2) Nada cabe legível: reduz o texto até caber (a tabela que não comporta
  //    tantos dias passa a usar etiquetas).
  const kinds: Array<'grid' | 'stacked'> = primary === 'grid' ? ['grid', 'stacked'] : ['stacked'];
  let smallest: { a: Attempt; f: number } | null = null;
  for (const kind of kinds) {
    for (let f = MIN_FONT - 1; f >= SQUEEZE_MIN_FONT; f--) {
      const attempts = attemptsAt(f, kind);
      const fit = attempts.find((a) => a.height <= H);
      if (fit) return result(fit, f, false);
      for (const a of attempts) if (!smallest || a.height < smallest.a.height) smallest = { a, f };
    }
  }

  // 3) Último recurso: reduz o desenho inteiro para caber na altura da caixa.
  if (smallest) {
    const prims: Prim[] = [];
    smallest.a.draw(prims);
    const s = H / smallest.a.height;
    return {
      fits: false,
      squeezed: true,
      fontSize: Math.max(1, Math.round(smallest.f * s)),
      columns: smallest.a.columns,
      contentHeight: H,
      overflowBy: 0,
      prims: scalePrims(prims, s, (W - W * s) / 2, 0),
      dayCount: shown.length,
    };
  }

  // Nem a largura comporta o conteúdo no menor tamanho.
  const reason = 'A caixa da agenda é estreita demais para os horários.';
  const f = Math.max(12, Math.min(28, Math.floor(W / 22)));
  return {
    fits: false,
    fontSize: MIN_FONT,
    columns: 1,
    contentHeight: H + 1,
    overflowBy: 1,
    prims: [{ kind: 'text', x: 0, y: H / 2 - f / 2, w: W, text: 'Aumente a caixa', size: f, family: style.fontFamily, bold: true, fill: style.textColor, align: 'center' }],
    dayCount: shown.length,
    emptyReason: reason,
  };
}

/* ------------------------- divisão em vários Stories --------------------- */

/** Divide os dias em grupos sequenciais de tamanho equilibrado. */
export function chunkDays<T>(days: T[], perStory: number): T[][] {
  if (days.length === 0) return [[]];
  const size = Math.max(1, perStory);
  const pages = Math.ceil(days.length / size);
  const base = Math.floor(days.length / pages);
  let extra = days.length % pages;
  const out: T[][] = [];
  let i = 0;
  for (let p = 0; p < pages; p++) {
    const n = base + (extra-- > 0 ? 1 : 0);
    out.push(days.slice(i, i + n));
    i += n;
  }
  return out;
}

/** Menor número de Stories em que todos os dias cabem legíveis. */
export function autoDaysPerStory(
  days: CalDay[],
  style: CalendarStyle,
  W: number,
  H: number,
  measure: Measure,
): number {
  const shown = style.closedDays === 'hide' ? days.filter((d) => !d.closed) : days;
  if (shown.length <= 1) return Math.max(1, shown.length);
  for (let pages = 1; pages <= shown.length; pages++) {
    const per = Math.ceil(shown.length / pages);
    const chunks = chunkDays(shown, per);
    if (chunks.every((ch) => layoutCalendar(ch, style, W, H, measure, { probe: true }).fits)) return per;
  }
  return 1;
}
