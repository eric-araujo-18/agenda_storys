import Konva from 'konva';
import type { FontSpec, Measure } from './calendarLayout';
import { cssFamily, effectiveBold, konvaFontStyle } from './fonts';
import type { TextElement } from './types';

let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number>();

/** Medição com o mesmo mecanismo de texto do canvas usado pelo Konva. */
export const canvasMeasure: Measure = (text: string, font: FontSpec) => {
  const key = `${font.family}|${font.size}|${font.bold ? 1 : 0}|${text}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return text.length * font.size * 0.6;
  const weight = effectiveBold(font.family, font.bold) ? 'bold' : 'normal';
  ctx.font = `normal normal ${weight} ${font.size}px ${cssFamily(font.family)}`;
  const w = ctx.measureText(text).width;
  if (cache.size > 6000) cache.clear();
  cache.set(key, w);
  return w;
};

/** Limpa medições em cache (após o carregamento de uma fonte). */
export function resetMeasureCache() {
  cache.clear();
  textCache.clear();
}

let probe: Konva.Text | null = null;

export interface TextMetrics {
  fontSize: number;
  width: number;
  height: number;
  lines: string[];
  /** Alguma palavra é mais larga que a caixa (seria quebrada no meio). */
  brokenWord: boolean;
}

const textCache = new Map<string, TextMetrics>();

function measureAt(el: TextElement, text: string, fontSize: number): TextMetrics {
  if (!probe) probe = new Konva.Text({});
  const letterSpacing = el.letterSpacing * (fontSize / el.fontSize);
  probe.setAttrs({
    text,
    width: el.width,
    fontSize,
    fontFamily: cssFamily(el.fontFamily),
    fontStyle: konvaFontStyle(el.fontFamily, el.bold, el.italic),
    letterSpacing,
    lineHeight: el.lineHeight,
    align: el.align,
    wrap: 'word',
    padding: 0,
  });
  const lines = probe.textArr.map((l) => l.text);
  let brokenWord = false;
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const m = probe.measureSize(w).width + Math.max(0, w.length - 1) * letterSpacing;
    if (m > el.width + 0.5) {
      brokenWord = true;
      break;
    }
  }
  return { fontSize, width: el.width, height: probe.height(), lines, brokenWord };
}

/**
 * Layout efetivo de um texto: quando `fitHeight` está definido, reduz a fonte
 * (até 45% do tamanho) para que o texto caiba sem quebrar palavras.
 */
export function measureTextElement(el: TextElement, text: string): TextMetrics {
  const key = JSON.stringify([
    text,
    el.width,
    el.fontSize,
    el.fontFamily,
    el.bold,
    el.italic,
    el.letterSpacing,
    el.lineHeight,
    el.align,
    el.fitHeight ?? 0,
  ]);
  const hit = textCache.get(key);
  if (hit) return hit;
  let m = measureAt(el, text, el.fontSize);
  if (el.fitHeight && (m.height > el.fitHeight + 0.5 || m.brokenWord)) {
    let lo = Math.max(8, Math.round(el.fontSize * 0.45));
    let hi = el.fontSize;
    let best = measureAt(el, text, lo);
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      const t = measureAt(el, text, mid);
      if (t.height <= el.fitHeight + 0.5 && !t.brokenWord) {
        lo = mid;
        best = t;
      } else hi = mid;
    }
    m = best;
  }
  if (textCache.size > 800) textCache.clear();
  textCache.set(key, m);
  return m;
}
