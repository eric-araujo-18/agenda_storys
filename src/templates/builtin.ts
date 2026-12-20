/**
 * Modelos prontos. Todos são totalmente editáveis e usam campos dinâmicos:
 * o título é texto livre, o período vem de {periodo} (respeita "Mostrar
 * período geral") e dias/datas/ano/horários vêm do elemento Agenda (respeita
 * "Mostrar data" e "Mostrar ano"). Nenhum modelo força datas ou ano.
 */
import type { StyleId, ThemeId } from '../lib/periods';
import { BACKGROUND_PRESETS } from '../engine/backgrounds/library';
import { createCalendar, createImage, createShape, createText, defaultBackground, defaultCalendarStyle } from '../engine/factory';
import {
  type Background,
  BRAND_LOGO,
  type CalendarStyle,
  type Design,
  type Pagination,
  type StoryElement,
  type TextElement,
  STORY_W,
} from '../engine/types';
import { deepClone } from '../lib/id';

export type TemplateCategory = 'Minimalistas' | 'Elegantes' | 'Temáticos' | 'Profissionais' | 'Promocionais' | 'Modernos';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Minimalistas',
  'Elegantes',
  'Temáticos',
  'Profissionais',
  'Promocionais',
  'Modernos',
];

export interface TemplateContext {
  /** Proporção da logomarca (largura / altura), quando houver. */
  logoAspect: number | null;
}

export interface TemplateDef {
  id: string;
  name: string;
  category: TemplateCategory;
  themes: ThemeId[];
  styles: StyleId[];
  build: (ctx: TemplateContext) => Design;
  /** Divisão sugerida (ex.: listas detalhadas dividem a semana automaticamente). */
  pagination?: Pagination;
}

interface Look {
  bg: Background;
  title: string;
  titleFont: string;
  titleSize?: number;
  titleBold?: boolean;
  titleItalic?: boolean;
  titleColor: string;
  titleCase?: TextElement['textCase'];
  titleShadow?: boolean;
  titleStroke?: string;
  bodyFont: string;
  textColor: string;
  accent: string;
  subtitle?: string;
  cta?: string;
  align?: 'center' | 'left';
  cal: Partial<CalendarStyle>;
  /** Cartão atrás de toda a agenda. */
  card?: { fill: string; opacity: number };
  /** Faixa de destaque atrás do título. */
  banner?: { fill: string; textColor: string };
  /** Linha decorativa sob o período. */
  divider?: string;
}

const bgOf = (id: string): Background => deepClone(BACKGROUND_PRESETS.find((b) => b.id === id)!.bg);

const Y = {
  logo: 298,
  title: 452,
  period: 552,
  subtitle: 610,
  calTop: 655,
  calBottom: 1560,
  cta: 1612,
  contact: 1668,
};

function logoSize(aspect: number | null, box = 140): { w: number; h: number } {
  if (!aspect || !Number.isFinite(aspect)) return { w: box, h: box };
  if (aspect >= 1) {
    const w = Math.min(box * 2.2, box * aspect);
    return { w, h: w / aspect };
  }
  return { w: box * aspect, h: box };
}

