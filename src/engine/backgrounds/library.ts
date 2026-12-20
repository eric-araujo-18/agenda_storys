import type { StyleId, ThemeId } from '../../lib/periods';
import { defaultBackground } from '../factory';
import type { Background } from '../types';

export type BackgroundCategory =
  | 'Sazonais'
  | 'Comemorativos'
  | 'Minimalistas'
  | 'Elegantes'
  | 'Profissionais'
  | 'Abstratos'
  | 'Texturas'
  | 'Gradientes'
  | 'Cores sólidas';

export const BACKGROUND_CATEGORIES: BackgroundCategory[] = [
  'Sazonais',
  'Comemorativos',
  'Minimalistas',
  'Elegantes',
  'Profissionais',
  'Abstratos',
  'Texturas',
  'Gradientes',
  'Cores sólidas',
];

export interface BackgroundPreset {
  id: string;
  name: string;
  category: BackgroundCategory;
  themes?: ThemeId[];
  styles?: StyleId[];
  bg: Background;
}

const pattern = (patternId: string, palette: string[], seed = 11, extra: Partial<Background> = {}): Background =>
  defaultBackground({ kind: 'pattern', patternId, palette, seed, color: palette[0], ...extra });
const gradient = (colors: string[], angle = 165): Background =>
  defaultBackground({ kind: 'gradient', gradient: { colors, angle }, color: colors[0] });
