/**
 * Geração da imagem final. Renderiza o Story fora da tela com o MESMO
 * componente usado na prévia (ExportStage) e produz PNG/JPG em 1080 × 1920.
 */
import type Konva from 'konva';
import { createRoot } from 'react-dom/client';
import type { AgendaData } from '../lib/schedule';
import type { Brand } from '../lib/brand';
import { formatDayMonth } from '../lib/dates';
import { getLoadedImage, loadImages } from '../store/assets';
import { getBackground } from './backgrounds/render';
import { ensureFonts, type FontRequest } from './fonts';
import { canvasMeasure, resetMeasureCache } from './measure';
import { type StoryModel, buildStoryModel, resolveAssetId, textContextFor } from './model';
import { EXPORT_STAGE_SCALE, ExportStage } from './StoryStage';
import { type Design, type Project, STORY_H, STORY_W } from './types';

export function fontsUsed(design: Design): FontRequest[] {
  const out: FontRequest[] = [];
  for (const el of design.elements) {
    if (el.type === 'text') out.push({ family: el.fontFamily, bold: el.bold, italic: el.italic });
    if (el.type === 'calendar') {
      out.push({ family: el.style.fontFamily, bold: true, italic: false });
      out.push({ family: el.style.fontFamily, bold: false, italic: false });
      out.push({ family: el.style.headerFontFamily, bold: true, italic: false });
    }
  }
  return out;
}

export function assetsUsed(design: Design, brand: Brand): string[] {
  const ids: string[] = [];
  if (design.background.kind === 'image' && design.background.imageAssetId) ids.push(design.background.imageAssetId);
  for (const el of design.elements) {
    if (el.type === 'image') {
      const id = resolveAssetId(el.assetId, brand);
      if (id) ids.push(id);
    }
  }
  return ids;
}

/** Garante fontes e imagens prontas antes de compor. */
export async function prepareResources(design: Design, brand: Brand) {
  const changed = await ensureFonts(fontsUsed(design));
  if (changed) resetMeasureCache();
  await loadImages(assetsUsed(design, brand));
}

let queue: Promise<unknown> = Promise.resolve();

/** Serializa renderizações (memória limitada em celulares). */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

export interface RenderOptions {
  /** 1 = 1080 × 1920. Miniaturas usam valores menores. */
  scale?: number;
  model?: StoryModel;
  /** Cancela o trabalho se ele ainda estiver na fila (ex.: miniatura que saiu da tela). */
  signal?: AbortSignal;
}

/** Renderiza uma página do Story em um canvas. */
export function renderStoryCanvas(
  project: Project,
  agenda: AgendaData,
  brand: Brand,
  pageIndex: number,
  opts: RenderOptions = {},
): Promise<HTMLCanvasElement> {
  return enqueue(async () => {
    if (opts.signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const scale = opts.scale ?? 1;
    await prepareResources(project.design, brand);
    const model = opts.model ?? buildStoryModel(project, agenda, canvasMeasure);
    const page = model.pages[Math.min(pageIndex, model.pages.length - 1)];
    const bgScale = scale >= 0.75 ? 1 : 0.5;
    const backgroundCanvas = getBackground(project.design.background, { getImage: getLoadedImage }, bgScale);

    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:200px;height:300px;overflow:hidden;pointer-events:none;';
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      const stage = await new Promise<Konva.Stage>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('Tempo esgotado ao gerar a imagem.')), 15000);
        root.render(
          <ExportStage
            elements={project.design.elements}
            background={project.design.background}
            backgroundCanvas={backgroundCanvas}
            page={page}
            ctx={textContextFor(project, page, brand)}
            brand={brand}
            fontsVersion={0}
            onReady={(s) => {
              window.clearTimeout(timer);
              resolve(s);
            }}
          />,
        );
      });
      const canvas = stage.toCanvas({ pixelRatio: scale / EXPORT_STAGE_SCALE });
      return canvas;
    } finally {
      root.unmount();
      host.remove();
    }
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, format: 'png' | 'jpg', quality = 0.95): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (format === 'jpg') {
      // JPG não tem transparência: garante fundo opaco.
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Não foi possível gerar a imagem.'))),
      format === 'png' ? 'image/png' : 'image/jpeg',
      quality,
    );
  });
}

export interface ExportedImage {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  pageIndex: number;
}

function slug(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'story'
  );
}

export function fileNameFor(project: Project, pageIndex: number, total: number, format: 'png' | 'jpg') {
  const range = `${formatDayMonth(project.period.start).replace('/', '-')}_a_${formatDayMonth(project.period.end).replace('/', '-')}`;
  const part = total > 1 ? `-${pageIndex + 1}de${total}` : '';
  return `agenda-story-${slug(project.name)}-${range}${part}.${format}`;
}

/** Exporta todas as páginas (ou as indicadas) em 1080 × 1920. */
export async function exportStory(
  project: Project,
  agenda: AgendaData,
  brand: Brand,
  format: 'png' | 'jpg',
  quality: number,
  onProgress?: (done: number, total: number) => void,
): Promise<ExportedImage[]> {
  await prepareResources(project.design, brand);
  const model = buildStoryModel(project, agenda, canvasMeasure);
  const total = model.pages.length;
  const out: ExportedImage[] = [];
  for (let i = 0; i < total; i++) {
    onProgress?.(i, total);
    const canvas = await renderStoryCanvas(project, agenda, brand, i, { scale: 1, model });
    if (canvas.width !== STORY_W || canvas.height !== STORY_H) {
      throw new Error(`Dimensão inesperada: ${canvas.width} × ${canvas.height}`);
    }
    const blob = await canvasToBlob(canvas, format, quality);
    canvas.width = 0;
    out.push({
      blob,
      url: URL.createObjectURL(blob),
      fileName: fileNameFor(project, i, total, format),
      width: STORY_W,
      height: STORY_H,
      pageIndex: i,
    });
  }
  onProgress?.(total, total);
  return out;
}

/** Miniatura JPG leve (270 × 480) para listas de projetos e modelos. */
export async function renderThumbnail(
  project: Project,
  agenda: AgendaData,
  brand: Brand,
  pageIndex = 0,
  scale = 0.25,
  signal?: AbortSignal,
): Promise<Blob> {
  const canvas = await renderStoryCanvas(project, agenda, brand, pageIndex, { scale, signal });
  const blob = await canvasToBlob(canvas, 'jpg', 0.82);
  canvas.width = 0;
  return blob;
}

/* ------------------------- download e compartilhamento ------------------- */

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function buildZip(images: ExportedImage[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const img of images) zip.file(img.fileName, img.blob);
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export function canShareFiles(files: File[]): boolean {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files });
  } catch {
    return false;
  }
}

export function toFiles(images: ExportedImage[]): File[] {
  return images.map((i) => new File([i.blob], i.fileName, { type: i.blob.type }));
}

export type ShareResult = 'shared' | 'cancelled' | 'unsupported' | 'error';

/** Envia a imagem real (arquivo) pelo compartilhamento nativo do aparelho. */
export async function shareImages(images: ExportedImage[]): Promise<ShareResult> {
  const files = toFiles(images);
  if (!canShareFiles(files)) return 'unsupported';
  try {
    // Somente os arquivos: Instagram e WhatsApp recebem a imagem real (sem texto/link extra).
    await navigator.share({ files });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    console.warn('Compartilhamento falhou', err);
    return 'error';
  }
}
