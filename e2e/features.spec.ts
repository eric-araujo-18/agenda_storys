import { expect, test } from '@playwright/test';
import { createStory, currentProject, readProjects } from './helpers';

test.describe('Facilidades', () => {
  test('horários livres em texto: editar, copiar e enviar no WhatsApp', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    // o WhatsApp é simulado: o teste não sai para a internet
    await context.route('https://wa.me/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>WhatsApp</p>' }));

    await page.goto('./#/');
    await page.getByRole('button', { name: 'Enviar horários livres por texto' }).click();
    const dialog = page.getByRole('dialog', { name: 'Horários em texto' });
    const box = dialog.getByRole('textbox', { name: 'Texto dos horários' });
    await expect(box).toHaveValue(/📅 Horários disponíveis · /);
    await expect(box).toHaveValue(/• .+, \d\d\/\d\d: \d\d:\d\d/);

    // dá para ajustar o texto antes de enviar (digitando letra por letra, sem perder o foco)
    await box.press('ControlOrMeta+End');
    await page.keyboard.type('\nTe espero!', { delay: 15 });
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(/Te espero!$/);

    await dialog.getByRole('button', { name: 'Copiar' }).click();
    await expect(page.getByText(/Texto copiado/)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/Te espero!$/);

    const opened = context.waitForEvent('page');
    await dialog.getByRole('button', { name: 'WhatsApp' }).click();
    const wa = await opened;
    expect(wa.url()).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(wa.url())).toContain('Te espero!');
    await wa.close();

    // na agenda, o mesmo envio vale para o período que está na tela
    await page.getByRole('button', { name: 'Fechar' }).click();
    await page.goto('./#/agenda');
    await page.getByRole('button', { name: 'Enviar em texto' }).click();
    await expect(page.getByRole('dialog', { name: 'Horários em texto' }).getByRole('textbox')).toHaveValue(/Horários disponíveis/);
  });

  test('repetir uma arte com novas datas (mesmo visual)', async ({ page }) => {
    await createStory(page, 'Clássico');
    const src = await currentProject(page);
    await page.goto('./#/projetos');
    await page.getByRole('button', { name: `Opções de ${src.name}` }).click();
    await page.getByRole('button', { name: /^Repetir com novas datas/ }).click();
    await page.waitForURL((u) => u.hash.startsWith('#/editor/') && !u.hash.endsWith(src.id));
    const copy = await currentProject(page);
    expect(copy.id).not.toBe(src.id);
    // a arte original ainda vale: a cópia é do período seguinte
    expect(copy.period.mode).toBe(src.period.mode);
    expect(copy.period.start > src.period.end).toBe(true);
    expect(copy.design.elements.map((e) => e.type)).toEqual(src.design.elements.map((e) => e.type));
    expect((await readProjects(page)).length).toBe(2);
  });

  test('configurações mostram a versão em uso e procuram atualização', async ({ page }) => {
    await page.goto('./#/configuracoes');
    await expect(page.getByText(/^Versão de \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/)).toBeVisible();
    // o app instalado (service worker) já está ativo: sem versão nova publicada, avisa isso
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.getByRole('button', { name: 'Procurar atualização' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Você já está com a versão mais nova.' })).toBeVisible();
  });
});
