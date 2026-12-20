import { type Page, expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createStory, currentProject, imageSize, openTool } from './helpers';

/** Resumo dos pixels de uma <img> já carregada (para comparar duas imagens). */
async function pixelDigest(page: Page, selector: string) {
  return page.locator(selector).first().evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const buf = await crypto.subtle.digest('SHA-256', data);
    return {
      w: img.naturalWidth,
      h: img.naturalHeight,
      hash: Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(''),
    };
  });
}

async function exportCurrent(page: Page) {
  await page.getByRole('button', { name: 'Exportar' }).click();
  await page.getByRole('button', { name: /^Gerar/ }).click();
  await page.waitForURL(/#\/exportar\//);
  await expect(page.getByTestId('result-image').first()).toBeVisible();
}

test.describe('Visualização, exportação e compartilhamento', () => {
  test('visualização é idêntica ao arquivo exportado em 1080 × 1920 e o download funciona', async ({ page }) => {
    await createStory(page, 'Preto e dourado');

    await page.getByRole('button', { name: /Visualizar Story/i }).first().click();
    await expect(page.getByTestId('preview-image')).toBeVisible();
    const preview = await pixelDigest(page, '[data-testid=preview-image]');
    expect(preview).toMatchObject({ w: 1080, h: 1920 });
    await page.getByRole('button', { name: 'Fechar visualização' }).click();

    await exportCurrent(page);
    await expect(page.getByText('Seu Story está pronto!')).toBeVisible();
    const exported = await pixelDigest(page, '[data-testid=result-image]');
    expect(exported).toMatchObject({ w: 1080, h: 1920 });
    expect(exported.hash).toBe(preview.hash);

    // download PNG
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar imagem' }).click();
    const file = await (await dl).path();
    const png = imageSize(await readFile(file!));
    expect(png).toEqual({ width: 1080, height: 1920, type: 'png' });

    // troca para JPG e baixa de novo
    await page.getByRole('radio', { name: 'JPG' }).click();
    await expect(page.getByText(/1080 × 1920 px · JPG/)).toBeVisible();
    const dl2 = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar imagem' }).click();
    const download2 = await dl2;
    expect(download2.suggestedFilename()).toMatch(/\.jpg$/);
    expect(imageSize(await readFile((await download2.path())!))).toEqual({ width: 1080, height: 1920, type: 'jpg' });

    // a exportação fica registrada no projeto
    expect((await currentProject(page)).lastExportAt).toBeGreaterThan(0);

    // editar novamente / criar novo
    await page.getByRole('button', { name: 'Editar novamente' }).click();
    await expect(page).toHaveURL(/#\/editor\//);
  });

  test('compartilhar envia o arquivo de imagem real pelo compartilhamento nativo', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shared?: Array<{ name: string; type: string; size: number }> };
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: { files?: File[] }) => !!d.files?.length });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (d: { files: File[]; text?: string; url?: string }) => {
          w.__shared = d.files.map((f) => ({ name: f.name, type: f.type, size: f.size }));
        },
      });
    });
    await createStory(page, 'Clássico');
    await exportCurrent(page);
    await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
    const shared = await page.waitForFunction(() => (window as unknown as { __shared?: unknown }).__shared).then((h) => h.jsonValue());
    expect(shared).toHaveLength(1);
    expect((shared as Array<{ type: string; size: number; name: string }>)[0]).toMatchObject({ type: 'image/png' });
    expect((shared as Array<{ size: number }>)[0].size).toBeGreaterThan(10_000);
  });

  test('sem compartilhamento nativo: baixa a imagem e explica como postar', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    });
    await createStory(page, 'Clássico');
    await exportCurrent(page);
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
    expect((await dl).suggestedFilename()).toMatch(/\.png$/);
    await expect(page.getByRole('dialog', { name: 'Imagem baixada' })).toBeVisible();
    await expect(page.getByText('Para postar no Instagram:')).toBeVisible();
  });

  test('vários Stories: visualização, exportação de todos e ZIP', async ({ page }) => {
    await createStory(page, 'Clássico', { preset: 'Próxima semana' });
    await openTool(page, 'Datas');
    await page.getByRole('radio', { name: 'Dias por Story' }).click();
    await page.getByRole('slider', { name: 'Dias em cada Story' }).evaluate((el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '3');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByText('Story 1 de 3')).toBeVisible();
    await page.waitForTimeout(600);

    await exportCurrent(page);
    await expect(page.getByText('3 Stories prontos!')).toBeVisible();
    const sizes = await page.getByTestId('result-image').evaluateAll((imgs) =>
      Promise.all((imgs as HTMLImageElement[]).map(async (i) => (await i.decode(), [i.naturalWidth, i.naturalHeight]))),
    );
    expect(sizes).toEqual([
      [1080, 1920],
      [1080, 1920],
      [1080, 1920],
    ]);
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar todas (ZIP)' }).click();
    const zip = await dl;
    expect(zip.suggestedFilename()).toMatch(/\.zip$/);
    const bytes = await readFile((await zip.path())!);
    expect(bytes.readUInt32LE(0)).toBe(0x04034b50); // assinatura ZIP
  });
});
