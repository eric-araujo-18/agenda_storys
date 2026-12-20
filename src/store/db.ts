/**
 * Persistência local em IndexedDB (funciona offline e sobrevive ao fechamento
 * do aplicativo). Bancos separados para estado, projetos, imagens e miniaturas.
 */
import { createStore, del, entries, get, set, keys, clear, type UseStore } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

let stores: Record<'kv' | 'projects' | 'assets' | 'thumbs', UseStore> | null = null;

function getStores() {
  if (!stores) {
    stores = {
      kv: createStore('agenda-story-kv', 'kv'),
      projects: createStore('agenda-story-projects', 'projects'),
      assets: createStore('agenda-story-assets', 'assets'),
      thumbs: createStore('agenda-story-thumbs', 'thumbs'),
    };
  }
  return stores;
}

export const kvStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name, getStores().kv)) ?? null,
  setItem: async (name, value) => {
    await set(name, value, getStores().kv);
  },
  removeItem: async (name) => {
    await del(name, getStores().kv);
  },
};

export const projectDb = {
  all: <T>() => entries<string, T>(getStores().projects),
  put: <T>(id: string, value: T) => set(id, value, getStores().projects),
  remove: (id: string) => del(id, getStores().projects),
  clear: () => clear(getStores().projects),
};

export const assetDb = {
  get: (id: string) => get<Blob>(id, getStores().assets),
  put: (id: string, blob: Blob) => set(id, blob, getStores().assets),
  remove: (id: string) => del(id, getStores().assets),
  keys: () => keys<string>(getStores().assets),
  clear: () => clear(getStores().assets),
};

export const thumbDb = {
  get: (id: string) => get<Blob>(id, getStores().thumbs),
  put: (id: string, blob: Blob) => set(id, blob, getStores().thumbs),
  remove: (id: string) => del(id, getStores().thumbs),
  clear: () => clear(getStores().thumbs),
};

export async function clearKv() {
  await clear(getStores().kv);
}

/** Pede ao navegador para não apagar os dados em caso de pouco espaço. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* sem suporte */
  }
  return false;
}
