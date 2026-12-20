/**
 * Estado do editor: cópia de trabalho do projeto com histórico (desfazer/
 * refazer). Alterações contínuas (arrastar um controle deslizante, digitar)
 * são agrupadas em um único passo do histórico.
 */
import { create } from 'zustand';
import type { Project, StoryElement } from '../engine/types';
import { deepClone, uid } from '../lib/id';
import { elementLabel } from '../engine/factory';
import { toast } from '../store/ui';

export type ToolId = 'text' | 'image' | 'brand' | 'layers' | 'period' | 'template' | 'checks' | 'view';

interface EditorStore {
  project: Project | null;
  past: Project[];
  future: Project[];
  coalesce: { key: string; at: number } | null;
  selectedId: string | null;
  tool: ToolId | null;
  tab: string | null;
  pageIndex: number;
  zoom: number;
  pan: { x: number; y: number };
  editingTextId: string | null;
  dirty: boolean;
  /** Um elemento está sendo arrastado: o layout da tela não muda até soltar. */
  dragging: boolean;
  /** Painel de opções recolhido (barra fina) para deixar a arte grande. */
  panelCollapsed: boolean;
  /** O arrasto começou com o painel fechado (ao soltar, o painel abre recolhido). */
  dragFromClosed: boolean;
  load: (p: Project) => void;
  reset: () => void;
  update: (fn: (p: Project) => Project, coalesceKey?: string) => void;
  updateElement: (id: string, patch: Partial<StoryElement>, coalesceKey?: string) => void;
  undo: () => void;
  redo: () => void;
  select: (id: string | null) => void;
  setTool: (tool: ToolId | null) => void;
  setTab: (tab: string | null) => void;
  setView: (zoom: number, pan: { x: number; y: number }) => void;
  setPage: (i: number) => void;
  setDragging: (dragging: boolean) => void;
  setPanelCollapsed: (collapsed: boolean) => void;
  editText: (id: string | null) => void;
  markSaved: () => void;
  addElement: (el: StoryElement, select?: boolean) => void;
  removeElement: (id: string) => void;
  duplicateElement: (id: string) => void;
  moveLayer: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void;
}

const LIMIT = 80;
const COALESCE_MS = 900;

