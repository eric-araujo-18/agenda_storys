/**
 * Legibilidade automática sobre um fundo novo (principalmente fotos): ajusta
 * só o que ficaria difícil de ler — cor dos textos, sombra sobre a foto e
 * cartões atrás dos dias da agenda. Usado ao criar um Story com foto de fundo,
 * ao escolher uma foto ou fundo no editor e ao trocar de modelo mantendo a foto.
 */
import { type RGB, blend, contrastRatio, luminance, parseColor, readableOn, toHex } from '../lib/color';
import { sampleRegion } from './backgrounds/render';
import { defaultBackground } from './factory';
import type { Background, CalendarElement, Design, StoryElement, TextElement } from './types';

/** Película escura padrão sobre fotos (melhora a leitura sem esconder a foto). */
export const PHOTO_OVERLAY = 0.35;

/** Fundo com a foto cobrindo toda a arte, enquadramento e ajustes neutros. */
export function photoBackground(assetId: string, base: Background = defaultBackground()): Background {
  return {
    ...base,
    kind: 'image',
    imageAssetId: assetId,
    fit: { zoom: 1, offsetX: 0, offsetY: 0 },
    filters: { brightness: 1, contrast: 1, saturation: 1, blur: 0 },
    opacity: 1,
    overlay: { color: '#000000', opacity: PHOTO_OVERLAY },
  };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Caixa aproximada de um texto (suficiente para amostrar a cor do fundo). */
function textBox(el: TextElement): Box {
  const lines = Math.max(1, el.text.split('\n').length);
  const h = el.fontSize * el.lineHeight * lines;
  return { x: el.x - el.width / 2, y: el.y - h / 2, width: el.width, height: h };
}

/**
 * Cor atrás de uma caixa: fundo amostrado + formas abaixo do elemento. Sem
 * amostra de uma foto (ainda carregando), supõe um tom médio-escuro — a
 * película escura deixa a maioria das fotos assim.
 */
function colorBehind(design: Design, index: number, box: Box, sample: HTMLCanvasElement | undefined): { color: RGB; onShape: boolean } {
  const s = sample ? sampleRegion(sample, box) : null;
  const fallback = design.background.kind === 'image' ? '#3a3a3a' : design.background.color;
  let color: RGB = s ? { ...s, a: 1 } : parseColor(fallback);
  let onShape = false;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (let i = 0; i < index; i++) {
    const el = design.elements[i];
    if (el.type !== 'shape' || el.hidden || el.shape === 'line') continue;
    if (Math.abs(cx - el.x) > el.width / 2 || Math.abs(cy - el.y) > el.height / 2) continue;
    const c = parseColor(el.fill);
    const alpha = c.a * el.opacity;
    color = blend(c, color, alpha);
    if (alpha >= 0.6) onShape = true;
  }
  return { color, onShape };
}

const isLight = (c: string) => luminance(parseColor(c)) > 0.4;

export interface LegibilityOptions {
  /** Fundo com foto: reforça a leitura (sombra nos textos e cartões nos dias). */
  photo: boolean;
}

export function makeLegible(design: Design, sample: HTMLCanvasElement | undefined, opts: LegibilityOptions): { design: Design; changed: boolean } {
  let changed = false;
  const elements = design.elements.map((el, index): StoryElement => {
    if (el.hidden) return el;
    if (el.type === 'text') {
      if (el.role === 'watermark' || el.opacity < 0.35) return el;
      const box = textBox(el);
      const under = colorBehind(design, index, box, sample);
      let behind = under.color;
      let onShape = under.onShape;
      if (el.background.enabled) {
        behind = blend(parseColor(el.background.color), behind, el.background.opacity);
        if (el.background.opacity >= 0.6) onShape = true;
      }
      const overPhoto = opts.photo && !onShape;
      const ratio = contrastRatio(parseColor(el.fill), behind);
      const fill = ratio >= (overPhoto ? 4.5 : 3) ? el.fill : readableOn(toHex(behind));
      let next: TextElement = el;
      if (fill !== el.fill) next = { ...next, fill };
      if (overPhoto && !el.shadow.enabled && !el.stroke.enabled) {
        const light = isLight(fill);
        next = { ...next, shadow: { enabled: true, color: light ? '#000000' : '#ffffff', blur: 18, offsetX: 0, offsetY: light ? 3 : 0, opacity: light ? 0.55 : 0.7 } };
      }
      if (next !== el) changed = true;
      return next;
    }
    if (el.type === 'calendar') {
      const box = { x: el.x - el.width / 2, y: el.y - el.height / 2, width: el.width, height: el.height };
      const under = colorBehind(design, index, box, sample);
      let style = el.style;
      if (opts.photo && !under.onShape) {
        // Sobre foto, cada dia ganha um cartão: claro para textos escuros, escuro para textos claros.
        const card = style.dayCard;
        const darkText = !isLight(style.textColor);
        const strong = card.enabled && (isLight(card.fill) ? card.opacity >= 0.78 : card.opacity >= 0.5) && isLight(card.fill) === darkText;
        if (!strong) {
          style = {
            ...style,
            dayCard: { enabled: true, fill: darkText ? '#ffffff' : '#111111', opacity: darkText ? 0.88 : 0.62, radius: card.enabled ? card.radius : 28 },
          };
        }
      }
      const behind = style.dayCard.enabled ? blend(parseColor(style.dayCard.fill), under.color, style.dayCard.opacity) : under.color;
      const need = opts.photo ? 4.5 : 3;
      if (contrastRatio(parseColor(style.textColor), behind) < need) style = { ...style, textColor: readableOn(toHex(behind)) };
      if (contrastRatio(parseColor(style.headerColor), behind) < 3) style = { ...style, headerColor: readableOn(toHex(behind)) };
      if (style === el.style) return el;
      changed = true;
      return { ...el, style } as CalendarElement;
    }
    return el;
  });
  return { design: changed ? { ...design, elements } : design, changed };
}
