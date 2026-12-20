/**
 * Imagens do usuário (fotos da galeria, logomarcas). Armazenadas como Blob no
 * IndexedDB, reduzidas a um tamanho seguro para a memória do celular e
 * decodificadas sob demanda.
 */
import { useSyncExternalStore } from 'react';
import { uid } from '../lib/id';
import { assetDb } from './db';

const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement | undefined>>();
/**
 * Imagens enviadas nesta sessão: nunca são apagadas pela limpeza automática
 * enquanto o app está aberto (uma foto escolhida em "Criar Story" ainda não
 * pertence a nenhum projeto). Se ficarem sem uso, saem na próxima abertura.
 */
const importedThisSession = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version++;
  listeners.forEach((l) => l());
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Imagem inválida'));
    };
    img.src = url;
  });
}

export function getLoadedImage(id: string | null | undefined): HTMLImageElement | undefined {
  return id ? images.get(id) : undefined;
}

export function loadImage(id: string): Promise<HTMLImageElement | undefined> {
  const hit = images.get(id);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(id);
  if (p) return p;
  const promise = (async () => {
    try {
      const blob = await assetDb.get(id);
      if (!blob) return undefined;
      const img = await blobToImage(blob);
      images.set(id, img);
      emit();
      return img;
    } catch (err) {
      console.warn('Falha ao carregar imagem', id, err);
      return undefined;
    } finally {
      pending.delete(id);
    }
  })();
  pending.set(id, promise);
  return promise;
}

export async function loadImages(ids: Array<string | null | undefined>) {
  await Promise.all(ids.filter((x): x is string => !!x).map((id) => loadImage(id)));
}

/** Hook: devolve a imagem decodificada (ou undefined enquanto carrega). */
export function useAssetImage(id: string | null | undefined): HTMLImageElement | undefined {
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
  );
  if (id && !images.has(id) && !pending.has(id)) void loadImage(id);
  return getLoadedImage(id);
}

export interface ImportedImage {
  id: string;
  width: number;
  height: number;
}

async function decodeFile(file: Blob): Promise<HTMLImageElement | ImageBitmap> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fallback abaixo */
    }
  }
  return blobToImage(file);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao processar imagem'))), type, quality),
  );
}

/**
 * Importa uma imagem da galeria: reduz para no máximo `maxSide` px (suficiente
 * para 1080 × 1920 com zoom) e preserva transparência de PNG/WebP (logomarcas).
 */
export async function importImageFile(file: File, maxSide = 2400): Promise<ImportedImage> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(file.name)) {
    throw new Error('Escolha um arquivo de imagem.');
  }
  const src = await decodeFile(file);
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h0 = 'naturalHeight' in src ? src.naturalHeight : src.height;
  if (!w0 || !h0) throw new Error('Não foi possível ler esta imagem.');
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  if ('close' in src) src.close();
  const keepAlpha = /png|webp|gif|svg/.test(file.type);
  const blob = await canvasToBlob(canvas, keepAlpha ? 'image/png' : 'image/jpeg', 0.92);
  canvas.width = 0;
  const id = uid('ast');
  importedThisSession.add(id);
  await assetDb.put(id, blob);
  const img = await blobToImage(blob);
  images.set(id, img);
  emit();
  return { id, width: w, height: h };
}

export async function deleteAsset(id: string) {
  const img = images.get(id);
  if (img?.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
  images.delete(id);
  await assetDb.remove(id);
}

/** Remove imagens que nenhum projeto, modelo ou identidade visual usa mais. */
export async function collectGarbage(inUse: Set<string>) {
  try {
    const all = await assetDb.keys();
    await Promise.all(all.filter((k) => !inUse.has(k) && !importedThisSession.has(k)).map((k) => deleteAsset(k)));
  } catch (err) {
    console.warn('Limpeza de imagens falhou', err);
  }
}

export async function assetToDataUrl(id: string): Promise<string | null> {
  const blob = await assetDb.get(id);
  if (!blob) return null;
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => resolve(null);
    r.readAsDataURL(blob);
  });
}

export async function dataUrlToAsset(id: string, dataUrl: string) {
  const res = await fetch(dataUrl);
  await assetDb.put(id, await res.blob());
}