function compose(look: Look, ctx: TemplateContext): Design {
  const align = look.align ?? 'center';
  const els: StoryElement[] = [];
  const tx = STORY_W / 2;

  if (look.banner) {
    els.push(createShape({ name: 'Faixa do título', y: Y.title, width: STORY_W, height: 150, cornerRadius: 0, fill: look.banner.fill }));
  }
  if (look.card) {
    els.push(
      createShape({
        name: 'Cartão da agenda',
        y: (Y.calTop + Y.calBottom) / 2,
        width: 1004,
        height: Y.calBottom - Y.calTop + 36,
        cornerRadius: 44,
        fill: look.card.fill,
        opacity: look.card.opacity,
      }),
    );
  }

  const ls = logoSize(ctx.logoAspect);
  els.push(createImage(BRAND_LOGO, ls.w, ls.h, { name: 'Logomarca', role: 'logo', y: Y.logo, x: align === 'left' ? 60 + ls.w / 2 : tx }));

  els.push(
    createText({
      name: 'Título',
      role: 'title',
      text: look.title,
      y: Y.title,
      width: 960,
      fitHeight: Math.min(150, Math.round((look.titleSize ?? 92) * 1.2)),
      fontFamily: look.titleFont,
      fontSize: look.titleSize ?? 92,
      bold: look.titleBold ?? true,
      italic: look.titleItalic ?? false,
      fill: look.banner ? look.banner.textColor : look.titleColor,
      textCase: look.titleCase ?? 'none',
      align,
      lineHeight: 1.05,
      shadow: { enabled: !!look.titleShadow, color: '#000000', blur: 18, offsetX: 0, offsetY: 6, opacity: 0.45 },
      stroke: { enabled: !!look.titleStroke, color: look.titleStroke ?? '#000000', width: 4 },
    }),
  );

  els.push(
    createText({
      name: 'Período',
      role: 'period',
      text: '{periodo}',
      y: Y.period,
      width: 960,
      fitHeight: 50,
      fontFamily: look.bodyFont,
      fontSize: 40,
      bold: false,
      fill: look.accent,
      textCase: 'upper',
      letterSpacing: 2,
      align,
    }),
  );

  if (look.subtitle) {
    els.push(
      createText({
        name: 'Subtítulo',
        role: 'subtitle',
        text: look.subtitle,
        y: Y.subtitle,
        width: 960,
        fitHeight: 42,
        fontFamily: look.bodyFont,
        fontSize: 32,
        bold: false,
        italic: false,
        fill: look.textColor,
        align,
      }),
    );
  } else if (look.divider) {
    els.push(createShape({ name: 'Divisor', y: Y.subtitle, width: 160, height: 6, cornerRadius: 3, fill: look.divider, x: align === 'left' ? 60 + 80 : tx }));
  }

  els.push(
    createCalendar({
      y: (Y.calTop + Y.calBottom) / 2,
      width: 960,
      height: Y.calBottom - Y.calTop,
      style: defaultCalendarStyle({
        fontFamily: look.bodyFont,
        headerFontFamily: look.bodyFont,
        textColor: look.textColor,
        headerColor: look.textColor,
        align: align === 'left' ? 'left' : 'left',
        ...look.cal,
      }),
    }),
  );

  els.push(
    createText({
      name: 'Chamada',
      role: 'cta',
      text: look.cta ?? 'Agende pelo WhatsApp!',
      y: Y.cta,
      width: 960,
      fitHeight: 50,
      fontFamily: look.bodyFont,
      fontSize: 40,
      bold: true,
      fill: look.textColor,
      align,
    }),
  );

  els.push(
    createText({
      name: 'Contato',
      role: 'contact',
      text: '{instagram} • {whatsapp}',
      y: Y.contact,
      width: 960,
      fitHeight: 40,
      fontFamily: look.bodyFont,
      fontSize: 30,
      bold: false,
      fill: look.textColor,
      align,
      opacity: 0.9,
    }),
  );

  return { background: look.bg, elements: els };
}

const t = (
  id: string,
  name: string,
  category: TemplateCategory,
  themes: ThemeId[],
  styles: StyleId[],
  look: () => Look,
  pagination?: Pagination,
): TemplateDef => ({ id, name, category, themes, styles, pagination, build: (ctx) => compose(look(), ctx) });

const darkCard = (opacity = 0.35) => ({ enabled: true, fill: '#000000', opacity, radius: 28 });
const lightCard = (opacity = 0.85, fill = '#ffffff') => ({ enabled: true, fill, opacity, radius: 28 });

