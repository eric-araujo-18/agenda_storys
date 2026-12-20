import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Design, DisplayOptions, ExportSettings } from '../engine/types';
import { kvStorage } from './db';

export interface UserTemplate {
  id: string;
  name: string;
  createdAt: number;
  design: Design;
  display: DisplayOptions;
}

interface SettingsStore {
  userName: string;
  onboarded: boolean;
  exportDefaults: ExportSettings;
  showSafeZones: boolean;
  showGrid: boolean;
  snap: boolean;
  favorites: string[];
  userTemplates: UserTemplate[];
  lastProjectId: string | null;
  /** O usuário já abriu a tela de horários (os horários iniciais são só exemplo). */
  scheduleReviewed: boolean;
  /** Cartão "Primeiros passos" do início foi dispensado. */
  setupDismissed: boolean;
  /** Dicas de uso já vistas (ex.: 'editor'). */
  seenTips: string[];
  set: (patch: Partial<Omit<SettingsStore, 'set' | 'toggleFavorite' | 'addTemplate' | 'removeTemplate'>>) => void;
  toggleFavorite: (templateId: string) => void;
  addTemplate: (t: UserTemplate) => void;
  removeTemplate: (id: string) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set, get) => ({
      userName: '',
      onboarded: false,
      exportDefaults: { format: 'png', quality: 0.95 },
      showSafeZones: true,
      showGrid: false,
      snap: true,
      favorites: [],
      userTemplates: [],
      lastProjectId: null,
      scheduleReviewed: false,
      setupDismissed: false,
      seenTips: [],
      set: (patch) => set(patch),
      toggleFavorite: (id) => {
        const favs = get().favorites;
        set({ favorites: favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id] });
      },
      addTemplate: (t) => set({ userTemplates: [t, ...get().userTemplates] }),
      removeTemplate: (id) =>
        set({
          userTemplates: get().userTemplates.filter((t) => t.id !== id),
          favorites: get().favorites.filter((f) => f !== id),
        }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: ({ set: _s, toggleFavorite: _t, addTemplate: _a, removeTemplate: _r, ...rest }) => rest,
    },
  ),
);
