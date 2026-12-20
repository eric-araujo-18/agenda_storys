import { expect, test } from '@playwright/test';
import { isMobile } from './helpers';

test.describe('Aplicativo (PWA) e navegação', () => {
  test('manifesto, ícones e funcionamento sem internet', async ({ page, context, request }) => {
    const res = await request.get('./manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({ name: 'Agenda Story', display: 'standalone', lang: 'pt-BR' });
    const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? `:${i.purpose}` : ''}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512', '512x512:maskable']));
    for (const icon of manifest.icons) expect((await request.get(`./${icon.src}`)).ok()).toBe(true);

    await page.goto('./');
    await expect(page.getByRole('button', { name: /Criar novo Story/ })).toBeVisible();
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return !!reg.active;
    });
    expect(sw).toBe(true);

    // sem internet o app continua abrindo (arquivos em cache)
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('button', { name: /Criar novo Story/ })).toBeVisible();
    await page.goto('./#/agenda');
    await expect(page.locator('[data-time]').first()).toBeVisible();
    await context.setOffline(false);
  });

  test('navegação principal e layout por dispositivo', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(nav).toBeVisible();
    for (const [label, url] of [
      ['Agenda', /#\/agenda$/],
      ['Modelos', /#\/modelos$/],
      ['Projetos', /#\/projetos$/],
      ['Início', /#\/$/],
    ] as const) {
      await nav.getByRole('link', { name: label, exact: true }).click();
      await expect(page).toHaveURL(url);
    }
    if (isMobile(page)) {
      // celular: barra inferior com "Criar" em destaque
      const box = await nav.boundingBox();
      expect(box!.y).toBeGreaterThan((page.viewportSize()!.height * 2) / 3);
    } else {
      // computador: menu lateral
      const box = await nav.boundingBox();
      expect(box!.x).toBeLessThan(40);
      expect(box!.y).toBeLessThan(200);
      expect(box!.width).toBeLessThan(300);
    }
  });
});
