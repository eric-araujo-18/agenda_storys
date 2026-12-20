import { describe, expect, it } from 'vitest';
import { BLANK_TEMPLATE, TEMPLATES, TEMPLATE_CATEGORIES } from '../src/templates/builtin';
import { createProjectFromTemplate } from '../src/engine/project';
import { makePeriod, THEME_LABELS, type ThemeId } from '../src/lib/periods';
import { renderedText, textContextFor, buildStoryModel } from '../src/engine/model';
import { emptyAgenda } from '../src/lib/schedule';
import { EMPTY_BRAND } from '../src/lib/brand';
import { STORY_H, STORY_W, type TextElement } from '../src/engine/types';
import { approxMeasure } from './helpers';

const ALL = [BLANK_TEMPLATE, ...TEMPLATES];

describe('modelos', () => {
  it('existem modelos em todas as categorias e para todos os temas sazonais', () => {
    for (const c of TEMPLATE_CATEGORIES) expect(TEMPLATES.some((t) => t.category === c), c).toBe(true);
    for (const theme of Object.keys(THEME_LABELS) as ThemeId[]) {
      expect(TEMPLATES.some((t) => t.themes.includes(theme)), theme).toBe(true);
    }
  });

  it('nenhum modelo obriga datas ou ano', () => {
    for (const tpl of ALL) {
      const p = createProjectFromTemplate(tpl, {
        period: makePeriod('week', '2026-12-21'),
        display: { showDate: false, showYear: false, showPeriod: false, periodFormat: 'extenso' },
        ctx: { logoAspect: null },
      });
      const model = buildStoryModel(p, emptyAgenda(), approxMeasure);
      const ctx = textContextFor(p, model.pages[0], { ...EMPTY_BRAND, instagram: 'meuperfil', whatsapp: '85999998888' });
      for (const el of p.design.elements) {
        if (el.type !== 'text') continue;
        const t = renderedText(el, ctx) ?? '';
        expect(t, `${tpl.id}: ${el.text}`).not.toMatch(/\d{1,2}\/\d{1,2}/);
        expect(t, `${tpl.id}: ${el.text}`).not.toMatch(/20\d\d/);
        expect(t.toLowerCase(), `${tpl.id}: ${el.text}`).not.toMatch(/dezembro/);
      }
      expect(model.shownDays.every((d) => d.dateLabel === ''), tpl.id).toBe(true);
    }
  });

  it('cada modelo tem uma agenda, campos dinâmicos e elementos dentro da arte', () => {
    for (const tpl of ALL) {
      const d = tpl.build({ logoAspect: 2 });
      expect(d.elements.filter((e) => e.type === 'calendar').length, tpl.id).toBe(1);
      expect(d.elements.some((e) => e.type === 'text' && e.role === 'title'), tpl.id).toBe(true);
      expect(d.elements.some((e) => e.type === 'text' && e.text.includes('{periodo}')), tpl.id).toBe(true);
      for (const e of d.elements) {
        const w = 'width' in e ? e.width : 0;
        const h = e.type === 'text' ? (e.fitHeight ?? e.fontSize * 1.2) : 'height' in e ? e.height : 0;
        expect(e.x - w / 2, `${tpl.id}/${e.name}`).toBeGreaterThanOrEqual(0);
        expect(e.x + w / 2, `${tpl.id}/${e.name}`).toBeLessThanOrEqual(STORY_W);
        expect(e.y - h / 2, `${tpl.id}/${e.name}`).toBeGreaterThanOrEqual(0);
        expect(e.y + h / 2, `${tpl.id}/${e.name}`).toBeLessThanOrEqual(STORY_H);
      }
    }
  });

  it('elementos principais dos modelos não se sobrepõem', () => {
    for (const tpl of ALL) {
      const d = tpl.build({ logoAspect: 1 });
      const boxes = d.elements
        .filter((e) => e.type !== 'shape')
        .map((e) => {
          const w = 'width' in e ? e.width : 0;
          const h = e.type === 'text' ? ((e as TextElement).fitHeight ?? e.fontSize * 1.2) : 'height' in e ? e.height : 0;
          return { name: e.name, x1: e.x - w / 2, x2: e.x + w / 2, y1: e.y - h / 2, y2: e.y + h / 2 };
        });
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const overlapY = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
          const overlapX = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
          expect(overlapX > 1 && overlapY > 1, `${tpl.id}: ${a.name} × ${b.name}`).toBe(false);
        }
      }
    }
  });

  it('textos de contato somem quando a identidade visual está vazia', () => {
    const p = createProjectFromTemplate(TEMPLATES[0], { period: makePeriod('week', '2026-12-21'), ctx: { logoAspect: null } });
    const model = buildStoryModel(p, emptyAgenda(), approxMeasure);
    const contact = p.design.elements.find((e) => e.type === 'text' && e.role === 'contact') as TextElement;
    expect(renderedText(contact, textContextFor(p, model.pages[0], EMPTY_BRAND))).toBeNull();
    expect(
      renderedText(contact, textContextFor(p, model.pages[0], { ...EMPTY_BRAND, instagram: 'studio.bela' })),
    ).toBe('@studio.bela');
    expect(
      renderedText(contact, textContextFor(p, model.pages[0], { ...EMPTY_BRAND, instagram: '@studio', whatsapp: '(85) 99999-8888' })),
    ).toBe('@studio • (85) 99999-8888');
  });
});
