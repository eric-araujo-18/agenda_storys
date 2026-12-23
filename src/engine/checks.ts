/**
 * Verificação de qualidade da arte: elementos fora dos limites, sobrepostos,
 * textos cortados, baixo contraste e agenda que não cabe legível.
 */
import { type RGB, blend, contrastRatio, parseColor, readableOn, toHex } from '../lib/color';
import type { Brand } from '../lib/brand';
import { sampleRegion } from './backgrounds/render';
import { type CalendarLayout, MIN_FONT } from './calendarLayout';
import { measureTextElement } from './measure';
import { type PageModel, type StoryModel, isRendered, renderedText, textContextFor } from './model';
import {
  type CalendarElement,
  type Project,
  type ShapeElement,
  type StoryElement,
  type TextElement,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
} from './types';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type FixAction =
  | { type: 'bring-inside'; id: string }
  | { type: 'split' }
  | { type: 'separate'; moveId: string; fromId: string }
  | { type: 'color'; id: string; color: string }
  | { type: 'calendar-color'; id: string; color: string }
  | { type: 'fit-text'; id: string }
  | { type: 'grow-calendar'; id: string };

export interface Issue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  elementIds: string[];
  fix?: { label: string; action: FixAction };
}

/** Dimensões não rotacionadas de um elemento como aparece na arte. */
export function elementSize(el: StoryElement, project: Project, page: PageModel, brand: Brand): { w: number; h: number } {
  if (el.type === 'text') {
    const text = renderedText(el, textContextFor(project, page, brand)) ?? '';
    const m = measureTextElement(el, text);
    const pad = el.background.enabled ? el.background.padding : 0;
    return { w: el.width + pad * 2, h: m.height + pad * 2 };
  }
  return { w: el.width, h: el.height };
}

export function rotatedBox(cx: number, cy: number, w: number, h: number, rotation: number): Box {
  const r = (rotation * Math.PI) / 180;
  const hw = Math.abs((w / 2) * Math.cos(r)) + Math.abs((h / 2) * Math.sin(r));
  const hh = Math.abs((w / 2) * Math.sin(r)) + Math.abs((h / 2) * Math.cos(r));
  return { x: cx - hw, y: cy - hh, width: hw * 2, height: hh * 2 };
}

export function elementBox(el: StoryElement, project: Project, page: PageModel, brand: Brand): Box {
  const { w, h } = elementSize(el, project, page, brand);
  return rotatedBox(el.x, el.y, w, h, el.rotation);
}

function intersection(a: Box, b: Box): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function contains(outer: Box, x: number, y: number) {
  return x >= outer.x && x <= outer.x + outer.width && y >= outer.y && y <= outer.y + outer.height;
}

const NAMES: Record<StoryElement['type'], string> = { text: 'Texto', image: 'Imagem', shape: 'Forma', calendar: 'Agenda' };
function label(el: StoryElement) {
  if (el.type === 'text') return `“${el.text.replace(/\{\w+\}/g, '…').slice(0, 24)}”`;
  return el.name || NAMES[el.type];
}

/** Cor efetiva sob um ponto: fundo + formas abaixo do elemento. */
function colorBehind(
  project: Project,
  index: number,
  box: Box,
  bgCanvas: HTMLCanvasElement | undefined,
  ctxForShapes: { page: PageModel; brand: Brand },
): RGB {
  const sample = bgCanvas ? sampleRegion(bgCanvas, box) : null;
  let base: RGB = sample ? { ...sample, a: 1 } : parseColor(project.design.background.color);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (let i = 0; i < index; i++) {
    const el = project.design.elements[i];
    if (el.type !== 'shape' || el.hidden || el.shape === 'line') continue;
    const sb = elementBox(el, project, ctxForShapes.page, ctxForShapes.brand);
    if (contains(sb, cx, cy)) {
      const c = parseColor((el as ShapeElement).fill);
      base = blend(c, base, c.a * el.opacity);
    }
  }
  return base;
}