export const TEMPLATES: TemplateDef[] = [
  /* ------------------------------ Minimalistas ---------------------------- */
  t('min-classico', 'Clássico', 'Minimalistas', [], ['minimalista', 'corporativo'], () => ({
    bg: bgOf('bg-min-branco'),
    title: 'AGENDA DA SEMANA',
    titleFont: 'Montserrat',
    titleColor: '#111111',
    bodyFont: 'Montserrat',
    textColor: '#111111',
    accent: '#52525b',
    subtitle: 'Confira os horários disponíveis!',
    cal: { chipStyle: 'outline', dayCard: lightCard(1, '#f4f4f5') },
  })),
  t('min-areia', 'Areia', 'Minimalistas', [], ['minimalista', 'delicado'], () => ({
    bg: bgOf('bg-min-areia'),
    title: 'Agenda aberta',
    titleFont: 'Playfair Display',
    titleSize: 100,
    titleColor: '#4a3728',
    bodyFont: 'Lora',
    textColor: '#4a3728',
    accent: '#8a6f55',
    divider: '#b89b7a',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.55), uppercase: false },
  })),
  t('min-lilas', 'Lilás', 'Minimalistas', [], ['minimalista', 'feminino'], () => ({
    bg: bgOf('bg-min-bolinhas'),
    title: 'HORÁRIOS DISPONÍVEIS',
    titleFont: 'Poppins',
    titleSize: 84,
    titleColor: '#5b21b6',
    bodyFont: 'Poppins',
    textColor: '#3b0764',
    accent: '#7c3aed',
    subtitle: 'Escolha o melhor horário para você',
    cal: { chipStyle: 'filled', dayCard: lightCard(0.9), colors: { available: '#16a34a', busy: '#dc2626', unavailable: '#a1a1aa' } },
  })),
  t('min-tabela', 'Tabela semanal', 'Minimalistas', [], ['minimalista', 'corporativo'], () => ({
    bg: bgOf('bg-min-cinza'),
    title: 'AGENDA DA SEMANA',
    titleFont: 'Inter',
    titleSize: 88,
    titleColor: '#18181b',
    bodyFont: 'Inter',
    textColor: '#18181b',
    accent: '#52525b',
    subtitle: 'Confira os horários disponíveis!',
    cal: { layout: 'grid', chipStyle: 'filled', dayCard: lightCard(1), maxFontSize: 34 },
  })),

  /* ------------------------------- Elegantes ------------------------------ */
  t('ele-dourado', 'Preto e dourado', 'Elegantes', [], ['luxuoso', 'elegante', 'sofisticado'], () => ({
    bg: bgOf('bg-luxo-preto'),
    title: 'Agenda Aberta',
    titleFont: 'Great Vibes',
    titleSize: 130,
    titleBold: false,
    titleColor: '#f5d27a',
    bodyFont: 'Montserrat',
    textColor: '#f5f5f4',
    accent: '#e7c66b',
    divider: '#d4af37',
    cal: {
      chipStyle: 'outline',
      headerColor: '#f5d27a',
      dayCard: darkCard(0.45),
      colors: { available: '#4ade80', busy: '#f87171', unavailable: '#a8a29e' },
    },
  })),
  t('ele-marmore', 'Mármore', 'Elegantes', [], ['sofisticado', 'elegante'], () => ({
    bg: bgOf('bg-marmore'),
    title: 'Minha Agenda',
    titleFont: 'Playfair Display',
    titleSize: 104,
    titleItalic: true,
    titleColor: '#1c1917',
    bodyFont: 'Lora',
    textColor: '#1c1917',
    accent: '#a17c2f',
    divider: '#c9a227',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.78), uppercase: false, headerColor: '#7a5c1e' },
  })),
  t('ele-rose', 'Rosé', 'Elegantes', [], ['feminino', 'elegante', 'delicado'], () => ({
    bg: bgOf('bg-rose'),
    title: 'Horários disponíveis',
    titleFont: 'Playfair Display',
    titleSize: 88,
    titleColor: '#6b3e2e',
    bodyFont: 'Raleway',
    textColor: '#5a3426',
    accent: '#a0674b',
    subtitle: 'Reserve o seu momento',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.7), uppercase: false, colors: { available: '#15803d', busy: '#be123c', unavailable: '#a8a29e' } },
  })),
  t('ele-marmore-escuro', 'Mármore escuro', 'Elegantes', [], ['luxuoso', 'masculino', 'sofisticado'], () => ({
    bg: bgOf('bg-marmore-escuro'),
    title: 'AGENDA',
    titleFont: 'Abril Fatface',
    titleSize: 120,
    titleBold: false,
    titleColor: '#e7c66b',
    bodyFont: 'Montserrat',
    textColor: '#fafaf9',
    accent: '#d6b56d',
    subtitle: 'Horários da semana',
    cal: { chipStyle: 'outline', dayCard: darkCard(0.5), headerColor: '#e7c66b', colors: { available: '#4ade80', busy: '#f87171', unavailable: '#a8a29e' } },
  })),

  /* ----------------------------- Profissionais ---------------------------- */
  t('pro-azul', 'Corporativo azul', 'Profissionais', [], ['corporativo'], () => ({
    bg: bgOf('bg-pro-azul'),
    title: 'AGENDA DA SEMANA',
    titleFont: 'Montserrat',
    titleSize: 86,
    titleColor: '#ffffff',
    bodyFont: 'Montserrat',
    textColor: '#ffffff',
    accent: '#93c5fd',
    subtitle: 'Confira os horários disponíveis!',
    cal: { chipStyle: 'filled', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.08, radius: 24 }, colors: { available: '#22c55e', busy: '#ef4444', unavailable: '#64748b' } },
  })),
  t('pro-saude', 'Saúde e bem-estar', 'Profissionais', [], ['corporativo', 'minimalista'], () => ({
    bg: bgOf('bg-pro-verde'),
    title: 'Horários disponíveis',
    titleFont: 'Nunito',
    titleSize: 90,
    titleColor: '#134e4a',
    bodyFont: 'Nunito',
    textColor: '#134e4a',
    accent: '#0f766e',
    subtitle: 'Agende sua consulta',
    cal: { layout: 'list', showStatusText: true, dayCard: lightCard(0.85), uppercase: false },
  }), { mode: 'auto', daysPerStory: 4 }),
  t('pro-executivo', 'Executivo', 'Profissionais', [], ['masculino', 'corporativo'], () => ({
    bg: bgOf('bg-pro-listras'),
    title: 'AGENDA',
    titleFont: 'Oswald',
    titleSize: 120,
    titleColor: '#ffffff',
    bodyFont: 'Inter',
    textColor: '#f9fafb',
    accent: '#f59e0b',
    subtitle: 'Horários para atendimento',
    align: 'left',
    cal: { chipStyle: 'outline', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.06, radius: 16 }, headerColor: '#fbbf24', colors: { available: '#4ade80', busy: '#f87171', unavailable: '#9ca3af' } },
  })),
  t('pro-tabela-escura', 'Tabela noturna', 'Profissionais', [], ['corporativo', 'moderno'], () => ({
    bg: bgOf('bg-gr-noite'),
    title: 'AGENDA DA SEMANA',
    titleFont: 'Poppins',
    titleSize: 80,
    titleColor: '#ffffff',
    bodyFont: 'Poppins',
    textColor: '#ffffff',
    accent: '#a5b4fc',
    subtitle: 'Confira os horários disponíveis!',
    cal: { layout: 'grid', chipStyle: 'filled', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.08, radius: 28 }, maxFontSize: 34, colors: { available: '#22c55e', busy: '#ef4444', unavailable: '#475569' } },
  })),

  /* -------------------------------- Modernos ------------------------------ */
  t('mod-aurora', 'Aurora', 'Modernos', [], ['moderno', 'feminino'], () => ({
    bg: bgOf('bg-abs-manchas'),
    title: 'AGENDA ABERTA!',
    titleFont: 'Poppins',
    titleSize: 96,
    titleColor: '#3b0764',
    bodyFont: 'Poppins',
    textColor: '#2e1065',
    accent: '#6d28d9',
    subtitle: 'Garanta já o seu horário',
    card: { fill: '#ffffff', opacity: 0.55 },
    cal: { chipStyle: 'soft', dayCard: lightCard(0.75) },
  })),
  t('mod-neon', 'Neon', 'Modernos', [], ['moderno'], () => ({
    bg: bgOf('bg-abs-noite'),
    title: 'HORÁRIOS LIVRES',
    titleFont: 'Poppins',
    titleSize: 92,
    titleColor: '#ffffff',
    titleShadow: true,
    bodyFont: 'Poppins',
    textColor: '#ffffff',
    accent: '#f0abfc',
    subtitle: 'Confira e reserve o seu',
    cal: { chipStyle: 'filled', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.1, radius: 32 }, colors: { available: '#22c55e', busy: '#ef4444', unavailable: '#6b7280' } },
  })),
  t('mod-geo', 'Geométrico', 'Modernos', [], ['moderno', 'masculino'], () => ({
    bg: bgOf('bg-abs-geo'),
    title: 'AGENDA DA SEMANA',
    titleFont: 'Bebas Neue',
    titleSize: 128,
    titleBold: false,
    titleColor: '#ffffff',
    bodyFont: 'Montserrat',
    textColor: '#f9fafb',
    accent: '#22d3ee',
    align: 'left',
    divider: '#22d3ee',
    cal: { chipStyle: 'outline', dayCard: { enabled: true, fill: '#000000', opacity: 0.35, radius: 20 }, headerColor: '#67e8f9', colors: { available: '#4ade80', busy: '#fb7185', unavailable: '#9ca3af' } },
  })),
  t('mod-ondas', 'Ondas', 'Modernos', [], ['moderno', 'delicado'], () => ({
    bg: bgOf('bg-abs-ondas'),
    title: 'Agenda liberada',
    titleFont: 'Dancing Script',
    titleSize: 120,
    titleColor: '#6d28d9',
    bodyFont: 'Nunito',
    textColor: '#3b0764',
    accent: '#a21caf',
    divider: '#c026d3',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.8) },
  })),

  /* ------------------------------ Promocionais ---------------------------- */
  t('promo-ultimos', 'Últimos horários', 'Promocionais', [], ['moderno', 'divertido'], () => ({
    bg: bgOf('bg-gr-por-do-sol'),
    title: 'ÚLTIMOS HORÁRIOS!',
    titleFont: 'Bebas Neue',
    titleSize: 130,
    titleBold: false,
    titleColor: '#ffffff',
    banner: { fill: '#111111', textColor: '#facc15' },
    bodyFont: 'Montserrat',
    textColor: '#ffffff',
    accent: '#fff7ed',
    subtitle: 'Corra e garanta o seu!',
    cta: 'Chame agora no WhatsApp!',
    cal: { onlyAvailable: true, chipStyle: 'filled', dayCard: { enabled: true, fill: '#000000', opacity: 0.25, radius: 28 } },
  })),
  t('promo-aberta', 'Agenda aberta', 'Promocionais', [], ['divertido'], () => ({
    bg: bgOf('bg-carnaval'),
    title: 'Agenda aberta!',
    titleFont: 'Pacifico',
    titleSize: 104,
    titleBold: false,
    titleColor: '#ffffff',
    titleShadow: true,
    bodyFont: 'Poppins',
    textColor: '#1f2937',
    accent: '#ffffff',
    card: { fill: '#ffffff', opacity: 0.92 },
    cta: 'Garanta seu horário!',
    cal: { chipStyle: 'filled', dayCard: lightCard(1, '#f5f3ff') },
  })),
  t('promo-garanta', 'Garanta seu horário', 'Promocionais', [], ['moderno'], () => ({
    bg: bgOf('bg-gr-uva'),
    title: 'GARANTA SEU HORÁRIO!',
    titleFont: 'Montserrat',
    titleSize: 84,
    titleColor: '#ffffff',
    banner: { fill: '#ffffff', textColor: '#6d28d9' },
    bodyFont: 'Montserrat',
    textColor: '#ffffff',
    accent: '#fce7f3',
    subtitle: 'Vagas limitadas',
    cal: { chipStyle: 'filled', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.14, radius: 28 } },
  })),

  /* ------------------------------- Temáticos ------------------------------ */
  t('tema-natal', 'Natal', 'Temáticos', ['natal'], ['divertido'], () => ({
    bg: bgOf('bg-natal'),
    title: 'Agenda de Natal',
    titleFont: 'Great Vibes',
    titleSize: 124,
    titleBold: false,
    titleColor: '#fde68a',
    titleShadow: true,
    bodyFont: 'Montserrat',
    textColor: '#1f2937',
    accent: '#fef3c7',
    card: { fill: '#fffbeb', opacity: 0.94 },
    cal: { chipStyle: 'soft', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 }, headerColor: '#991b1b' },
    cta: 'Agende seu horário de fim de ano!',
  })),
  t('tema-natal-elegante', 'Natal elegante', 'Temáticos', ['natal'], ['elegante', 'luxuoso'], () => ({
    bg: bgOf('bg-natal-2'),
    title: 'Boas Festas',
    titleFont: 'Playfair Display',
    titleSize: 104,
    titleItalic: true,
    titleColor: '#fde68a',
    bodyFont: 'Lora',
    textColor: '#fefce8',
    accent: '#fcd34d',
    subtitle: 'Horários disponíveis para o Natal',
    cal: { chipStyle: 'outline', dayCard: darkCard(0.35), headerColor: '#fde68a', uppercase: false, colors: { available: '#86efac', busy: '#fca5a5', unavailable: '#a8a29e' } },
  })),
  t('tema-anonovo', 'Ano Novo', 'Temáticos', ['anonovo'], ['elegante'], () => ({
    bg: bgOf('bg-anonovo'),
    title: 'AGENDA DE ANO NOVO',
    titleFont: 'Montserrat',
    titleSize: 80,
    titleColor: '#fde68a',
    bodyFont: 'Montserrat',
    textColor: '#ffffff',
    accent: '#e5e7eb',
    subtitle: 'Comece o ano com o pé direito!',
    cal: { chipStyle: 'filled', dayCard: darkCard(0.5) },
  })),
  t('tema-verao', 'Verão', 'Temáticos', ['verao'], ['divertido'], () => ({
    bg: bgOf('bg-verao'),
    title: 'Agenda de Verão',
    titleFont: 'Pacifico',
    titleSize: 100,
    titleBold: false,
    titleColor: '#ffffff',
    titleShadow: true,
    bodyFont: 'Poppins',
    textColor: '#0c4a6e',
    accent: '#ffffff',
    card: { fill: '#ffffff', opacity: 0.85 },
    cal: { chipStyle: 'soft', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 } },
  })),
  t('tema-outono', 'Outono', 'Temáticos', ['outono'], ['delicado'], () => ({
    bg: bgOf('bg-outono'),
    title: 'Agenda de Outono',
    titleFont: 'Playfair Display',
    titleSize: 96,
    titleColor: '#7c2d12',
    bodyFont: 'Lora',
    textColor: '#431407',
    accent: '#c2410c',
    divider: '#c2410c',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.82), uppercase: false },
  })),
  t('tema-inverno', 'Inverno', 'Temáticos', ['inverno'], ['elegante'], () => ({
    bg: bgOf('bg-inverno'),
    title: 'AGENDA DE INVERNO',
    titleFont: 'Montserrat',
    titleSize: 80,
    titleColor: '#ffffff',
    titleShadow: true,
    bodyFont: 'Montserrat',
    textColor: '#0f172a',
    accent: '#e0f2fe',
    card: { fill: '#ffffff', opacity: 0.88 },
    cal: { chipStyle: 'soft', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 }, headerColor: '#1e3a8a' },
  })),
  t('tema-primavera', 'Primavera', 'Temáticos', ['primavera'], ['delicado', 'feminino'], () => ({
    bg: bgOf('bg-primavera'),
    title: 'Agenda florida',
    titleFont: 'Dancing Script',
    titleSize: 116,
    titleColor: '#be185d',
    bodyFont: 'Nunito',
    textColor: '#4a044e',
    accent: '#9d174d',
    card: { fill: '#ffffff', opacity: 0.7 },
    cal: { chipStyle: 'soft', dayCard: lightCard(0.6) },
  })),
  t('tema-carnaval', 'Carnaval', 'Temáticos', ['carnaval'], ['divertido'], () => ({
    bg: bgOf('bg-carnaval'),
    title: 'AGENDA DE CARNAVAL',
    titleFont: 'Bebas Neue',
    titleSize: 120,
    titleBold: false,
    titleColor: '#ffffff',
    titleStroke: '#4c1d95',
    bodyFont: 'Poppins',
    textColor: '#1f2937',
    accent: '#ffffff',
    card: { fill: '#ffffff', opacity: 0.92 },
    cal: { chipStyle: 'filled', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 }, headerColor: '#6d28d9' },
  })),
  t('tema-pascoa', 'Páscoa', 'Temáticos', ['pascoa'], ['delicado'], () => ({
    bg: bgOf('bg-pascoa'),
    title: 'Agenda de Páscoa',
    titleFont: 'Dancing Script',
    titleSize: 112,
    titleColor: '#7c3aed',
    bodyFont: 'Nunito',
    textColor: '#3b0764',
    accent: '#6d28d9',
    divider: '#f9a8d4',
    cal: { chipStyle: 'soft', dayCard: lightCard(0.8) },
  })),
  t('tema-maes', 'Dia das Mães', 'Temáticos', ['maes'], ['feminino', 'delicado'], () => ({
    bg: bgOf('bg-maes'),
    title: 'Especial Dia das Mães',
    titleFont: 'Playfair Display',
    titleSize: 84,
    titleItalic: true,
    titleColor: '#9f1239',
    bodyFont: 'Raleway',
    textColor: '#4c0519',
    accent: '#be123c',
    card: { fill: '#ffffff', opacity: 0.72 },
    cal: { chipStyle: 'soft', dayCard: lightCard(0.6), uppercase: false },
  })),
  t('tema-namorados', 'Dia dos Namorados', 'Temáticos', ['namorados'], ['feminino'], () => ({
    bg: bgOf('bg-namorados'),
    title: 'Agenda do Amor',
    titleFont: 'Great Vibes',
    titleSize: 128,
    titleBold: false,
    titleColor: '#ffffff',
    titleShadow: true,
    bodyFont: 'Poppins',
    textColor: '#4c0519',
    accent: '#ffe4e6',
    card: { fill: '#fff1f2', opacity: 0.92 },
    cal: { chipStyle: 'soft', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 }, headerColor: '#be123c' },
  })),
  t('tema-juninas', 'Festa Junina', 'Temáticos', ['juninas'], ['divertido'], () => ({
    bg: bgOf('bg-juninas'),
    title: 'Arraiá de Horários',
    titleFont: 'Pacifico',
    titleSize: 92,
    titleBold: false,
    titleColor: '#fef3c7',
    titleShadow: true,
    bodyFont: 'Poppins',
    textColor: '#422006',
    accent: '#fef3c7',
    card: { fill: '#fffbeb', opacity: 0.93 },
    cal: { chipStyle: 'filled', dayCard: { enabled: false, fill: '#ffffff', opacity: 0, radius: 0 }, headerColor: '#9a3412' },
  })),
  t('tema-pais', 'Dia dos Pais', 'Temáticos', ['pais'], ['masculino'], () => ({
    bg: bgOf('bg-pais'),
    title: 'ESPECIAL DIA DOS PAIS',
    titleFont: 'Oswald',
    titleSize: 92,
    titleColor: '#ffffff',
    bodyFont: 'Inter',
    textColor: '#f8fafc',
    accent: '#38bdf8',
    subtitle: 'Horários disponíveis',
    cal: { chipStyle: 'outline', dayCard: darkCard(0.4), headerColor: '#7dd3fc', colors: { available: '#4ade80', busy: '#f87171', unavailable: '#94a3b8' } },
  })),
  t('tema-halloween', 'Halloween', 'Temáticos', ['halloween'], ['divertido'], () => ({
    bg: bgOf('bg-halloween'),
    title: 'AGENDA ASSUSTADORA',
    titleFont: 'Bebas Neue',
    titleSize: 118,
    titleBold: false,
    titleColor: '#fb923c',
    bodyFont: 'Montserrat',
    textColor: '#faf5ff',
    accent: '#fde68a',
    subtitle: 'Horários de outubro',
    cal: { chipStyle: 'filled', dayCard: darkCard(0.55), headerColor: '#fdba74' },
  })),
  t('tema-blackfriday', 'Black Friday', 'Temáticos', ['blackfriday'], ['moderno'], () => ({
    bg: bgOf('bg-blackfriday'),
    title: 'BLACK FRIDAY',
    titleFont: 'Bebas Neue',
    titleSize: 150,
    titleBold: false,
    titleColor: '#facc15',
    bodyFont: 'Montserrat',
    textColor: '#ffffff',
    accent: '#ffffff',
    subtitle: 'Horários especiais com desconto',
    cal: { chipStyle: 'outline', dayCard: { enabled: true, fill: '#ffffff', opacity: 0.08, radius: 20 }, headerColor: '#facc15', colors: { available: '#4ade80', busy: '#f87171', unavailable: '#71717a' } },
  })),
];

/** Story em branco (fundo branco, título, período e agenda). */
export const BLANK_TEMPLATE: TemplateDef = t('em-branco', 'Em branco', 'Minimalistas', [], ['minimalista'], () => ({
  bg: defaultBackground({ kind: 'solid', color: '#ffffff' }),
  title: 'MINHA AGENDA',
  titleFont: 'Montserrat',
  titleColor: '#111111',
  bodyFont: 'Montserrat',
  textColor: '#111111',
  accent: '#52525b',
  cal: { chipStyle: 'soft', dayCard: lightCard(1, '#f4f4f5') },
}));

export function findTemplate(id: string | undefined): TemplateDef | undefined {
  if (!id) return undefined;
  if (id === BLANK_TEMPLATE.id) return BLANK_TEMPLATE;
  return TEMPLATES.find((tp) => tp.id === id);
}