export const useEditor = create<EditorStore>()((set, get) => ({
  project: null,
  past: [],
  future: [],
  coalesce: null,
  selectedId: null,
  tool: null,
  tab: null,
  pageIndex: 0,
  zoom: 1,
  pan: { x: 0, y: 0 },
  editingTextId: null,
  dirty: false,
  dragging: false,
  panelCollapsed: false,
  dragFromClosed: false,

  load: (p) =>
    set({
      project: p,
      past: [],
      future: [],
      coalesce: null,
      selectedId: null,
      tool: null,
      tab: null,
      pageIndex: 0,
      zoom: 1,
      pan: { x: 0, y: 0 },
      editingTextId: null,
      dirty: false,
      dragging: false,
      panelCollapsed: false,
      dragFromClosed: false,
    }),

  reset: () =>
    set({ project: null, past: [], future: [], selectedId: null, tool: null, editingTextId: null, dragging: false, panelCollapsed: false }),

  update: (fn, coalesceKey) => {
    const { project, past, coalesce } = get();
    if (!project) return;
    const next = fn(project);
    if (next === project) return;
    const now = Date.now();
    const merge = !!coalesceKey && coalesce?.key === coalesceKey && now - coalesce.at < COALESCE_MS;
    set({
      project: { ...next, updatedAt: now },
      past: merge ? past : [...past.slice(-LIMIT + 1), project],
      future: [],
      coalesce: coalesceKey ? { key: coalesceKey, at: now } : null,
      dirty: true,
    });
  },

  updateElement: (id, patch, coalesceKey) =>
    get().update(
      (p) => ({
        ...p,
        design: {
          ...p.design,
          elements: p.design.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as StoryElement) : e)),
        },
      }),
      coalesceKey ? `${id}:${coalesceKey}` : undefined,
    ),

  undo: () => {
    const { project, past, future } = get();
    const prev = past[past.length - 1];
    if (!project || !prev) return;
    const selectedId = get().selectedId;
    set({
      project: { ...prev, updatedAt: Date.now() },
      past: past.slice(0, -1),
      future: [project, ...future].slice(0, LIMIT),
      coalesce: null,
      dirty: true,
      selectedId: selectedId && prev.design.elements.some((e) => e.id === selectedId) ? selectedId : null,
    });
  },

  redo: () => {
    const { project, past, future } = get();
    const next = future[0];
    if (!project || !next) return;
    set({
      project: { ...next, updatedAt: Date.now() },
      past: [...past, project].slice(-LIMIT),
      future: future.slice(1),
      coalesce: null,
      dirty: true,
    });
  },

  select: (id) => {
    const s = get();
    if (id && id === s.selectedId) {
      // Tocar de novo no elemento selecionado só reabre as opções (se estavam recolhidas).
      if (s.panelCollapsed && !s.dragging) set({ panelCollapsed: false });
      return;
    }
    const wasClosed = !s.selectedId && !s.tool;
    set({
      selectedId: id,
      tab: null,
      tool: id ? null : s.tool,
      // painel que abre do zero (ou fecha) volta ao tamanho normal; trocar de elemento mantém a escolha
      ...(id === null || wasClosed ? { panelCollapsed: false } : {}),
    });
  },
  setTool: (tool) => set({ tool, selectedId: null, tab: null, panelCollapsed: false }),
  setDragging: (dragging) => {
    const s = get();
    if (dragging === s.dragging) return;
    if (dragging) set({ dragging: true, dragFromClosed: !s.selectedId && !s.tool });
    // Arrastou sem ter aberto as opções antes: quer posicionar, não editar. Abre só a barra recolhida.
    else set({ dragging: false, dragFromClosed: false, ...(s.dragFromClosed && s.selectedId ? { panelCollapsed: true } : {}) });
  },
  setPanelCollapsed: (panelCollapsed) => set({ panelCollapsed }),
  setTab: (tab) => set({ tab }),
  setView: (zoom, pan) => set({ zoom, pan }),
  setPage: (i) => set({ pageIndex: Math.max(0, i) }),
  editText: (id) => set({ editingTextId: id }),
  markSaved: () => set({ dirty: false }),

  addElement: (el, select = true) => {
    get().update((p) => ({ ...p, design: { ...p.design, elements: [...p.design.elements, el] } }));
    if (select) set({ selectedId: el.id, tool: null, tab: null });
  },

  removeElement: (id) => {
    const el = get().project?.design.elements.find((e) => e.id === id);
    if (!el) return;
    get().update((p) => ({ ...p, design: { ...p.design, elements: p.design.elements.filter((e) => e.id !== id) } }));
    if (get().selectedId === id) set({ selectedId: null });
    // Excluir é rápido de fazer por engano no celular: oferece desfazer na hora.
    const label = elementLabel(el);
    toast(`“${label.length > 22 ? `${label.slice(0, 21)}…` : label}” excluído`, 'info', {
      label: 'Desfazer',
      run: () => {
        const st = get();
        if (st.project?.design.elements.some((e) => e.id === id)) return;
        st.undo();
        if (get().project?.design.elements.some((e) => e.id === id)) set({ selectedId: id });
      },
    });
  },

  duplicateElement: (id) => {
    const p = get().project;
    const src = p?.design.elements.find((e) => e.id === id);
    if (!p || !src) return;
    const copy = { ...deepClone(src), id: uid(src.type.slice(0, 3)), x: src.x + 30, y: src.y + 30, locked: false } as StoryElement;
    const idx = p.design.elements.findIndex((e) => e.id === id);
    get().update((pp) => {
      const els = pp.design.elements.slice();
      els.splice(idx + 1, 0, copy);
      return { ...pp, design: { ...pp.design, elements: els } };
    });
    set({ selectedId: copy.id });
  },

  moveLayer: (id, dir) =>
    get().update((p) => {
      const els = p.design.elements.slice();
      const i = els.findIndex((e) => e.id === id);
      if (i < 0) return p;
      const [el] = els.splice(i, 1);
      const j = dir === 'up' ? Math.min(els.length, i + 1) : dir === 'down' ? Math.max(0, i - 1) : dir === 'top' ? els.length : 0;
      els.splice(j, 0, el);
      return { ...p, design: { ...p.design, elements: els } };
    }),
}));

export function selectedElement(s: { project: Project | null; selectedId: string | null }): StoryElement | undefined {
  return s.project?.design.elements.find((e) => e.id === s.selectedId);
}
