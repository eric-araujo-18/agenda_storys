/**
 * Composição do fundo em resolução final (1080 × 1920). O mesmo bitmap é
 * usado na prévia (reduzido pelo navegador) e na exportação (1:1), o que
 * garante enquadramento, cores e filtros idênticos.
 */
import Konva from 'konva';
import { seededRandom } from '../../lib/id';
import { type Background, STORY_H, STORY_W } from '../types';
import { getPattern } from './patterns';

export type ImageSource = HTMLImageElement | HTMLCanvasElement | ImageBitmap;

function makeCanvas(w = STORY_W, h = STORY_H): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function sourceSize(src: ImageSource): { w: number; h: number } {
  if (src instanceof HTMLImageElement) return { w: src.naturalWidth, h: src.naturalHeight };
  return { w: src.width, h: src.height };
}

export function paintGradient(ctx: CanvasRenderingContext2D, colors: string[], angle: number, W = STORY_W, H = STORY_H) {
  const rad = ((angle - 90) * Math.PI) / 180;
  const len = Math.abs(W * Math.cos(rad)) / 2 + Math.abs(H * Math.sin(rad)) / 2;
  const g = ctx.createLinearGradient(
    W / 2 - Math.cos(rad) * len,
    H / 2 - Math.sin(rad) * len,
    W / 2 + Math.cos(rad) * len,
    H / 2 + Math.sin(rad) * len,
  );
  const list = colors.length ? colors : ['#ffffff'];
  list.forEach((c, i) => g.addColorStop(list.length === 1 ? 0 : i / (list.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Desenha a foto cobrindo a arte, com zoom e deslocamento (enquadramento). */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  src: ImageSource,
  fit: Background['fit'],
  W = STORY_W,
  H = STORY_H,
) {
  const { w, h } = sourceSize(src);
  if (!w || !h) return;
  const scale = Math.max(W / w, H / h) * Math.max(1, fit.zoom);
  const dw = w * scale;
  const dh = h * scale;
  const maxX = (dw - W) / 2;
  const maxY = (dh - H) / 2;
  const x = (W - dw) / 2 + maxX * Math.max(-1, Math.min(1, fit.offsetX));
  const y = (H - dh) / 2 + maxY * Math.max(-1, Math.min(1, fit.offsetY));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, x, y, dw, dh);
}

/** Brilho, contraste e saturação aplicados pixel a pixel (sem depender de ctx.filter). */
export function applyColorFilters(data: Uint8ClampedArray, f: Background['filters']) {
  const { brightness: b, contrast: c, saturation: s } = f;
  if (b === 1 && c === 1 && s === 1) return;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * b;
    let g = data[i + 1] * b;
    let bl = data[i + 2] * b;
    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    bl = (bl - 128) * c + 128;
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    data[i] = gray + (r - gray) * s;
    data[i + 1] = gray + (g - gray) * s;
    data[i + 2] = gray + (bl - gray) * s;
  }
}

function applyBlur(ctx: CanvasRenderingContext2D, radius: number, W: number, H: number) {
  if (radius <= 0) return;
  const img = ctx.getImageData(0, 0, W, H);
  const blur = Konva.Filters.Blur as unknown as (this: { blurRadius: () => number }, d: ImageData) => void;
  blur.call({ blurRadius: () => radius }, img);
  ctx.putImageData(img, 0, 0);
}

export interface BackgroundAssets {
  getImage: (assetId: string) => ImageSource | undefined;
}

/**
 * Gera o bitmap do fundo. `scale` permite gerar miniaturas mais leves
 * mantendo exatamente as mesmas proporções.
 */
/* Camada base (padrão/gradiente/foto) sem filtros — em cache separado para que
   ajustes de brilho, contraste etc. não precisem redesenhar o padrão. */
const baseCache = new Map<string, HTMLCanvasElement | null>();

function baseKey(bg: Background, scale: number): string {
  return JSON.stringify({
    k: bg.kind,
    g: bg.kind === 'gradient' ? bg.gradient : null,
    p: bg.kind === 'pattern' ? [bg.patternId, bg.palette, bg.seed] : null,
    i: bg.kind === 'image' ? [bg.imageAssetId, bg.fit] : null,
    s: scale,
  });
}

function renderBaseLayer(bg: Background, assets: BackgroundAssets, scale: number): HTMLCanvasElement | null {
  const W = Math.round(STORY_W * scale);
  const H = Math.round(STORY_H * scale);
  if (bg.kind === 'solid') return null;
  if (bg.kind === 'image' && !bg.imageAssetId) return null;
  const key = baseKey(bg, scale);
  if (baseCache.has(key)) return baseCache.get(key)!;
  const layer = makeCanvas(W, H);
  const lctx = layer.getContext('2d', { willReadFrequently: true })!;
  if (bg.kind === 'gradient') {
    paintGradient(lctx, bg.gradient.colors, bg.gradient.angle, W, H);
  } else if (bg.kind === 'pattern') {
    // Padrões são desenhados sempre em 1080 × 1920 e reduzidos, para manter a composição idêntica.
    if (scale === 1) {
      getPattern(bg.patternId).paint(lctx, W, H, bg.palette, seededRandom(bg.seed));
    } else {
      const full = makeCanvas();
      const fctx = full.getContext('2d', { willReadFrequently: true })!;
      getPattern(bg.patternId).paint(fctx, STORY_W, STORY_H, bg.palette, seededRandom(bg.seed));
      lctx.imageSmoothingQuality = 'high';
      lctx.drawImage(full, 0, 0, W, H);
      full.width = 0;
    }
  } else if (bg.kind === 'image' && bg.imageAssetId) {
    const src = assets.getImage(bg.imageAssetId);
    if (!src) return null; // ainda carregando: não guarda em cache
    drawCover(lctx, src, bg.fit, W, H);
  }
  baseCache.set(key, layer);
  while (baseCache.size > 3) {
    const oldest = baseCache.keys().next().value as string;
    const c = baseCache.get(oldest);
    baseCache.delete(oldest);
    if (c) c.width = 0;
  }
  return layer;
}

export function renderBackground(bg: Background, assets: BackgroundAssets, scale = 1): HTMLCanvasElement {
  const W = Math.round(STORY_W * scale);
  const H = Math.round(STORY_H * scale);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  ctx.fillStyle = bg.color;
  ctx.fillRect(0, 0, W, H);

  const base = renderBaseLayer(bg, assets, scale);
  const hasLayer = !!base;
  const layer = makeCanvas(W, H);
  const lctx = layer.getContext('2d', { willReadFrequently: true })!;
  if (base) lctx.drawImage(base, 0, 0);

  if (hasLayer) {
    const f = bg.filters;
    if (f.brightness !== 1 || f.contrast !== 1 || f.saturation !== 1) {
      const img = lctx.getImageData(0, 0, W, H);
      applyColorFilters(img.data, f);
      lctx.putImageData(img, 0, 0);
    }
    if (f.blur > 0) applyBlur(lctx, f.blur * scale, W, H);
    ctx.globalAlpha = Math.max(0, Math.min(1, bg.opacity));
    ctx.drawImage(layer, 0, 0);
    ctx.globalAlpha = 1;
  } else if (bg.filters.brightness !== 1 || bg.filters.contrast !== 1 || bg.filters.saturation !== 1) {
    const img = ctx.getImageData(0, 0, W, H);
    applyColorFilters(img.data, bg.filters);
    ctx.putImageData(img, 0, 0);
  }
  layer.width = 0;

  if (bg.overlay.opacity > 0) {
    ctx.globalAlpha = Math.max(0, Math.min(1, bg.overlay.opacity));
    ctx.fillStyle = bg.overlay.color;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  return canvas;
}

/* ------------------------------- cache ---------------------------------- */

/*
 * Fundos prontos, em dois caches: tamanho real (editor e exportação) e reduzido
 * (miniaturas). Assim, gerar várias miniaturas não expulsa o fundo do editor.
 * Um canvas expulso NUNCA é zerado: ele pode estar sendo desenhado pelo editor
 * ou por uma exportação em andamento; o coletor de lixo libera a memória.
 */
const fullCache = new Map<string, HTMLCanvasElement>();
const smallCache = new Map<string, HTMLCanvasElement>();
const cacheFor = (scale: number) => (scale >= 1 ? { map: fullCache, max: 3 } : { map: smallCache, max: 6 });

export function backgroundKey(bg: Background, scale = 1): string {
  const relevant = {
    k: bg.kind,
    c: bg.color,
    g: bg.kind === 'gradient' ? bg.gradient : null,
    p: bg.kind === 'pattern' ? [bg.patternId, bg.palette, bg.seed] : null,
    i: bg.kind === 'image' ? [bg.imageAssetId, bg.fit] : null,
    f: bg.filters,
    o: bg.opacity,
    ov: bg.overlay,
    s: scale,
  };
  return JSON.stringify(relevant);
}

export function getCachedBackground(bg: Background, scale = 1): HTMLCanvasElement | undefined {
  return cacheFor(scale).map.get(backgroundKey(bg, scale));
}

export function getBackground(bg: Background, assets: BackgroundAssets, scale = 1): HTMLCanvasElement {
  const key = backgroundKey(bg, scale);
  const { map: cache, max } = cacheFor(scale);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const canvas = renderBackground(bg, assets, scale);
  if (bg.kind === 'image' && bg.imageAssetId && !assets.getImage(bg.imageAssetId)) return canvas; // foto ainda carregando
  cache.set(key, canvas);
  while (cache.size > max) cache.delete(cache.keys().next().value as string);
  return canvas;
}

/** Luminância média de uma região do fundo (usada na verificação de contraste). */
export function sampleRegion(
  canvas: HTMLCanvasElement,
  rect: { x: number; y: number; width: number; height: number },
): { r: number; g: number; b: number } | null {
  const sx = canvas.width / STORY_W;
  const x = Math.max(0, Math.floor(rect.x * sx));
  const y = Math.max(0, Math.floor(rect.y * sx));
  const w = Math.min(canvas.width - x, Math.ceil(rect.width * sx));
  const h = Math.min(canvas.height - y, Math.ceil(rect.height * sx));
  if (w <= 0 || h <= 0) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const data = ctx.getImageData(x, y, w, h).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  const step = Math.max(1, Math.floor((w * h) / 4000)) * 4;
  for (let i = 0; i < data.length; i += step) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n++;
  }
  return n ? { r: r / n, g: g / n, b: b / n } : null;
}
