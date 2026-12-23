import { type Page, expect, test } from '@playwright/test';
import path from 'node:path';
import {
  FIXTURES,
  assetExists,
  createStory,
  currentProject,
  dragAndCheck,
  isMobile,
  mouseDrag,
  openTool,
  storyToScreen,
  tapStory,
  textField,
  touchGesture,
  typeText,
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
    await expect(textField(page)).toBeVisible();
    await typeText(page, 'AGENDA DE TESTE');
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

  test('mover texto: a tela de edição não abre e a arte não muda de tamanho durante o arrasto', async ({ page }) => {
    await createStory(page, 'Clássico');
    const title = (await currentProject(page)).design.elements.find((e) => e.role === 'title')!;
    const canvas = page.getByTestId('editor-canvas');
    const editSheet = page.getByRole('dialog', { name: 'Editar texto' });
    const height = async () => (await canvas.boundingBox())!.height;
    const titleAt = (pr: Awaited<ReturnType<typeof currentProject>>) => pr.design.elements.find((e) => e.id === title.id)!;

    // 1) arrasta o título (para cima, num espaço livre) sem selecioná-lo antes
    const h0 = await height();
    const mid = await dragAndCheck(
      page,
      await storyToScreen(page, title.x, title.y),
      await storyToScreen(page, title.x, title.y - 120),
      async () => ({ h: await height(), sheet: await editSheet.isVisible() }),
    );
    expect(mid.h, 'a arte não pode mudar de tamanho no meio do arrasto').toBe(h0);
    expect(mid.sheet).toBe(false);
    await waitSaved(page, titleAt, (e) => near(e.y, title.y - 120, 12), 'texto movido');
    await expect(editSheet).toBeHidden();
    if (isMobile(page)) {
      // ao soltar, as opções aparecem recolhidas: a arte continua do mesmo tamanho
      await expect(page.getByRole('button', { name: 'Mostrar opções' })).toBeVisible();
      expect(await height()).toBe(h0);
    }

    // 2) tocar de novo no texto selecionado mostra as opções, mas não abre a tela de edição
    await tapStory(page, title.x, title.y - 120);
    await expect(textField(page)).toBeVisible();
    await expect(editSheet).toBeHidden();

    // 3) com o painel aberto, arrastar não muda o tamanho da arte nem abre a edição
    const h1 = await height();
    const mid2 = await dragAndCheck(
      page,
      await storyToScreen(page, title.x, title.y - 120),
      await storyToScreen(page, title.x, title.y - 40),
      async () => ({ h: await height(), sheet: await editSheet.isVisible() }),
    );
    expect(mid2.h).toBe(h1);
    expect(mid2.sheet).toBe(false);
    await waitSaved(page, titleAt, (e) => near(e.y, title.y - 40, 12), 'texto movido de novo');
    await expect(editSheet).toBeHidden();
    await expect(textField(page)).toBeVisible();

    // 3b) no celular, arrastar pela ponta do texto move (as alças ficam fora do texto, não redimensiona)
    if (isMobile(page)) {
      const leftTip = title.x - title.width / 2 + 40;
      await dragAndCheck(
        page,
        await storyToScreen(page, leftTip, title.y - 40),
        await storyToScreen(page, leftTip, title.y - 100),
        async () => null,
      );
      await waitSaved(page, titleAt, (e) => near(e.y, title.y - 100, 12), 'arrastado pela ponta');
      const after = titleAt(await currentProject(page));
      expect(after.width, 'arrastar pela ponta não pode redimensionar').toBe(title.width);
      expect((after as { fontSize: number }).fontSize).toBe((title as { fontSize: number }).fontSize);
      await dragAndCheck(page, await storyToScreen(page, title.x, title.y - 100), await storyToScreen(page, title.x, title.y - 40), async () => null);
      await waitSaved(page, titleAt, (e) => near(e.y, title.y - 40, 12), 'volta para o lugar');
    }

    // 4) para escrever em tela cheia: dois toques (duplo clique no PC) no texto selecionado
    const c = await storyToScreen(page, title.x, title.y - 40);
    if (isMobile(page)) {
      await page.touchscreen.tap(c.x, c.y);
      await page.touchscreen.tap(c.x, c.y);
    } else {
      await page.mouse.dblclick(c.x, c.y);
    }
    await expect(editSheet).toBeVisible();
  });

  test('escrever texto: o campo não perde o foco a cada letra (o teclado do celular não fecha)', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Texto');
    await page.getByRole('button', { name: 'Adicionar texto' }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar texto' });
    const field = dialog.getByRole('textbox', { name: 'Texto' });
    await expect(field).toBeFocused();
    // o texto de exemplo vem selecionado: digitar já substitui
    await page.keyboard.type('Promoção de Natal', { delay: 15 });
    await expect(field).toHaveValue('Promoção de Natal');
    await expect(field).toBeFocused();
    // inserir um campo automático também não tira o foco do campo
    await dialog.getByRole('button', { name: '+ Instagram' }).click();
    await expect(field).toBeFocused();
    await page.keyboard.type('!', { delay: 15 });
    await expect(field).toHaveValue('Promoção de Natal{instagram}!');
    if (isMobile(page)) {
      // no celular a edição fica no topo da tela: o teclado ocupa a parte de baixo
      const box = (await dialog.boundingBox())!;
      expect(box.y).toBeLessThanOrEqual(1);
      expect(box.y + box.height).toBeLessThan(page.viewportSize()!.height * 0.5);
    }
    await dialog.getByRole('button', { name: 'Concluído' }).click();
    await expect(dialog).toBeHidden();
    const text = 'Promoção de Natal{instagram}!';
    await waitSaved(page, (p) => p.design.elements.some((e) => e.text === text), (ok) => ok, 'texto novo salvo');

    // o texto novo vai para um espaço livre, não para cima da agenda
    const pr = await currentProject(page);
    const added = pr.design.elements.find((e) => e.text === text)!;
    const cal = pr.design.elements.find((e) => e.type === 'calendar')!;
    expect(added.y < cal.y - cal.height / 2 || added.y > cal.y + cal.height / 2).toBe(true);

    // outra janela com campo de texto: renomear projeto
    await page.goto('./#/projetos');
    await page.getByRole('button', { name: /^Opções de/ }).first().click();
    await page.getByRole('button', { name: 'Renomear' }).click();
    const rename = page.getByRole('dialog', { name: 'Renomear projeto' });
    const name = rename.getByRole('textbox');
    await expect(name).toBeFocused();
    await name.press('ControlOrMeta+a');
    await page.keyboard.type('Agenda de Natal', { delay: 15 });
    await expect(name).toHaveValue('Agenda de Natal');
    // a tecla Enter (OK do teclado do celular) já salva
    await page.keyboard.press('Enter');
    await expect(rename).toBeHidden();
    await expect(page.getByText('Agenda de Natal').first()).toBeVisible();
  });

  test('painel recolhido deixa a arte grande e mantém as ações do elemento', async ({ page }) => {
    test.skip(!isMobile(page), 'painel recolhível só existe no celular');
    await createStory(page, 'Clássico');
    const title = (await currentProject(page)).design.elements.find((e) => e.role === 'title')!;
    const canvas = page.getByTestId('editor-canvas');
    await tapStory(page, title.x, title.y);
    await expect(textField(page)).toBeVisible();
    const small = (await canvas.boundingBox())!.height;

    await page.getByRole('button', { name: 'Recolher painel' }).click();
    await expect(page.getByRole('button', { name: 'Mostrar opções' })).toBeVisible();
    expect((await canvas.boundingBox())!.height).toBeGreaterThan(small + 150);

    // "Escrever" abre a edição em tela cheia
    await page.getByRole('button', { name: 'Editar texto' }).click();
    await expect(page.getByRole('dialog', { name: 'Editar texto' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Editar texto' }).getByRole('button', { name: 'Concluído' }).click();

    // "Opções" volta ao painel completo
    await page.getByRole('button', { name: 'Mostrar opções' }).click();
    await expect(textField(page)).toBeVisible();
  });

  test('fundo com foto da galeria e ajustes', async ({ page }) => {
    await createStory(page, 'Clássico');
    await openTool(page, 'Fundo');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Foto da galeria' }).click();
    await (await chooser).setFiles(path.join(FIXTURES, 'foto.jpg'));
    await waitSaved(page, (pr) => pr.design.background, (b) => b.kind === 'image' && !!b.imageAssetId, 'fundo com foto');
    // sobre a foto, o título escuro vira claro com sombra (e dá para desfazer)
    await expect(page.getByText('Cores ajustadas para ler bem sobre a foto')).toBeVisible();
    await waitSaved(
      page,
      (pr) => pr.design.elements.find((e) => e.role === 'title') as unknown as { fill: string; shadow: { enabled: boolean } },
      (t) => t.fill.toLowerCase() === '#ffffff' && t.shadow.enabled,
      'título legível sobre a foto',
    );
    await page.getByRole('tab', { name: 'Ajustes' }).click();
    await setRange(page, 'Desfoque', 6);
    await waitSaved(page, (pr) => (pr.design.background as unknown as { filters: { blur: number } }).filters.blur, (b) => b === 6, 'desfoque');
  });

  test('criar Story com foto de fundo própria (vale para qualquer modelo)', async ({ page }) => {
    await page.goto('./#/criar');
    await page.getByLabel('Escolher foto de fundo').first().setInputFiles(path.join(FIXTURES, 'foto.jpg'));
    await expect(page.getByRole('img', { name: 'Foto de fundo escolhida' }).first()).toBeVisible();
    // a limpeza automática de imagens (alguns segundos após abrir o app) não pode apagar a foto ainda não usada
    await page.waitForTimeout(4500);
    await page.getByRole('button', { name: 'Todos', exact: true }).click();
    await page.getByRole('button', { name: 'Visualizar modelo Clássico', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Clássico' });
    await expect(sheet.getByText('Sua foto está no fundo')).toBeVisible();
    // passar para o próximo modelo sem fechar a prévia
    await sheet.getByRole('button', { name: /^Próximo modelo/ }).click();
    await expect(page.getByRole('dialog', { name: 'Clássico' })).toHaveCount(0);
    await page.getByRole('button', { name: /^Modelo anterior: Clássico/ }).click();
    await page.getByRole('dialog', { name: 'Clássico' }).getByRole('button', { name: /^(Usar este modelo|Criar \d+ Stories)$/ }).click();
    await page.waitForURL(/#\/editor\//);
    const p = await currentProject(page);
    expect(p.design.background.kind).toBe('image');
    expect(p.design.background.imageAssetId).toBeTruthy();
    expect(await assetExists(page, p.design.background.imageAssetId!)).toBe(true);
    const cal = p.design.elements.find((e) => e.type === 'calendar')!;
    expect(cal.style?.dayCard.enabled).toBe(true);
    // o título escuro do modelo ficou claro para aparecer sobre a foto
    const title = p.design.elements.find((e) => e.role === 'title')!;
    expect(title.fill?.toLowerCase()).toBe('#ffffff');
  });

  test('fontes: cada opção mostra o nome na própria fonte (texto e agenda)', async ({ page }) => {
    await createStory(page, 'Clássico');
    const p = await currentProject(page);
    const title = p.design.elements.find((e) => e.role === 'title')!;
    const cal = p.design.elements.find((e) => e.type === 'calendar')!;

    await tapStory(page, title.x, title.y);
    await page.getByRole('tab', { name: 'Fonte' }).click();
    const playfair = page.getByRole('radio', { name: 'Playfair Display' });
    await expect(playfair).toBeVisible();
    expect(await playfair.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Playfair Display');
    await playfair.click();
    await expect(playfair).toHaveAttribute('aria-checked', 'true');
    await waitSaved(page, (pr) => pr.design.elements.find((e) => e.id === title.id)?.fontFamily, (f) => f === 'Playfair Display', 'fonte do título');

    // agenda: uma escolha muda dias e horários juntos
    await tapStory(page, cal.x, cal.y);
    await page.getByRole('tab', { name: 'Fonte' }).click();
    await expect(page.getByRole('switch', { name: 'Mesma fonte nos dias e nos horários' })).toBeChecked();
    await page.getByRole('radio', { name: 'Poppins' }).click();
    await waitSaved(
      page,
      (pr) => (pr.design.elements.find((e) => e.id === cal.id) as unknown as { style: { fontFamily: string; headerFontFamily: string } }).style,
      (st) => st.fontFamily === 'Poppins' && st.headerFontFamily === 'Poppins',
      'fonte da agenda',
    );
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
    await expect(page.getByText(/vazio, não aparece/).first()).toBeVisible();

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
