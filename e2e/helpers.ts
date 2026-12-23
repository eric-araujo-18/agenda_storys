import { type Page, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

export interface StoredElement {
  id: string;
  type: 'text' | 'image' | 'shape' | 'calendar';
  role?: string;
  name?: string;
  text?: string;
  assetId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  fontSize?: number;
  fontFamily?: string;
  fill?: string;
  style?: { fontFamily: string; headerFontFamily: string; dayCard: { enabled: boolean } };
}

export interface StoredProject {
  id: string;
  name: string;
  period: { mode: string; start: string; end: string };
  display: { showDate: boolean; showYear: boolean; showPeriod: boolean };
  pagination: { mode: string; daysPerStory: number };
  design: { background: { kind: string; imageAssetId: string | null }; elements: StoredElement[] };
  lastExportAt?: number;
}

/** A imagem existe no banco de imagens do aplicativo (IndexedDB)? */
export async function assetExists(page: Page, id: string): Promise<boolean> {
  return page.evaluate(
    (key) =>
      new Promise<boolean>((resolve, reject) => {
        const req = indexedDB.open('agenda-story-assets');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('assets', 'readonly');
          const get = tx.objectStore('assets').get(key);
          get.onsuccess = () => resolve(get.result instanceof Blob);
          get.onerror = () => reject(get.error);
        };
      }),
    id,
  );
}

/** Lê os projetos salvos direto do IndexedDB (o que sobrevive a um recarregamento). */
export async function readProjects(page: Page): Promise<StoredProject[]> {
  return page.evaluate(
    () =>
      new Promise<StoredProject[]>((resolve, reject) => {
        const req = indexedDB.open('agenda-story-projects');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('projects')) return resolve([]);
          const all = db.transaction('projects').objectStore('projects').getAll();
          all.onsuccess = () => resolve(all.result as StoredProject[]);
          all.onerror = () => reject(all.error);
        };
      }),
  );
}

export async function currentProject(page: Page): Promise<StoredProject> {
  const id = decodeURIComponent(page.url().split('/editor/')[1] ?? page.url().split('/exportar/')[1] ?? '');
  const all = await readProjects(page);
  const p = all.find((x) => x.id === id);
  if (!p) throw new Error(`Projeto ${id} não encontrado no IndexedDB`);
  return p;
}

/** Espera o salvamento automático refletir uma condição. */
export async function waitSaved<T>(page: Page, pick: (p: StoredProject) => T, expected: (v: T) => boolean, message?: string) {
  await expect
    .poll(async () => {
      try {
        return expected(pick(await currentProject(page)));
      } catch {
        return false;
      }
    }, { message, timeout: 10_000 })
    .toBe(true);
}

export function isMobile(page: Page) {
  return (page.viewportSize()?.width ?? 1000) < 700;
}

/** Abre "Criar Story", escolhe o modelo pelo nome e entra no editor. */
export async function createStory(page: Page, templateName = 'Clássico', opts: { preset?: string } = {}) {
  await page.goto('./#/criar');
  if (opts.preset) await page.getByRole('button', { name: opts.preset, exact: true }).click();
  await page.getByRole('button', { name: 'Todos', exact: true }).click();
  await page.getByRole('button', { name: `Visualizar modelo ${templateName}`, exact: true }).click();
  await page.getByRole('button', { name: /^(Usar este modelo|Criar \d+ Stories)$/ }).click();
  await page.waitForURL(/#\/editor\//);
  await expect(page.getByTestId('editor-canvas').locator('canvas').first()).toBeVisible();
  // tempo para fontes e fundo serem desenhados
  await page.waitForTimeout(600);
}

/** Converte coordenadas da arte (1080 × 1920) para a tela, com zoom 100%. */
export async function storyToScreen(page: Page, x: number, y: number) {
  const box = await page.getByTestId('editor-canvas').boundingBox();
  if (!box) throw new Error('canvas não encontrado');
  const fit = Math.min((box.width - 24) / 1080, (box.height - 24) / 1920);
  return {
    x: box.x + (box.width - 1080 * fit) / 2 + x * fit,
    y: box.y + (box.height - 1920 * fit) / 2 + y * fit,
    fit,
  };
}

type Pt = { x: number; y: number };

/** Gesto real de toque (eventos touch do navegador) via protocolo do Chromium. */
export async function touchGesture(page: Page, paths: Pt[][], steps = 10) {
  const cdp = await page.context().newCDPSession(page);
  const at = (i: number) => paths.map((p, id) => ({ x: p[0].x + (p[1].x - p[0].x) * (i / steps), y: p[0].y + (p[1].y - p[0].y) * (i / steps), id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i) });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

export async function mouseDrag(page: Page, from: Pt, to: Pt, steps = 10) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  await page.mouse.up();
}

/**
 * Pressiona, arrasta até o destino e, com o dedo/botão ainda pressionado, executa `during`
 * (para medir a tela no meio do gesto). Depois solta.
 */
export async function dragAndCheck<T>(page: Page, from: Pt, to: Pt, during: () => Promise<T>, steps = 10): Promise<T> {
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  if (isMobile(page)) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...at(0), id: 0 }] });
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at(i), id: 0 }] });
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(200);
    const r = await during();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    return r;
  }
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(at(i).x, at(i).y);
  await page.waitForTimeout(200);
  const r = await during();
  await page.mouse.up();
  return r;
}

/** Toque (celular) ou clique (desktop) em um ponto da arte. */
export async function tapStory(page: Page, x: number, y: number) {
  const p = await storyToScreen(page, x, y);
  if (isMobile(page)) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(250);
}

/**
 * Campo do texto no painel: no PC é o próprio campo; no celular é um botão que
 * abre a edição no topo da tela (o teclado não cobre o campo).
 */
export function textField(page: Page) {
  return page.getByRole(isMobile(page) ? 'button' : 'textbox', { name: 'Conteúdo do texto' });
}

/**
 * Escreve o texto do elemento selecionado letra por letra, como uma pessoa digitando
 * (se o campo perdesse o foco no meio, o texto ficaria incompleto).
 */
export async function typeText(page: Page, text: string) {
  if (isMobile(page)) {
    await textField(page).click();
    const dialog = page.getByRole('dialog', { name: 'Editar texto' });
    const field = dialog.getByRole('textbox', { name: 'Texto' });
    await expect(field).toBeFocused();
    await field.press('ControlOrMeta+a');
    await page.keyboard.type(text, { delay: 15 });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(text);
    await dialog.getByRole('button', { name: 'Concluído' }).click();
    await expect(dialog).toBeHidden();
  } else {
    const field = textField(page);
    await field.click();
    await field.press('ControlOrMeta+a');
    await page.keyboard.type(text, { delay: 15 });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(text);
  }
}

/** Abre uma ferramenta do editor (barra inferior no celular, lateral no desktop). */
export async function openTool(page: Page, label: string) {
  const close = page.getByRole('button', { name: 'Fechar painel' });
  if (isMobile(page) && (await close.isVisible())) await close.click();
  await page.getByRole('navigation', { name: 'Ferramentas' }).getByRole('button', { name: label, exact: true }).click();
}

/** Dimensões de um PNG/JPEG a partir dos bytes. */
export function imageSize(buf: Buffer): { width: number; height: number; type: 'png' | 'jpg' } {
  if (buf.readUInt32BE(0) === 0x89504e47) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), type: 'png' };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xc3) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), type: 'jpg' };
      i += 2 + len;
    }
  }
  throw new Error('Formato de imagem desconhecido');
}
