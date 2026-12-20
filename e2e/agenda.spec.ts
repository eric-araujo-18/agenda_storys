import { expect, test } from '@playwright/test';
import { isMobile } from './helpers';

async function press(page: import('@playwright/test').Page, locator: import('@playwright/test').Locator) {
  if (isMobile(page)) await locator.tap();
  else await locator.click();
}

test.describe('Agenda', () => {
  test('domingo é configurável como qualquer outro dia', async ({ page }) => {
    await page.goto('./#/agenda/horarios');
    const sunday = page.locator('section[aria-label="Domingo"]');
    await sunday.getByRole('button', { expanded: false }).click();
    const toggle = sunday.getByRole('switch', { name: /Dia de atendimento \(domingo\)/ });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    // desliga e liga de novo com outro horário
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await sunday.getByLabel('Início do período 1').fill('09:00');
    await sunday.getByLabel('Fim do período 1').fill('15:00');
    await expect(sunday.getByText('6 horários gerados')).toBeVisible();

    // aparece na agenda com o novo horário
    await page.goto('./#/agenda');
    const card = page.locator('section[aria-label^="Domingo"]').first();
    await expect(card.locator('[data-time="09:00"]')).toBeVisible();
    await expect(card.locator('[data-time="14:00"]')).toBeVisible();
    await expect(card.locator('[data-time="08:00"]')).toHaveCount(0);

    // continua salvo após recarregar
    await page.reload();
    await expect(page.locator('section[aria-label^="Domingo"]').first().locator('[data-time="09:00"]')).toBeVisible();
  });

  test('toque marca livre ⇄ ocupado e desfazer funciona', async ({ page }) => {
    await page.goto('./#/agenda');
    const slot = page.locator('[data-time="10:00"]').first();
    await expect(slot).toHaveAttribute('data-status', 'available');
    await press(page, slot);
    await expect(slot).toHaveAttribute('data-status', 'busy');
    await press(page, slot);
    await expect(slot).toHaveAttribute('data-status', 'available');
    await press(page, slot);
    await expect(slot).toHaveAttribute('data-status', 'busy');
    await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
    await expect(slot).toHaveAttribute('data-status', 'available');
    await page.getByRole('button', { name: 'Refazer', exact: true }).click();
    await expect(slot).toHaveAttribute('data-status', 'busy');

    await page.reload();
    await expect(page.locator('[data-time="10:00"]').first()).toHaveAttribute('data-status', 'busy');
  });

  test('seleção múltipla e ações em lote', async ({ page }) => {
    await page.goto('./#/agenda');
    await page.getByRole('button', { name: 'Selecionar vários' }).click();
    const day = page.locator('section[aria-label*="/"]').first();
    const slots = day.locator('[data-status="available"]');
    const times = [];
    for (let i = 0; i < 3; i++) {
      const s = slots.nth(i);
      times.push(await s.getAttribute('data-time'));
    }
    for (const t of times) await press(page, day.locator(`[data-time="${t}"]`));
    for (const t of times) await expect(day.locator(`[data-time="${t}"]`)).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Ocupado', exact: true }).click();
    for (const t of times) await expect(day.locator(`[data-time="${t}"]`)).toHaveAttribute('data-status', 'busy');

    // libera o dia inteiro pelo menu do dia
    await page.getByRole('button', { name: 'Concluir' }).click();
    await day.getByRole('button', { name: /^Opções de/ }).click();
    await page.getByRole('button', { name: /Liberar o dia/ }).click();
    for (const t of times) await expect(day.locator(`[data-time="${t}"]`)).toHaveAttribute('data-status', 'available');
  });
});