export interface CheckInput {
  project: Project;
  model: StoryModel;
  page: PageModel;
  brand: Brand;
  layouts: Map<string, CalendarLayout>;
  backgroundCanvas?: HTMLCanvasElement;
}

export function checkStory({ project, model, page, brand, layouts, backgroundCanvas }: CheckInput): Issue[] {
  const issues: Issue[] = [];
  const ctx = textContextFor(project, page, brand);
  const els = project.design.elements;
  const visible = els
    .map((el, index) => ({ el, index }))
    .filter(({ el }) => isRendered(el, ctx));
  const boxes = new Map<string, Box>();
  for (const { el } of visible) boxes.set(el.id, elementBox(el, project, page, brand));

  // Fora dos limites
  for (const { el } of visible) {
    const b = boxes.get(el.id)!;
    const tol = 2;
    if (b.x < -tol || b.y < -tol || b.x + b.width > STORY_W + tol || b.y + b.height > STORY_H + tol) {
      const outside = b.x + b.width < 0 || b.y + b.height < 0 || b.x > STORY_W || b.y > STORY_H;
      issues.push({
        id: `bounds-${el.id}`,
        severity: el.type === 'shape' ? 'info' : 'error',
        title: outside ? `${label(el)} está fora da imagem` : `${label(el)} está saindo da imagem`,
        detail: 'Parte do elemento será cortada na imagem final.',
        elementIds: [el.id],
        fix: { label: 'Trazer para dentro', action: { type: 'bring-inside', id: el.id } },
      });
    }
  }

  // Sobreposição (formas decorativas e marca d'água são permitidas)
  const content = visible.filter(({ el }) => el.type !== 'shape' && el.role !== 'watermark' && el.role !== 'decor');
  for (let i = 0; i < content.length; i++) {
    for (let j = i + 1; j < content.length; j++) {
      const a = content[i].el;
      const b = content[j].el;
      const ba = boxes.get(a.id)!;
      const bb = boxes.get(b.id)!;
      const area = intersection(ba, bb);
      const smaller = Math.min(ba.width * ba.height, bb.width * bb.height);
      if (area > 150 && area > smaller * 0.02) {
        const mover = ba.width * ba.height < bb.width * bb.height ? a : b;
        const other = mover === a ? b : a;
        issues.push({
          id: `overlap-${a.id}-${b.id}`,
          severity: 'warning',
          title: `${label(a)} e ${label(b)} estão sobrepostos`,
          detail: 'Elementos sobrepostos prejudicam a leitura.',
          elementIds: [a.id, b.id],
          fix: { label: 'Separar', action: { type: 'separate', moveId: mover.id, fromId: other.id } },
        });
      }
    }
  }

  // Textos cortados e contraste
  for (const { el, index } of visible) {
    if (el.type === 'text') {
      const text = renderedText(el, ctx) ?? '';
      const m = measureTextElement(el, text);
      if (m.brokenWord) {
        issues.push({
          id: `clip-${el.id}`,
          severity: 'error',
          title: `${label(el)} tem palavra cortada`,
          detail: 'Uma palavra não cabe na largura da caixa e seria quebrada no meio.',
          elementIds: [el.id],
          fix: { label: 'Ajustar ao espaço', action: { type: 'fit-text', id: el.id } },
        });
      } else if (el.fitHeight && m.fontSize < el.fontSize * 0.6) {
        issues.push({
          id: `shrunk-${el.id}`,
          severity: 'info',
          title: `${label(el)} foi reduzido para caber`,
          detail: 'O texto está bem menor que o tamanho escolhido. Considere um texto mais curto.',
          elementIds: [el.id],
        });
      }
      const box = boxes.get(el.id)!;
      const behind = el.background.enabled
        ? blend(parseColor(el.background.color), colorBehind(project, index, box, backgroundCanvas, { page, brand }), el.background.opacity)
        : colorBehind(project, index, box, backgroundCanvas, { page, brand });
      const fg = parseColor(el.fill);
      const ratio = contrastRatio(fg, behind);
      const strokeHelps =
        el.stroke.enabled && el.stroke.width >= 2 && contrastRatio(parseColor(el.stroke.color), behind) >= 3;
      if (ratio < 2.6 && !strokeHelps && el.opacity > 0.3) {
        issues.push({
          id: `contrast-${el.id}`,
          severity: 'warning',
          title: `${label(el)} tem baixo contraste`,
          detail: `Contraste ${ratio.toFixed(1)}:1 com o fundo. Recomendado: 3:1 ou mais.`,
          elementIds: [el.id],
          fix: { label: 'Usar cor legível', action: { type: 'color', id: el.id, color: readableOn(toHex(behind)) } },
        });
      }
    }
    if (el.type === 'calendar') {
      const cal = el as CalendarElement;
      const layout = layouts.get(el.id);
      if (layout && !layout.fits) {
        const canSplit = model.suggestedPages > 1 && project.pagination.mode !== 'auto';
        const how = canSplit
          ? `Sugestão: dividir em ${model.suggestedPages} Stories, aumentar a caixa da agenda ou exibir menos dias.`
          : 'Aumente a caixa da agenda, exiba menos dias ou mostre só os horários disponíveis.';
        issues.push({
          id: `calendar-${el.id}`,
          severity: 'error',
          title: layout.squeezed ? 'Horários pequenos demais para ler' : 'A caixa da agenda está estreita demais',
          detail: layout.squeezed
            ? `Para caber todos, o texto dos horários ficou com ${layout.fontSize}px (legível a partir de ${MIN_FONT}px). ${how}`
            : 'Aumente a largura da caixa da agenda para os horários aparecerem.',
          elementIds: [el.id],
          fix: canSplit
            ? { label: `Dividir em ${model.suggestedPages} Stories`, action: { type: 'split' } }
            : canGrowCalendar(project, cal, page, brand)
              ? { label: 'Usar o espaço livre', action: { type: 'grow-calendar', id: el.id } }
              : undefined,
        });
      }
      if (layout && layout.dayCount === 0) {
        issues.push({
          id: `calendar-empty-${el.id}`,
          severity: 'warning',
          title: 'Nenhum dia de atendimento neste Story',
          detail: 'Verifique o período escolhido, os dias exibidos e as folgas na agenda.',
          elementIds: [el.id],
        });
      }
      const box = boxes.get(el.id)!;
      const under = colorBehind(project, index, box, backgroundCanvas, { page, brand });
      const behind = cal.style.dayCard.enabled
        ? blend(parseColor(cal.style.dayCard.fill), under, cal.style.dayCard.opacity)
        : under;
      const ratio = contrastRatio(parseColor(cal.style.textColor), behind);
      if (ratio < 2.6) {
        issues.push({
          id: `contrast-cal-${el.id}`,
          severity: 'warning',
          title: 'Horários com baixo contraste',
          detail: `Contraste ${ratio.toFixed(1)}:1 entre os horários e o fundo.`,
          elementIds: [el.id],
          fix: { label: 'Usar cor legível', action: { type: 'calendar-color', id: el.id, color: readableOn(toHex(behind)) } },
        });
      }
    }
  }

  // Áreas cobertas pela interface do Instagram
  for (const { el } of visible) {
    if (!['title', 'period', 'cta', 'contact'].includes(el.role ?? '') && el.type !== 'calendar') continue;
    const b = boxes.get(el.id)!;
    if (b.y < SAFE_TOP - 4 || b.y + b.height > STORY_H - SAFE_BOTTOM + 4) {
      issues.push({
        id: `safe-${el.id}`,
        severity: 'info',
        title: `${label(el)} está perto da borda`,
        detail: 'No Instagram, o topo e o rodapé do Story podem ser cobertos pela foto de perfil e pela caixa de resposta.',
        elementIds: [el.id],
      });
    }
  }

  const order = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

/**
 * Espaço livre (vertical) em volta da agenda: do fim do elemento de cima ao
 * começo do elemento de baixo, sem invadir as áreas cobertas pelo Instagram.
 */
export function calendarFreeSpace(
  project: Project,
  cal: CalendarElement,
  page: PageModel,
  brand: Brand,
): { top: number; bottom: number; left: number; right: number } {
  const ctx = textContextFor(project, page, brand);
  const gap = 24;
  let top = SAFE_TOP - 40;
  let bottom = STORY_H - SAFE_BOTTOM + 40;
  const left = Math.min(60, cal.x - cal.width / 2);
  const right = Math.max(STORY_W - 60, cal.x + cal.width / 2);
  for (const el of project.design.elements) {
    if (el.id === cal.id || el.type === 'shape' || el.role === 'watermark' || el.role === 'decor' || !isRendered(el, ctx)) continue;
    const b = elementBox(el, project, page, brand);
    if (b.x + b.width < left || b.x > right) continue; // não está na mesma faixa
    const mid = b.y + b.height / 2;
    if (mid <= cal.y) top = Math.max(top, b.y + b.height + gap);
    else bottom = Math.min(bottom, b.y - gap);
  }
  return { top, bottom, left, right };
}

/**
 * Centro vertical do maior espaço livre (faixa sem nada desenhado) dentro da área segura.
 * Sem espaço livre algum, o meio da área segura.
 */
export function freeBandCenter(occupied: Array<{ top: number; bottom: number }>, top = SAFE_TOP, bottom = STORY_H - SAFE_BOTTOM): number {
  const spans = occupied
    .map((o) => ({ top: Math.max(top, o.top), bottom: Math.min(bottom, o.bottom) }))
    .filter((o) => o.bottom > o.top)
    .sort((a, b) => a.top - b.top);
  let best = { top: 0, bottom: 0 };
  let cursor = top;
  const consider = (gapTop: number, gapBottom: number) => {
    if (gapBottom - gapTop > best.bottom - best.top) best = { top: gapTop, bottom: gapBottom };
  };
  for (const s of spans) {
    consider(cursor, s.top);
    cursor = Math.max(cursor, s.bottom);
  }
  consider(cursor, bottom);
  return Math.round(best.bottom > best.top ? (best.top + best.bottom) / 2 : (top + bottom) / 2);
}

/**
 * Onde colocar um elemento novo: centralizado, no maior espaço livre da arte, para não
 * cair em cima da agenda nem de outro texto.
 */
export function freeSpotFor(project: Project, page: PageModel, brand: Brand): { x: number; y: number } {
  const ctx = textContextFor(project, page, brand);
  const occupied: Array<{ top: number; bottom: number }> = [];
  for (const el of project.design.elements) {
    if (el.hidden || el.role === 'watermark' || el.role === 'decor' || !isRendered(el, ctx)) continue;
    // fundos e molduras que ocupam boa parte da arte não contam como "ocupado"
    if (el.type === 'shape' && el.width * el.height > STORY_W * STORY_H * 0.4) continue;
    const b = elementBox(el, project, page, brand);
    occupied.push({ top: b.y, bottom: b.y + b.height });
  }
  return { x: STORY_W / 2, y: freeBandCenter(occupied) };
}

/** A agenda pode crescer pelo menos um pouco no espaço livre em volta. */
export function canGrowCalendar(project: Project, cal: CalendarElement, page: PageModel, brand: Brand): boolean {
  if (cal.rotation) return false;
  const free = calendarFreeSpace(project, cal, page, brand);
  const growH = Math.max(free.bottom, cal.y + cal.height / 2) - Math.min(free.top, cal.y - cal.height / 2) - cal.height;
  const growW = Math.max(free.right, cal.x + cal.width / 2) - Math.min(free.left, cal.x - cal.width / 2) - cal.width;
  return growH >= 40 || growW >= 40;
}

/** Aplica uma correção automática e devolve o novo design. */
export function applyFix(project: Project, action: FixAction, page: PageModel, brand: Brand): Project {
  const els = project.design.elements.map((e) => ({ ...e })) as StoryElement[];
  const find = (id: string) => els.find((e) => e.id === id);
  const done = (elements: StoryElement[]): Project => ({ ...project, design: { ...project.design, elements } });

  switch (action.type) {
    case 'split':
      return { ...project, pagination: { ...project.pagination, mode: 'auto' } };
    case 'bring-inside': {
      const el = find(action.id);
      if (!el) return project;
      const b = elementBox(el, project, page, brand);
      if (b.width > STORY_W || b.height > STORY_H) {
        const k = Math.min(STORY_W / b.width, STORY_H / b.height) * 0.92;
        if (el.type === 'text') {
          el.fontSize = Math.round(el.fontSize * k);
          el.width = Math.min(el.width, STORY_W - 80);
        } else {
          el.width = Math.round(el.width * k);
          el.height = Math.round(el.height * k);
        }
      }
      const nb = elementBox(el, project, page, brand);
      const m = 24;
      el.x = Math.min(Math.max(el.x, m + nb.width / 2), STORY_W - m - nb.width / 2);
      el.y = Math.min(Math.max(el.y, m + nb.height / 2), STORY_H - m - nb.height / 2);
      return done(els);
    }
    case 'separate': {
      const mover = find(action.moveId);
      const other = find(action.fromId);
      if (!mover || !other) return project;
      const mb = elementBox(mover, project, page, brand);
      const ob = elementBox(other, project, page, brand);
      const gap = 16;
      const below = ob.y + ob.height + gap + mb.height / 2;
      const above = ob.y - gap - mb.height / 2;
      if (mover.y >= other.y && below + mb.height / 2 <= STORY_H - 8) mover.y = below;
      else if (above - mb.height / 2 >= 8) mover.y = above;
      else if (below + mb.height / 2 <= STORY_H - 8) mover.y = below;
      else return project;
      return done(els);
    }
    case 'color': {
      const el = find(action.id) as TextElement | undefined;
      if (el) el.fill = action.color;
      return done(els);
    }
    case 'calendar-color': {
      const el = find(action.id) as CalendarElement | undefined;
      if (el) el.style = { ...el.style, textColor: action.color, headerColor: action.color };
      return done(els);
    }
    case 'fit-text': {
      const el = find(action.id) as TextElement | undefined;
      if (el) {
        const text = renderedText(el, textContextFor(project, page, brand)) ?? '';
        el.fitHeight = Math.round(measureTextElement({ ...el, fitHeight: undefined }, text).height);
      }
      return done(els);
    }
    case 'grow-calendar': {
      const el = find(action.id) as CalendarElement | undefined;
      if (!el || el.rotation) return project;
      const free = calendarFreeSpace(project, el, page, brand);
      const old = { top: el.y - el.height / 2, bottom: el.y + el.height / 2, left: el.x - el.width / 2, right: el.x + el.width / 2 };
      const top = Math.min(free.top, old.top);
      const bottom = Math.max(free.bottom, old.bottom);
      const left = Math.min(free.left, old.left);
      const right = Math.max(free.right, old.right);
      if (bottom - top < 120) return project;
      el.y = (top + bottom) / 2;
      el.height = Math.round(bottom - top);
      el.x = (left + right) / 2;
      el.width = Math.round(right - left);
      // Cartões e molduras atrás da agenda acompanham o novo tamanho.
      for (const sh of els) {
        if (sh.type !== 'shape' || sh.shape === 'line' || sh.rotation) continue;
        const sb = { top: sh.y - sh.height / 2, bottom: sh.y + sh.height / 2, left: sh.x - sh.width / 2, right: sh.x + sh.width / 2 };
        const tol = 60;
        if (sb.top <= old.top + 2 && sb.top >= old.top - tol && sb.bottom >= old.bottom - 2 && sb.bottom <= old.bottom + tol) {
          const nt = top - (old.top - sb.top);
          const nb = bottom + (sb.bottom - old.bottom);
          sh.y = (nt + nb) / 2;
          sh.height = Math.round(nb - nt);
          if (sb.left <= old.left + 2 && sb.right >= old.right - 2) {
            const nl = left - (old.left - sb.left);
            const nr = right + (sb.right - old.right);
            sh.x = (nl + nr) / 2;
            sh.width = Math.round(nr - nl);
          }
        }
      }
      return done(els);
    }
  }
}
