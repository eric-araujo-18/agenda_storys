import { uid } from '../lib/id';
import {
  type Background,
  type CalendarElement,
  type CalendarStyle,
  type ImageElement,
  type ShapeElement,
  type StoryElement,
  type TextElement,
  STORY_H,
  STORY_W,
} from './types';

export function defaultBackground(patch: Partial<Background> = {}): Background {
  return {
    kind: 'solid',
    color: '#ffffff',
    gradient: { colors: ['#7c3aed', '#db2777'], angle: 160 },
    patternId: 'dots',
    palette: ['#ffffff', '#f3f4f6', '#111827', '#7c3aed'],
    seed: 7,
    imageAssetId: null,
    fit: { zoom: 1, offsetX: 0, offsetY: 0 },
    filters: { brightness: 1, contrast: 1, saturation: 1, blur: 0 },
    opacity: 1,
    overlay: { color: '#000000', opacity: 0 },
    ...patch,
  };
}

/** Texto de exemplo de um texto novo (a edição já o deixa selecionado para ser substituído). */
export const NEW_TEXT = 'Seu texto';

export function createText(patch: Partial<TextElement> = {}): TextElement {
  return {
    id: uid('txt'),
    type: 'text',
    name: 'Texto',
    role: 'custom',
    x: STORY_W / 2,
    y: STORY_H / 2,
    rotation: 0,
    opacity: 1,
    text: NEW_TEXT,
    width: 880,
    fontFamily: 'Montserrat',
    fontSize: 64,
    bold: true,
    italic: false,
    fill: '#111111',
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.15,
    textCase: 'none',
    shadow: { enabled: false, color: '#000000', blur: 12, offsetX: 0, offsetY: 4, opacity: 0.45 },
    stroke: { enabled: false, color: '#000000', width: 4 },
    background: { enabled: false, color: '#ffffff', opacity: 0.85, padding: 18, radius: 16 },
    ...patch,
  };
}

export function createImage(assetId: string, width: number, height: number, patch: Partial<ImageElement> = {}): ImageElement {
  return {
    id: uid('img'),
    type: 'image',
    name: 'Imagem',
    role: 'custom',
    x: STORY_W / 2,
    y: STORY_H / 2,
    rotation: 0,
    opacity: 1,
    assetId,
    width,
    height,
    cornerRadius: 0,
    ...patch,
  };
}

export function createShape(patch: Partial<ShapeElement> = {}): ShapeElement {
  return {
    id: uid('shp'),
    type: 'shape',
    name: 'Forma',
    role: 'decor',
    shape: 'rect',
    x: STORY_W / 2,
    y: STORY_H / 2,
    rotation: 0,
    opacity: 1,
    width: 600,
    height: 200,
    fill: '#ffffff',
    cornerRadius: 24,
    stroke: '#000000',
    strokeWidth: 0,
    ...patch,
  };
}

export function defaultCalendarStyle(patch: Partial<CalendarStyle> = {}): CalendarStyle {
  return {
    layout: 'chips',
    columns: 'auto',
    fontFamily: 'Montserrat',
    headerFontFamily: 'Montserrat',
    textColor: '#111111',
    headerColor: '#111111',
    colors: { available: '#16a34a', busy: '#dc2626', unavailable: '#9ca3af' },
    chipStyle: 'soft',
    dayCard: { enabled: true, fill: '#ffffff', opacity: 0.85, radius: 28 },
    headerFormat: 'inline',
    dayNameFormat: 'long',
    uppercase: true,
    showStatusText: false,
    onlyAvailable: false,
    busyStrike: true,
    showLegend: true,
    closedDays: 'hide',
    maxFontSize: 40,
    align: 'left',
    ...patch,
  };
}

export function createCalendar(patch: Partial<CalendarElement> = {}): CalendarElement {
  return {
    id: uid('cal'),
    type: 'calendar',
    name: 'Agenda',
    x: STORY_W / 2,
    y: 1060,
    rotation: 0,
    opacity: 1,
    width: 960,
    height: 940,
    style: defaultCalendarStyle(),
    ...patch,
  };
}

export function elementLabel(el: StoryElement): string {
  if (el.name && el.name !== 'Texto') return el.name;
  if (el.type === 'text') return el.text.split('\n')[0].slice(0, 28) || 'Texto';
  if (el.type === 'calendar') return 'Agenda';
  if (el.type === 'image') return el.role === 'logo' ? 'Logomarca' : 'Imagem';
  return el.shape === 'ellipse' ? 'Círculo' : el.shape === 'line' ? 'Linha' : 'Retângulo';
}
