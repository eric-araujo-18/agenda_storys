import { create } from 'zustand';
import type { DateKey } from '../lib/dates';
import { todayKey } from '../lib/dates';
import { uid } from '../lib/id';
import type { ExportedImage } from '../engine/export';

export interface Toast {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
  action?: { label: string; run: () => void };
}

export type AgendaView = 'day' | 'week' | 'month' | 'range';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface UiStore {
  toasts: Toast[];
  fontsVersion: number;
  online: boolean;
  installEvent: BeforeInstallPromptEvent | null;
  agendaView: AgendaView;
  agendaDate: DateKey;
  agendaRange: { start: DateKey; end: DateKey };
  /** Última exportação (mantida em memória para a tela de resultado). */
  exportResult: { projectId: string; images: ExportedImage[] } | null;
  toast: (message: string, tone?: Toast['tone'], action?: Toast['action']) => void;
  dismiss: (id: string) => void;
  bumpFonts: () => void;
  set: (patch: Partial<Pick<UiStore, 'online' | 'installEvent' | 'agendaView' | 'agendaDate' | 'agendaRange'>>) => void;
  setExportResult: (r: UiStore['exportResult']) => void;
}

export const useUi = create<UiStore>()((set, get) => ({
  toasts: [],
  fontsVersion: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  installEvent: null,
  agendaView: 'week',
  agendaDate: todayKey(),
  agendaRange: { start: todayKey(), end: todayKey() },
  exportResult: null,
  toast: (message, tone = 'info', action) => {
    const id = uid('t');
    set({ toasts: [...get().toasts.slice(-2), { id, message, tone, action }] });
    window.setTimeout(() => get().dismiss(id), action ? 6000 : 3200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  bumpFonts: () => set({ fontsVersion: get().fontsVersion + 1 }),
  set: (patch) => set(patch),
  setExportResult: (r) => {
    const prev = get().exportResult;
    if (prev && prev !== r) prev.images.forEach((i) => URL.revokeObjectURL(i.url));
    set({ exportResult: r });
  },
}));

export const toast = (message: string, tone?: Toast['tone'], action?: Toast['action']) =>
  useUi.getState().toast(message, tone, action);

export type { BeforeInstallPromptEvent };