const solid = (color: string): Background => defaultBackground({ kind: 'solid', color });

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  // Sazonais (hemisfério sul)
  { id: 'bg-verao', name: 'Verão', category: 'Sazonais', themes: ['verao'], bg: pattern('summer', ['#38bdf8', '#fef3c7', '#fbbf24', '#0284c7', '#7dd3fc'], 3) },
  { id: 'bg-verao-2', name: 'Verão tropical', category: 'Sazonais', themes: ['verao'], styles: ['divertido'], bg: pattern('waves', ['#fff7ed', '#fed7aa', '#f97316', '#14b8a6'], 21) },
  { id: 'bg-outono', name: 'Outono', category: 'Sazonais', themes: ['outono'], bg: pattern('leaves', ['#fff7ed', '#fde7c7', '#c2410c', '#d97706', '#7c2d12'], 5) },
  { id: 'bg-inverno', name: 'Inverno', category: 'Sazonais', themes: ['inverno'], bg: pattern('snow', ['#1e3a8a', '#93c5fd', '#ffffff'], 8) },
  { id: 'bg-primavera', name: 'Primavera', category: 'Sazonais', themes: ['primavera'], styles: ['delicado', 'feminino'], bg: pattern('flowers', ['#fdf2f8', '#fef9c3', '#f9a8d4', '#c4b5fd', '#facc15', '#86efac'], 4) },
  // Comemorativos
  { id: 'bg-carnaval', name: 'Carnaval', category: 'Comemorativos', themes: ['carnaval'], styles: ['divertido'], bg: pattern('confetti', ['#7c3aed', '#db2777', '#facc15', '#22d3ee', '#4ade80', '#fb923c'], 13) },
  { id: 'bg-pascoa', name: 'Páscoa', category: 'Comemorativos', themes: ['pascoa'], styles: ['delicado'], bg: pattern('easter', ['#fef9c3', '#e0f2fe', '#f9a8d4', '#a5b4fc', '#86efac'], 9) },
  { id: 'bg-maes', name: 'Dia das Mães', category: 'Comemorativos', themes: ['maes'], styles: ['feminino', 'delicado'], bg: pattern('flowers', ['#fff1f2', '#ffe4e6', '#fb7185', '#f9a8d4', '#fde68a', '#bbf7d0'], 12) },
  { id: 'bg-namorados', name: 'Dia dos Namorados', category: 'Comemorativos', themes: ['namorados'], styles: ['feminino'], bg: pattern('hearts', ['#be123c', '#fb7185', '#fecdd3', '#ffffff'], 14) },
  { id: 'bg-juninas', name: 'Festa Junina', category: 'Comemorativos', themes: ['juninas'], styles: ['divertido'], bg: pattern('bunting', ['#7c2d12', '#c2410c', '#facc15', '#22c55e', '#3b82f6', '#ef4444'], 6) },
  { id: 'bg-pais', name: 'Dia dos Pais', category: 'Comemorativos', themes: ['pais'], styles: ['masculino'], bg: pattern('geometric', ['#0f172a', '#1e3a8a', '#38bdf8', '#94a3b8', '#f59e0b'], 15) },
  { id: 'bg-halloween', name: 'Halloween', category: 'Comemorativos', themes: ['halloween'], bg: pattern('halloween', ['#3b0764', '#0a0a0a', '#fde68a', '#0a0a0a', '#f97316'], 16) },
  { id: 'bg-blackfriday', name: 'Black Friday', category: 'Comemorativos', themes: ['blackfriday'], styles: ['moderno'], bg: pattern('blackfriday', ['#0a0a0a', '#ffffff', '#facc15', '#facc15'], 17) },
  { id: 'bg-natal', name: 'Natal', category: 'Comemorativos', themes: ['natal'], bg: pattern('christmas', ['#7f1d1d', '#14532d', '#dc2626', '#fbbf24', '#fde68a', '#052e16'], 18) },
  { id: 'bg-natal-2', name: 'Natal elegante', category: 'Comemorativos', themes: ['natal'], styles: ['elegante', 'luxuoso'], bg: pattern('luxury', ['#14532d', '#052e16', '#d4a017', '#fde68a'], 19) },
  { id: 'bg-anonovo', name: 'Ano Novo', category: 'Comemorativos', themes: ['anonovo'], bg: pattern('fireworks', ['#0f172a', '#000000', '#fbbf24', '#e5e7eb', '#f472b6'], 20) },
  { id: 'bg-anonovo-2', name: 'Réveillon', category: 'Comemorativos', themes: ['anonovo'], styles: ['elegante'], bg: pattern('stars', ['#1e1b4b', '#020617', '#fde68a'], 22) },
  // Minimalistas
  { id: 'bg-min-branco', name: 'Branco', category: 'Minimalistas', styles: ['minimalista'], bg: pattern('frame', ['#ffffff', '#111111', '#111111'], 1) },
  { id: 'bg-min-areia', name: 'Areia', category: 'Minimalistas', styles: ['minimalista', 'delicado'], bg: pattern('paper', ['#f5efe6', '#a8a29e'], 2) },
  { id: 'bg-min-bolinhas', name: 'Bolinhas', category: 'Minimalistas', styles: ['minimalista', 'delicado'], bg: pattern('dots', ['#fdf4ff', '#d8b4fe'], 3) },
  { id: 'bg-min-cinza', name: 'Cinza claro', category: 'Minimalistas', styles: ['minimalista', 'corporativo'], bg: pattern('frame', ['#f4f4f5', '#a1a1aa', '#18181b'], 1) },
  // Elegantes
  { id: 'bg-luxo-preto', name: 'Preto e dourado', category: 'Elegantes', styles: ['luxuoso', 'elegante', 'sofisticado'], bg: pattern('luxury', ['#262626', '#0a0a0a', '#b8860b', '#f5d27a'], 23) },
  { id: 'bg-marmore', name: 'Mármore', category: 'Elegantes', styles: ['sofisticado', 'elegante'], bg: pattern('marble', ['#f8f7f4', '#9ca3af', '#d6b56d'], 24) },
  { id: 'bg-marmore-escuro', name: 'Mármore escuro', category: 'Elegantes', styles: ['luxuoso', 'masculino'], bg: pattern('marble', ['#1c1917', '#57534e', '#c9a227'], 25) },
  { id: 'bg-rose', name: 'Rosé', category: 'Elegantes', styles: ['feminino', 'elegante'], bg: pattern('luxury', ['#fdf2f8', '#f9d5e5', '#be8a60', '#e8c39e'], 26) },
  // Profissionais
  { id: 'bg-pro-azul', name: 'Azul corporativo', category: 'Profissionais', styles: ['corporativo'], bg: pattern('grid', ['#0b1f4b', '#0f172a', '#3b82f6'], 27) },
  { id: 'bg-pro-verde', name: 'Saúde', category: 'Profissionais', styles: ['corporativo', 'minimalista'], bg: pattern('waves', ['#f0fdfa', '#ccfbf1', '#0d9488', '#14b8a6'], 28) },
  { id: 'bg-pro-listras', name: 'Executivo', category: 'Profissionais', styles: ['masculino', 'corporativo'], bg: pattern('diagonal', ['#1f2937', '#111827', '#ffffff', '#f59e0b'], 29) },
  // Abstratos
  { id: 'bg-abs-manchas', name: 'Aurora', category: 'Abstratos', styles: ['moderno', 'feminino'], bg: pattern('blobs', ['#fdf4ff', '#c084fc', '#f472b6', '#60a5fa'], 30) },
  { id: 'bg-abs-noite', name: 'Neon', category: 'Abstratos', styles: ['moderno'], bg: pattern('blobs', ['#0f0a1e', '#7c3aed', '#db2777', '#0ea5e9'], 31) },
  { id: 'bg-abs-geo', name: 'Geométrico', category: 'Abstratos', styles: ['moderno', 'masculino'], bg: pattern('geometric', ['#111827', '#1f2937', '#22d3ee', '#a78bfa', '#f472b6'], 32) },
  { id: 'bg-abs-luzes', name: 'Luzes', category: 'Abstratos', styles: ['elegante'], bg: pattern('bokeh', ['#1e1b4b', '#4c1d95', '#f0abfc', '#fde68a'], 33) },
  { id: 'bg-abs-ondas', name: 'Ondas', category: 'Abstratos', styles: ['moderno', 'delicado'], bg: pattern('waves', ['#eef2ff', '#fae8ff', '#8b5cf6', '#ec4899'], 34) },
  // Texturas
  { id: 'bg-tex-papel', name: 'Papel', category: 'Texturas', bg: pattern('paper', ['#fbf8f1', '#d6c7a1'], 35) },
  { id: 'bg-tex-linho', name: 'Linho', category: 'Texturas', bg: pattern('linen', ['#efe7da', '#8b7355'], 36) },
  { id: 'bg-tex-kraft', name: 'Kraft', category: 'Texturas', bg: pattern('paper', ['#c8a97e', '#6b4f2a'], 37) },
  { id: 'bg-tex-grafite', name: 'Grafite', category: 'Texturas', styles: ['masculino'], bg: pattern('paper', ['#2b2b2b', '#000000'], 38) },
  // Gradientes
  { id: 'bg-gr-uva', name: 'Uva', category: 'Gradientes', bg: gradient(['#7c3aed', '#db2777']) },
  { id: 'bg-gr-por-do-sol', name: 'Pôr do sol', category: 'Gradientes', bg: gradient(['#f97316', '#db2777', '#7c3aed']) },
  { id: 'bg-gr-oceano', name: 'Oceano', category: 'Gradientes', bg: gradient(['#0ea5e9', '#1e3a8a']) },
  { id: 'bg-gr-menta', name: 'Menta', category: 'Gradientes', bg: gradient(['#d1fae5', '#a7f3d0', '#5eead4']) },
  { id: 'bg-gr-pessego', name: 'Pêssego', category: 'Gradientes', bg: gradient(['#fff1e6', '#fbcfe8']) },
  { id: 'bg-gr-noite', name: 'Noite', category: 'Gradientes', bg: gradient(['#0f172a', '#312e81']) },
  // Cores sólidas
  { id: 'bg-s-branco', name: 'Branco', category: 'Cores sólidas', bg: solid('#ffffff') },
  { id: 'bg-s-preto', name: 'Preto', category: 'Cores sólidas', bg: solid('#0a0a0a') },
  { id: 'bg-s-nude', name: 'Nude', category: 'Cores sólidas', bg: solid('#e8d5c4') },
  { id: 'bg-s-lilas', name: 'Lilás', category: 'Cores sólidas', bg: solid('#ede9fe') },
  { id: 'bg-s-rosa', name: 'Rosa', category: 'Cores sólidas', bg: solid('#fce7f3') },
  { id: 'bg-s-verde', name: 'Verde oliva', category: 'Cores sólidas', bg: solid('#3f4e3a') },
  { id: 'bg-s-azul', name: 'Azul marinho', category: 'Cores sólidas', bg: solid('#172554') },
  { id: 'bg-s-terracota', name: 'Terracota', category: 'Cores sólidas', bg: solid('#b45f3c') },
];

export function presetsFor(category: BackgroundCategory): BackgroundPreset[] {
  return BACKGROUND_PRESETS.filter((p) => p.category === category);
}
