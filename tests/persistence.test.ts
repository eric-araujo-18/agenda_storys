import { describe, expect, it } from 'vitest';
import { useProjects } from '../src/store/projects';
import { createProjectFromTemplate } from '../src/engine/project';
import { TEMPLATES } from '../src/templates/builtin';
import { makePeriod } from '../src/lib/periods';
import { migrateProject } from '../src/engine/migrate';

describe('projetos salvos', () => {
  it('salva e recupera datas originais e preferências de exibição', async () => {
    const p = createProjectFromTemplate(TEMPLATES[0], {
      period: makePeriod('week', '2026-12-28'),
      display: { showDate: true, showYear: false, showPeriod: false, periodFormat: 'curto' },
      ctx: { logoAspect: null },
    });
    p.excludedDates = ['2026-12-31'];
    p.pagination = { mode: 'manual', daysPerStory: 3 };
    await useProjects.getState().save(p);

    // simula reabrir o aplicativo
    useProjects.setState({ projects: {}, loaded: false });
    await useProjects.getState().load();
    const loaded = useProjects.getState().projects[p.id];
    expect(loaded).toBeDefined();
    expect(loaded.period).toEqual({ mode: 'week', start: '2026-12-28', end: '2027-01-03' });
    expect(loaded.display).toEqual(p.display);
    expect(loaded.excludedDates).toEqual(['2026-12-31']);
    expect(loaded.pagination).toEqual({ mode: 'manual', daysPerStory: 3 });
    expect(loaded.design).toEqual(p.design);
  });

  it('duplica e exclui projetos', async () => {
    const p = createProjectFromTemplate(TEMPLATES[1], { period: makePeriod('day', '2026-12-21'), ctx: { logoAspect: null } });
    await useProjects.getState().save(p);
    const copy = await useProjects.getState().duplicate(p.id);
    expect(copy).not.toBeNull();
    expect(copy!.id).not.toBe(p.id);
    expect(copy!.period).toEqual(p.period);
    await useProjects.getState().remove(p.id);
    useProjects.setState({ projects: {}, loaded: false });
    await useProjects.getState().load();
    expect(useProjects.getState().projects[p.id]).toBeUndefined();
    expect(useProjects.getState().projects[copy!.id]).toBeDefined();
  });

  it('normaliza projetos incompletos sem perder datas', () => {
    const m = migrateProject({ id: 'x', design: { elements: [] }, period: { mode: 'week', start: '2026-12-21', end: '2026-12-27' } });
    expect(m?.period.start).toBe('2026-12-21');
    expect(m?.display.showDate).toBe(true);
    expect(migrateProject(null)).toBeNull();
  });
});
