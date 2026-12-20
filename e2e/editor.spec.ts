import { type Page, expect, test } from '@playwright/test';
import path from 'node:path';
import {
  FIXTURES,
  createStory,
  currentProject,
  isMobile,
  mouseDrag,
  openTool,
  storyToScreen,
  tapStory,
  touchGesture,
  waitSaved,
} from './helpers';

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

async function setRange(page: Page, label: string, value: number) {
  await page.getByRole('slider', { name: label }).evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

test.describe('Editor', () => {
  test('título e logomarca: editar texto, inserir logo da identidade visual', async ({ page }) => {
    // identidade visual com logomarca
    await page.goto('./#/identidade');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Enviar logomarca' }).click();
    await (await chooser).setFiles(path.join(FIXTURES, 'logo.png'));
    await expect(page.getByRole('button', { name: 'Trocar logomarca' })).toBeVisible();
    await page.getByPlaceholder('@seuperfil').first().fill('studiobela');

    await createStory(page, 'Clássico');
    const p = await currentProject(page);
    const title = p.design.elements.find((e) => e.role === 'title')!;
    expect(title.text).toBeTruthy();

    // toca no título → painel de texto abre automaticamente
    await tapStory(page, title.x, title.y);
    const box = page.getByRole('textbox', { name: 'Conteúdo do texto' });
    await expect(box).toBeVisible();
    await box.fill('AGENDA DE TESTE');
    await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === title.id)?.text, (t) => t === 'AGENDA DE TESTE');

    // o modelo já traz a logomarca (vinculada à identidade visual)
    const logo = (await currentProject(page)).design.elements.find((e) => e.role === 'logo');
    expect(logo?.assetId).toBe('brand:logo');

    // inserir mais uma logo pela ferramenta Marca
    await openTool(page, 'Marca');
    await page.getByRole('button', { name: '+ Logomarca' }).click();
    await waitSaved(page, (pr) => pr.design.elements.filter((e) => e.assetId === 'brand:logo').length, (n) => n === 2);
  });

  test('arrastar, redimensionar, girar e desfazer/refazer', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Imagem');
    await page.getByRole('button', { name: 'Retângulo' }).click();
    await waitSaved(page, (pr) => pr.design.elements.at(-1)?.type, (t) => t === 'shape');
    const shape = (await currentProject(page)).design.elements.at(-1)!;
    expect(shape.width).toBe(600);

    // arrastar
    const from = await storyToScreen(page, shape.x, shape.y);
    const to = await storyToScreen(page, shape.x + 80, shape.y + 200);
    if (isMobile(page)) await touchGesture(page, [[from, to]]);
    else await mouseDrag(page, from, to);
    await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => near(e.x, shape.x + 80, 12) && near(e.y, shape.y + 200, 12), 'posição após arrastar');

    // desfazer / refazer
    await page.getByRole('button', { name: 'Desfazer', exact: true }).first().click();
    await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => e.x === shape.x && e.y === shape.y, 'desfazer');
    await page.getByRole('button', { name: 'Refazer', exact: true }).first().click();
    await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => near(e.x, shape.x + 80, 12), 'refazer');

    const moved = (await currentProject(page)).design.elements.find((e) => e.id === shape.id)!;
    const c = await storyToScreen(page, moved.x, moved.y);
    if (isMobile(page)) {
      // pinça com dois dedos: dobra o tamanho e gira 30°
      const r = 40;
      const a = (30 * Math.PI) / 180;
      const end = (d: number) => ({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d });
      await touchGesture(page, [
        [{ x: c.x - r, y: c.y }, end(-2 * r)],
        [{ x: c.x + r, y: c.y }, end(2 * r)],
      ]);
      await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => near(e.width, 1200, 40) && near(e.rotation, 30, 3), 'pinça (escala e rotação)');
    } else {
      // alça do canto inferior direito (redimensionar)
      const corner = await storyToScreen(page, moved.x + moved.width / 2, moved.y + moved.height / 2);
      await mouseDrag(page, { x: corner.x + 4, y: corner.y + 4 }, { x: corner.x + 64, y: corner.y + 34 });
      await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => e.width > 650 && e.height > 220, 'redimensionar');
      // alça de rotação (acima do centro)
      const now = (await currentProject(page)).design.elements.find((e) => e.id === shape.id)!;
      const center = await storyToScreen(page, now.x, now.y);
      const top = await storyToScreen(page, now.x, now.y - now.height / 2);
      await mouseDrag(page, { x: top.x, y: top.y - 4 - 26 }, { x: center.x + 220, y: center.y });
      await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === shape.id)!, (e) => near(e.rotation, 90, 3), 'girar');
    }
  });

  test('fundo com foto da galeria e ajustes', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Fundo');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Foto da galeria' }).click();
    await (await chooser).setFiles(path.join(FIXTURES, 'foto.jpg'));
    await waitSaved(page, (pr) => pr.design.background, (b) => b.kind === 'image' && !!b.imageAssetId, 'fundo com foto');
    await page.getByRole('tab', { name: 'Ajustes' }).click();
    await setRange(page, 'Desfoque', 6);
    await waitSaved(page, (pr) => (pr.design.background as unknown as { filters: { blur: number } }).filters.blur, (b) => b === 6, 'desfoque');
  });

  test('opções de data, ano e período são independentes e nunca obrigatórias', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Datas');
    await page.getByRole('switch', { name: /^Mostrar data/ }).click();
    await page.getByRole('switch', { name: /^Mostrar período geral/ }).click();
    await page.getByRole('switch', { name: /^Mostrar ano/ }).click();
    await waitSaved(page, (pr) => pr.display, (d) => !d.showDate && !d.showPeriod && d.showYear);
    // as datas reais continuam guardadas
    const pr = await currentProject(page);
    expect(pr.period.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // o texto do período some da arte (camadas mostram que não aparece)
    await openTool(page, 'Camadas');
    await expect(page.getByText(/sem conteúdo \(não aparece\)/).first()).toBeVisible();

    // volta a mostrar
    await openTool(page, 'Datas');
    await page.getByRole('switch', { name: /^Mostrar período geral/ }).click();
    await waitSaved(page, (p) => p.display.showPeriod, (v) => v === true);
  });

  test('virada de mês e ano: dia da semana sempre bate com a data', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Datas');
    await page.getByRole('radio', { name: 'Semana' }).click();
    await page.getByLabel('A partir de').fill('2026-12-28');
    await expect(page.getByText('28 de dezembro de 2026 a 3 de janeiro de 2027', { exact: true })).toBeVisible();
    await waitSaved(page, (p) => p.period, (p) => p.start === '2026-12-28' && p.end === '2027-01-03');

    await openTool(page, 'Agenda');
    await expect(page.locator('section[aria-label="Quinta-feira, 31/12"]')).toBeVisible();
    await expect(page.locator('section[aria-label="Sexta-feira, 01/01"]')).toBeVisible();
    await expect(page.locator('section[aria-label="Domingo, 03/01"]')).toBeVisible();

    // avançar para a semana seguinte mantém o alinhamento
    await openTool(page, 'Datas');
    await page.getByRole('button', { name: 'Próximo período' }).click();
    await waitSaved(page, (p) => p.period, (p) => p.start === '2027-01-04' && p.end === '2027-01-10');
  });

  test('vários Stories mantêm as preferências e são salvos', async ({ page }) => {
    await createStory(page, 'Clássico', { preset: 'Próxima semana' });
    await openTool(page, 'Datas');
    await page.getByRole('switch', { name: /^Mostrar ano/ }).click();
    await page.getByRole('radio', { name: 'Dias por Story' }).click();
    await setRange(page, 'Dias em cada Story', 2);
    await waitSaved(page, (p) => p.pagination, (g) => g.mode === 'manual' && g.daysPerStory === 2);
    await expect(page.getByText('Story 1 de 4')).toBeVisible();
    await page.getByRole('button', { name: 'Próximo Story' }).click();
    await expect(page.getByText('Story 2 de 4')).toBeVisible();

    // recarrega: projeto, divisão e preferências continuam
    await page.reload();
    await expect(page.getByText(/Story \d de 4/)).toBeVisible();
    const p = await currentProject(page);
    expect(p.display.showYear).toBe(true);
    expect(p.pagination).toMatchObject({ mode: 'manual', daysPerStory: 2 });

    // aparece em Projetos
    await page.goto('./#/projetos');
    await expect(page.getByText(p.name)).toBeVisible();
  });
});
