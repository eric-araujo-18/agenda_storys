import type { DateKey, PeriodFormat } from '../lib/dates';
import type { Period } from '../lib/periods';

export const STORY_W = 1080;
export const STORY_H = 1920;

/** Áreas normalmente cobertas pela interface do Instagram (topo e rodapé). */
export const SAFE_TOP = 230;
export const SAFE_BOTTOM = 280;
export const SAFE_SIDE = 56;

export type ElementRole =
  | 'title'
  | 'period'
  | 'subtitle'
  | 'cta'
  | 'contact'
  | 'brand'
  | 'watermark'
  | 'logo'
  | 'decor'
  | 'custom';

interface BaseElement {
  id: string;
  name?: string;
  role?: ElementRole;
  /** Centro do elemento, em pixels da arte (1080 × 1920). */
  x: number;
  y: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  hidden?: boolean;
}

export interface TextShadow {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity: number;
}

export interface TextStroke {
  enabled: boolean;
  color: string;
  width: number;
}

export interface TextBackground {
  enabled: boolean;
  color: string;
  opacity: number;
  padding: number;
  radius: number;
}

export type TextCase = 'none' | 'upper' | 'lower';

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  width: number;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  fill: string;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  textCase: TextCase;
  /** Altura máxima: quando definida, a fonte é reduzida automaticamente para caber. */
  fitHeight?: number;
  shadow: TextShadow;
  stroke: TextStroke;
  background: TextBackground;
}

export const BRAND_LOGO = 'brand:logo';

export interface ImageElement extends BaseElement {
  type: 'image';
  /** id de imagem no armazenamento local, ou BRAND_LOGO para a logomarca da identidade visual. */
  assetId: string;
  width: number;
  height: number;
  cornerRadius: number;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shape: 'rect' | 'ellipse' | 'line';
  width: number;
  height: number;
  fill: string;
  cornerRadius: number;
  stroke: string;
  strokeWidth: number;
}

export type CalendarLayoutKind = 'chips' | 'list' | 'grid';

export interface CalendarStyle {
  layout: CalendarLayoutKind;
  columns: 'auto' | 1 | 2 | 3;
  fontFamily: string;
  headerFontFamily: string;
  textColor: string;
  headerColor: string;
  colors: { available: string; busy: string; unavailable: string };
  chipStyle: 'filled' | 'soft' | 'outline';
  dayCard: { enabled: boolean; fill: string; opacity: number; radius: number };
  headerFormat: 'inline' | 'stacked';
  dayNameFormat: 'long' | 'short';
  uppercase: boolean;
  showStatusText: boolean;
  onlyAvailable: boolean;
  busyStrike: boolean;
  showLegend: boolean;
  /** Dias de folga: ocultar ou exibir como "Folga". */
  closedDays: 'hide' | 'show';
  /** Tamanho máximo do texto dos horários (o ajuste automático reduz até caber). */
  maxFontSize: number;
  align: 'left' | 'center';
}

export interface CalendarElement extends BaseElement {
  type: 'calendar';
  width: number;
  height: number;
  style: CalendarStyle;
}

export type StoryElement = TextElement | ImageElement | ShapeElement | CalendarElement;
export type ElementType = StoryElement['type'];

export type BackgroundKind = 'solid' | 'gradient' | 'pattern' | 'image';

export interface Background {
  kind: BackgroundKind;
  color: string;
  gradient: { colors: string[]; angle: number };
  patternId: string;
  palette: string[];
  seed: number;
  imageAssetId: string | null;
  /** Enquadramento da foto: zoom ≥ 1 e deslocamento normalizado (-1 a 1). */
  fit: { zoom: number; offsetX: number; offsetY: number };
  filters: { brightness: number; contrast: number; saturation: number; blur: number };
  /** Opacidade da foto/padrão sobre a cor base. */
  opacity: number;
  overlay: { color: string; opacity: number };
}

/**
 * O que aparece na arte. As três opções são independentes:
 * - showDate: data ao lado do dia da semana (21/12);
 * - showYear: ano em todas as datas exibidas (21/12/2026 e no período geral);
 * - showPeriod: período geral (21 a 27 de dezembro).
 * Ocultar nunca altera as datas reais do projeto.
 */
export interface DisplayOptions {
  showDate: boolean;
  showYear: boolean;
  showPeriod: boolean;
  periodFormat: PeriodFormat;
}

export interface Design {
  background: Background;
  elements: StoryElement[];
}

export interface ExportSettings {
  format: 'png' | 'jpg';
  quality: number;
}

export interface Pagination {
  /** single: tudo em um Story · auto: divide quando necessário · manual: N dias por Story. */
  mode: 'single' | 'auto' | 'manual';
  daysPerStory: number;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  templateId?: string;
  /** Período e datas reais do calendário (preservados mesmo quando ocultos na arte). */
  period: Period;
  display: DisplayOptions;
  /** Dias do período que não aparecem na arte (continuam na agenda). */
  excludedDates: DateKey[];
  pagination: Pagination;
  design: Design;
  exportSettings: ExportSettings;
  lastExportAt?: number;
}

export const DEFAULT_DISPLAY: DisplayOptions = {
  showDate: true,
  showYear: false,
  showPeriod: true,
  periodFormat: 'extenso',
};
