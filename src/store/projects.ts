/**
 * Projetos salvos. Cada projeto é gravado individualmente no IndexedDB a cada
 * alteração (salvamento automático), sem regravar os demais.
 */
import { create } from 'zustand';
import type { Project } from '../engine/types';
import { deepClone, uid } from '../lib/id';
import { projectDb, thumbDb } from './db';
import { migrateProject } from '../engine/migrate';

interface ProjectsStore {
  loaded: boolean;
  projects: Record<string, Project>;
  thumbs: Record<string, string>;
  load: () => Promise<void>;
  save: (p: Project) => Promise<void>;
  remove: (id: string) => Promise<void>;
  duplicate: (id: string) => Promise<Project | null>;
  rename: (id: string, name: string) => Promise<void>;
  setThumb: (id: string, blob: Blob) => Promise<void>;
  loadThumb: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

const writes = new Map<string, Promise<void>>();

/** Grava em sequência por projeto, garantindo que a última versão prevaleça. */
function queueWrite(p: Project): Promise<void> {
  const prev = writes.get(p.id) ?? Promise.resolve();
  const next = prev.then(() => projectDb.put(p.id, p)).catch((err) => console.error('Falha ao salvar projeto', err));
  writes.set(p.id, next);
  return next;
}

export async function flushProjectWrites() {
  await Promise.all(writes.values());
}

export const useProjects = create<ProjectsStore>()((set, get) => ({
  loaded: false,
  projects: {},
  thumbs: {},

  load: async () => {
    try {
      const all = await projectDb.all<Project>();
      const projects: Record<string, Project> = {};
      for (const [id, p] of all) {
        const m = migrateProject(p);
        if (m) projects[id] = m;
      }
      set({ projects, loaded: true });
    } catch (err) {
      console.error('Falha ao carregar projetos', err);
      set({ loaded: true });
    }
  },

  save: async (p) => {
    set({ projects: { ...get().projects, [p.id]: p } });
    await queueWrite(p);
  },

  remove: async (id) => {
    const projects = { ...get().projects };
    delete projects[id];
    const thumbs = { ...get().thumbs };
    if (thumbs[id]) URL.revokeObjectURL(thumbs[id]);
    delete thumbs[id];
    set({ projects, thumbs });
    await writes.get(id);
    await projectDb.remove(id);
    await thumbDb.remove(id);
  },

  duplicate: async (id) => {
    const src = get().projects[id];
    if (!src) return null;
    const now = Date.now();
    const copy: Project = { ...deepClone(src), id: uid('prj'), name: `${src.name} (cópia)`, createdAt: now, updatedAt: now };
    await get().save(copy);
    const blob = await thumbDb.get(id);
    if (blob) await get().setThumb(copy.id, blob);
    return copy;
  },

  rename: async (id, name) => {
    const p = get().projects[id];
    if (!p) return;
    await get().save({ ...p, name: name.trim() || p.name, updatedAt: Date.now() });
  },

  setThumb: async (id, blob) => {
    const thumbs = { ...get().thumbs };
    if (thumbs[id]) URL.revokeObjectURL(thumbs[id]);
    thumbs[id] = URL.createObjectURL(blob);
    set({ thumbs });
    await thumbDb.put(id, blob);
  },

  loadThumb: async (id) => {
    if (get().thumbs[id]) return;
    const blob = await thumbDb.get(id);
    if (blob && !get().thumbs[id]) set({ thumbs: { ...get().thumbs, [id]: URL.createObjectURL(blob) } });
  },

  clearAll: async () => {
    Object.values(get().thumbs).forEach((u) => URL.revokeObjectURL(u));
    set({ projects: {}, thumbs: {} });
    await projectDb.clear();
    await thumbDb.clear();
  },
}));

export function sortedProjects(projects: Record<string, Project>): Project[] {
  return Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt);
}
