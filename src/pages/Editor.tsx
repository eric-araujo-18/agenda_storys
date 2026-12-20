import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Eye,
  Grid3x3,
  Hand,
  ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Maximize,
  Minus,
  Palette,
  PenLine,
  Plus,
  Redo2,
  ShieldCheck,
  Stamp,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useEditor, selectedElement, type ToolId } from '../editor/store';
import { EditorContext, type EditorContextValue, useEditorContext } from '../editor/context';
import { TextPanel, TokenButtons } from '../editor/panels/TextPanel';
import { ImagePanel, ShapePanel } from '../editor/panels/ElementPanels';
import { CalendarPanel } from '../editor/panels/CalendarPanel';
import { BackgroundPanel } from '../editor/panels/BackgroundPanel';
import { DatesPanel } from '../editor/panels/PeriodPanel';
import {
  BrandToolPanel,
  ChecksPanel,
  ImageToolPanel,
  LayersPanel,
  TemplateToolPanel,
  TextToolPanel,
  ViewPanel,
} from '../editor/panels/ToolPanels';
import { BACKGROUND_ID, EditStage } from '../engine/StoryStage';
import { buildStoryModel, textContextFor } from '../engine/model';
import { canvasMeasure, resetMeasureCache } from '../engine/measure';
import { ensureFonts } from '../engine/fonts';
import { createCalendar, elementLabel } from '../engine/factory';
import { type Issue, checkStory } from '../engine/checks';
import { layoutCalendar, type CalendarLayout } from '../engine/calendarLayout';
import { getCachedBackground } from '../engine/backgrounds/render';
import { canvasToBlob, exportStory, fontsUsed, renderStoryCanvas, renderThumbnail } from '../engine/export';
import type { Project, StoryElement } from '../engine/types';
import { useAgendaData } from '../store/agenda';
import { useBrand } from '../store/brand';
import { flushProjectWrites, useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { toast, useUi } from '../store/ui';
import { Sheet } from '../ui/Sheet';
import { useScrollEdges } from '../ui/HScroll';
import { Button, IconButton, Segmented, Slider, TwoLineLabel, cx } from '../ui/controls';

/* ------------------------------------------------------------------------ */

function useMediaQuery(q: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return match;
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setSize((s) => (Math.abs(s.width - r.width) < 1 && Math.abs(s.height - r.height) < 1 ? s : { width: Math.floor(r.width), height: Math.floor(r.height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* ------------------------------- página ---------------------------------- */

export default function EditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loaded = useProjects((s) => s.loaded);
  const stored = useProjects((s) => (id ? s.projects[id] : undefined));
  const currentId = useEditor((s) => s.project?.id);

  useEffect(() => {
    if (stored && currentId !== stored.id) {
      useEditor.getState().load(stored);
      useSettings.getState().set({ lastProjectId: stored.id });
    }
  }, [stored, currentId]);

  // Salvamento automático: grava logo após cada pausa nas alterações e ao sair/ocultar o app.
  useEffect(() => {
    let timer: number | undefined;
    const flush = () => {
      window.clearTimeout(timer);
      timer = undefined;
      const s = useEditor.getState();
      if (s.project && s.dirty) {
        void useProjects.getState().save(s.project);
        s.markSaved();
      }
    };
    const unsub = useEditor.subscribe((s, prev) => {
      if (s.project !== prev.project && s.dirty) {
        window.clearTimeout(timer);
        timer = window.setTimeout(flush, 450);
      }
    });
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsub();
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      useEditor.getState().reset();
    };
  }, []);

  if (loaded && !stored) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-bold">Projeto não encontrado</p>
        <p className="text-sm text-gray-600">Ele pode ter sido excluído.</p>
        <Button variant="primary" onClick={() => navigate('/projetos', { replace: true })}>
          Ver meus projetos
        </Button>
      </div>
    );
  }
  if (!stored || currentId !== stored.id) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }
  return <EditorScreen />;
}

/* -------------------------------- editor --------------------------------- */

function EditorScreen() {
  const project = useEditor((s) => s.project)!;
  const pageIndex = useEditor((s) => s.pageIndex);
  const agenda = useAgendaData();
  const brand = useBrand((s) => s.brand);
  const fontsVersion = useUi((s) => s.fontsVersion);
  const bumpFonts = useUi((s) => s.bumpFonts);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Fontes usadas no design: carrega antes de medir/desenhar.
  const design = project.design;
  useEffect(() => {
    let alive = true;
    ensureFonts(fontsUsed(design)).then((changed) => {
      if (alive && changed) {
        resetMeasureCache();
        bumpFonts();
      }
    });
    return () => {
      alive = false;
    };
  }, [design, bumpFonts]);

  const cal = project.design.elements.find((e) => e.type === 'calendar');
  const model = useMemo(
    () => buildStoryModel(project, agenda, canvasMeasure),
    // O modelo depende só destes campos; evita refazer o layout a cada arrasto de texto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.period, project.display, project.excludedDates, project.pagination, cal, agenda, fontsVersion],
  );
  const page = model.pages[Math.min(pageIndex, model.pages.length - 1)];
  const ctx = useMemo(() => textContextFor(project, page, brand), [project, page, brand]);
  const value = useMemo<EditorContextValue>(() => ({ project, model, page, ctx, brand, agenda }), [project, model, page, ctx, brand, agenda]);

  useEffect(() => {
    if (pageIndex > model.pages.length - 1) useEditor.getState().setPage(model.pages.length - 1);
  }, [pageIndex, model.pages.length]);

  const issues = useIssues(project, value, fontsVersion);
  useShortcuts(!previewOpen && !exportOpen);

  return (
    <EditorContext.Provider value={value}>
      <div className="fixed inset-0 flex flex-col bg-[#efebf7]">
        <TopBar onPreview={() => setPreviewOpen(true)} onExport={() => setExportOpen(true)} />
        <div className="flex min-h-0 flex-1">
          {desktop && <DesktopToolbar issues={issues} />}
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <CanvasArea onPreview={() => setPreviewOpen(true)} />
            {!desktop && <MobilePanel issues={issues} />}
          </div>
          {desktop && (
            <aside className="flex w-[380px] shrink-0 flex-col border-l border-black/5 bg-white xl:w-[420px]">
              <PanelHost issues={issues} desktop />
            </aside>
          )}
        </div>
      </div>
      <TextEditSheet />
      {previewOpen && <PreviewOverlay onClose={() => setPreviewOpen(false)} />}
      <ExportSheet open={exportOpen} onClose={() => setExportOpen(false)} issues={issues} />
    </EditorContext.Provider>
  );
}

/* ------------------------------ verificação ------------------------------ */

function useIssues(project: Project, value: EditorContextValue, fontsVersion: number): Issue[] {
  const [issues, setIssues] = useState<Issue[]>([]);
  const { model, page, brand } = value;
  useEffect(() => {
    // Espera o fundo ser desenhado (para medir contraste) e evita recalcular durante o arrasto.
    const t = window.setTimeout(() => {
      const layouts = new Map<string, CalendarLayout>();
      for (const el of project.design.elements) {
        if (el.type === 'calendar' && !el.hidden) layouts.set(el.id, layoutCalendar(page.days, el.style, el.width, el.height, canvasMeasure));
      }
      try {
        setIssues(checkStory({ project, model, page, brand, layouts, backgroundCanvas: getCachedBackground(project.design.background) }));
      } catch (err) {
        console.warn('Verificação falhou', err);
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [project, model, page, brand, fontsVersion]);
  return issues;
}

/* ------------------------------ atalhos ---------------------------------- */

function useShortcuts(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, [contenteditable="true"]') || t.closest('[role="dialog"]'))) return;
      const s = useEditor.getState();
      if (s.editingTextId) return;
      const mod = e.ctrlKey || e.metaKey;
      const el = selectedElement(s);
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
      } else if (mod && e.key.toLowerCase() === 'd' && el) {
        e.preventDefault();
        s.duplicateElement(el.id);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && el && !el.locked) {
        e.preventDefault();
        s.removeElement(el.id);
      } else if (e.key === 'Escape') {
        if (s.selectedId || s.tool) {
          s.select(null);
          s.setTool(null);
        }
      } else if (e.key === 'Enter' && el?.type === 'text' && !el.locked) {
        e.preventDefault();
        s.editText(el.id);
      } else if (el && !el.locked && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        s.updateElement(el.id, { x: el.x + dx, y: el.y + dy }, 'nudge');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/* ------------------------------- topo ------------------------------------ */

function TopBar({ onPreview, onExport }: { onPreview: () => void; onExport: () => void }) {
  const navigate = useNavigate();
  const name = useEditor((s) => s.project?.name ?? '');
  const dirty = useEditor((s) => s.dirty);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const { undo, redo, update } = useEditor.getState();
  return (
    <header className="pt-safe z-20 shrink-0 border-b border-black/5 bg-white">
      <div className="flex h-14 items-center gap-1 px-1.5 lg:px-3">
        <IconButton
          label="Voltar"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate('/projetos');
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <input
            aria-label="Nome do projeto"
            value={name}
            maxLength={60}
            onChange={(e) => update((p) => ({ ...p, name: e.target.value }), 'name')}
            onBlur={(e) => !e.target.value.trim() && update((p) => ({ ...p, name: 'Meu Story' }))}
            className="h-8 w-full truncate rounded-lg bg-transparent px-1.5 text-[15px] font-bold outline-none focus:bg-gray-50 focus:ring-2 focus:ring-brand-500"
          />
          <p className="-mt-0.5 truncate px-1.5 text-[11px] leading-tight text-gray-500" aria-live="polite">
            {dirty ? 'Salvando…' : 'Salvo'}
          </p>
        </div>
        <IconButton label="Desfazer" className="w-10" onClick={undo} disabled={!canUndo}>
          <Undo2 className="h-5 w-5" />
        </IconButton>
        <IconButton label="Refazer" className="w-10" onClick={redo} disabled={!canRedo}>
          <Redo2 className="h-5 w-5" />
        </IconButton>
        <div className="hidden sm:block">
          <Button variant="soft" size="sm" icon={<Eye className="h-4 w-4" />} onClick={onPreview}>
            Visualizar Story
          </Button>
        </div>
        <Button variant="primary" size="sm" className="ml-1" icon={<Download className="h-4 w-4" />} onClick={onExport}>
          Exportar
        </Button>
      </div>
    </header>
  );
}

/* ------------------------------- tela ------------------------------------ */

function CanvasArea({ onPreview }: { onPreview: () => void }) {
  const { project, model, page, ctx, brand } = useEditorContext();
  const [ref, size] = useElementSize<HTMLDivElement>();
  const fontsVersion = useUi((s) => s.fontsVersion);
  const settings = useSettings();
  const s = useEditor();
  const multi = model.pages.length > 1;
  const showSplit = project.pagination.mode === 'single' && !model.singleFits && model.suggestedPages > 1;
  // Tela baixa (celular com painel aberto): controles flutuantes mínimos para não cobrir a arte.
  const compact = size.height > 0 && size.height < 520;

  const onChange = useCallback((id: string, patch: Partial<StoryElement>) => useEditor.getState().updateElement(id, patch), []);
  const onSelect = useCallback((id: string | null) => {
    const st = useEditor.getState();
    if (id === null && st.tool) return st.setTool(null);
    st.select(id);
  }, []);
  const onRequestEdit = useCallback((id: string) => useEditor.getState().editText(id), []);
  const onViewChange = useCallback((zoom: number, pan: { x: number; y: number }) => useEditor.getState().setView(zoom, pan), []);
  const onDragStateChange = useCallback((dragging: boolean) => useEditor.getState().setDragging(dragging), []);

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={ref} className="absolute inset-0 touch-none select-none" data-testid="editor-canvas">
        {size.width > 0 && size.height > 0 && (
          <EditStage
            width={size.width}
            height={size.height}
            zoom={s.zoom}
            pan={s.pan}
            onViewChange={onViewChange}
            elements={project.design.elements}
            background={project.design.background}
            page={page}
            ctx={ctx}
            brand={brand}
            fontsVersion={fontsVersion}
            selectedId={s.selectedId}
            onSelect={onSelect}
            onRequestEdit={onRequestEdit}
            onChange={onChange}
            onDragStateChange={onDragStateChange}
            showSafeZones={settings.showSafeZones}
            showGrid={settings.showGrid}
            snap={settings.snap}
          />
        )}
      </div>

      {/* página atual (vários Stories) */}
      {multi && (
        <div className="absolute top-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/95 p-1 shadow ring-1 ring-black/5">
          <IconButton label="Story anterior" className="h-8 w-8" disabled={page.index === 0} onClick={() => s.setPage(page.index - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <span className="px-1 text-xs font-bold whitespace-nowrap">
            Story {page.index + 1} de {page.total}
          </span>
          <IconButton label="Próximo Story" className="h-8 w-8" disabled={page.index >= page.total - 1} onClick={() => s.setPage(page.index + 1)}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      )}
      {showSplit && (
        <div className="absolute inset-x-2 top-2 z-10 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-amber-50 p-2 pl-3 text-xs text-amber-950 shadow ring-1 ring-amber-200">
          <span className="flex-1">
            A agenda não cabe legível em um Story. Dividir em <b>{model.suggestedPages}</b>?
          </span>
          <Button
            size="sm"
            variant="primary"
            onClick={() => s.update((p) => ({ ...p, pagination: { ...p.pagination, mode: 'auto' } }))}
          >
            Dividir
          </Button>
        </div>
      )}

      {!multi && !showSplit && <FirstUseTip />}

      {/* zoom (no celular com painel aberto, use o gesto de pinça) */}
      {(!compact || s.zoom > 1) && (
      <div className="absolute right-2 bottom-2 z-10 flex items-center gap-0.5 rounded-full bg-white/95 p-1 shadow ring-1 ring-black/5">
        {!compact && (
          <>
            <IconButton label="Diminuir zoom" className="h-8 w-8" disabled={s.zoom <= 1} onClick={() => s.setView(Math.max(1, s.zoom / 1.25), s.zoom / 1.25 <= 1 ? { x: 0, y: 0 } : s.pan)}>
              <Minus className="h-4 w-4" />
            </IconButton>
            <button type="button" className="focus-ring h-8 min-w-11 rounded-full text-xs font-bold tabular-nums" onClick={() => s.setView(1, { x: 0, y: 0 })} aria-label="Ajustar à tela">
              {Math.round(s.zoom * 100)}%
            </button>
            <IconButton label="Aumentar zoom" className="h-8 w-8" disabled={s.zoom >= 6} onClick={() => s.setView(Math.min(6, s.zoom * 1.25), s.pan)}>
              <Plus className="h-4 w-4" />
            </IconButton>
          </>
        )}
        {s.zoom > 1 && (
          <IconButton label="Ajustar à tela" className="h-8 w-8" onClick={() => s.setView(1, { x: 0, y: 0 })}>
            <Maximize className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      )}

      {/* Visualizar (celular) */}
      <button
        type="button"
        onClick={onPreview}
        aria-label="Visualizar Story"
        className={cx(
          'focus-ring absolute bottom-2 left-2 z-10 flex items-center gap-1.5 rounded-full bg-ink text-xs font-bold tracking-wide text-white shadow-lg sm:hidden',
          compact ? 'h-10 w-10 justify-center' : 'h-10 px-4',
        )}
      >
        <Eye className="h-4 w-4" />
        {!compact && <span aria-hidden="true">VISUALIZAR STORY</span>}
      </button>
    </div>
  );
}

/* ------------------------------ ferramentas ------------------------------ */

interface ToolDef {
  id: ToolId | 'background' | 'calendar';
  label: string;
  icon: ReactNode;
}

const TOOLS: ToolDef[] = [
  { id: 'text', label: 'Texto', icon: <Type className="h-5 w-5" /> },
  { id: 'calendar', label: 'Agenda', icon: <CalendarDays className="h-5 w-5" /> },
  { id: 'period', label: 'Datas', icon: <CalendarRange className="h-5 w-5" /> },
  { id: 'background', label: 'Fundo', icon: <Palette className="h-5 w-5" /> },
  { id: 'image', label: 'Imagem', icon: <ImageIcon className="h-5 w-5" /> },
  { id: 'brand', label: 'Marca', icon: <Stamp className="h-5 w-5" /> },
  { id: 'template', label: 'Modelos', icon: <LayoutTemplate className="h-5 w-5" /> },
  { id: 'layers', label: 'Camadas', icon: <Layers className="h-5 w-5" /> },
  { id: 'checks', label: 'Verificar', icon: <ShieldCheck className="h-5 w-5" /> },
  { id: 'view', label: 'Guias', icon: <Grid3x3 className="h-5 w-5" /> },
];

const TOOL_TITLES: Record<ToolId, string> = {
  text: 'Adicionar texto',
  image: 'Imagens e formas',
  brand: 'Identidade visual',
  layers: 'Camadas',
  period: 'Período e datas',
  template: 'Modelos',
  checks: 'Verificação da arte',
  view: 'Guias e grade',
};

function activateTool(id: ToolDef['id']) {
  const s = useEditor.getState();
  if (id === 'background') return s.select(BACKGROUND_ID);
  if (id === 'calendar') {
    const cal = s.project?.design.elements.find((e) => e.type === 'calendar');
    if (cal) return s.select(cal.id);
    return s.addElement(createCalendar());
  }
  s.setTool(s.tool === id ? null : id);
}

function isToolActive(id: ToolDef['id'], tool: ToolId | null, selectedId: string | null, project: Project) {
  if (id === 'background') return selectedId === BACKGROUND_ID;
  if (id === 'calendar') return !!selectedId && project.design.elements.find((e) => e.id === selectedId)?.type === 'calendar';
  return tool === id;
}

function IssueBadge({ issues }: { issues: Issue[] }) {
  const n = issues.filter((i) => i.severity !== 'info').length;
  if (!n) return null;
  const error = issues.some((i) => i.severity === 'error');
  return (
    <span className={cx('absolute top-1 right-1.5 min-w-4 rounded-full px-1 text-[10px] leading-4 font-bold text-white', error ? 'bg-red-600' : 'bg-amber-500')}>
      {n}
    </span>
  );
}

function DesktopToolbar({ issues }: { issues: Issue[] }) {
  const tool = useEditor((s) => s.tool);
  const selectedId = useEditor((s) => s.selectedId);
  const project = useEditor((s) => s.project)!;
  return (
    <nav aria-label="Ferramentas" className="flex w-[84px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-black/5 bg-white p-1.5">
      {TOOLS.map((t) => {
        const active = isToolActive(t.id, tool, selectedId, project);
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => activateTool(t.id)}
            aria-pressed={active}
            className={cx(
              'focus-ring relative flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold',
              active ? 'bg-brand-100 text-brand-800' : 'text-gray-700 hover:bg-gray-50',
            )}
          >
            {t.icon}
            {t.label}
            {t.id === 'checks' && <IssueBadge issues={issues} />}
          </button>
        );
      })}
    </nav>
  );
}

function MobilePanel({ issues }: { issues: Issue[] }) {
  const tool = useEditor((s) => s.tool);
  const selectedId = useEditor((s) => s.selectedId);
  const project = useEditor((s) => s.project)!;
  const dragging = useEditor((s) => s.dragging);
  const collapsedNow = useEditor((s) => s.panelCollapsed);
  // Enquanto um elemento é arrastado o painel não abre, não fecha e não muda de tamanho:
  // a arte encolheria sob o dedo e o texto "pularia" de lugar.
  const frozen = useRef({ open: !!tool || !!selectedId, collapsed: collapsedNow });
  if (!dragging) frozen.current = { open: !!tool || !!selectedId, collapsed: collapsedNow };
  const { open, collapsed } = frozen.current;
  if (open && collapsed) return <CollapsedPanelBar />;
  if (open) {
    return (
      <div className="pb-safe z-10 flex h-[42dvh] max-h-[440px] min-h-[250px] shrink-0 flex-col rounded-t-3xl bg-white shadow-[0_-8px_30px_-12px_rgba(30,27,75,0.25)]">
        <PanelHost issues={issues} />
      </div>
    );
  }
  return <MobileToolStrip issues={issues} tool={tool} selectedId={selectedId} project={project} />;
}

/**
 * Painel recolhido: mesma altura da barra de ferramentas (a arte não muda de tamanho),
 * com as ações rápidas do elemento selecionado.
 */
function CollapsedPanelBar() {
  const selectedId = useEditor((s) => s.selectedId);
  const tool = useEditor((s) => s.tool);
  const el = useEditor((s) => s.project?.design.elements.find((e) => e.id === s.selectedId));
  const { setPanelCollapsed, select, setTool, duplicateElement, removeElement, editText } = useEditor.getState();
  const isBg = selectedId === BACKGROUND_ID;
  const title = el ? elementLabel(el) : isBg ? 'Fundo' : tool ? TOOL_TITLES[tool] : '';
  const editable = !!el && !el.locked;
  return (
    <div role="toolbar" aria-label={`Ações: ${title}`} className="pb-safe z-10 shrink-0 border-t border-black/5 bg-white">
      <div className="flex gap-1 px-2 py-2">
        <BarButton label="Opções" aria="Mostrar opções" icon={<ChevronUp className="h-5 w-5" />} onClick={() => setPanelCollapsed(false)} />
        {el?.type === 'text' && editable && (
          <BarButton label="Escrever" aria="Editar texto" icon={<PenLine className="h-5 w-5" />} onClick={() => editText(el.id)} />
        )}
        {editable && <BarButton label="Duplicar" icon={<Copy className="h-5 w-5" />} onClick={() => duplicateElement(el.id)} />}
        {editable && (
          <BarButton label="Excluir" icon={<Trash2 className="h-5 w-5" />} className="text-red-600" onClick={() => removeElement(el.id)} />
        )}
        <BarButton
          label="Concluído"
          aria="Fechar painel"
          icon={<Check className="h-5 w-5" />}
          className="bg-brand-50 text-brand-700"
          onClick={() => (el || isBg ? select(null) : setTool(null))}
        />
      </div>
    </div>
  );
}

function BarButton({ label, aria, icon, onClick, className }: { label: string; aria?: string; icon: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={aria}
      onClick={onClick}
      className={cx(
        'focus-ring flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold text-gray-700 active:bg-gray-100',
        className,
      )}
    >
      {icon}
      <span className="max-w-full truncate px-0.5">{label}</span>
    </button>
  );
}

function MobileToolStrip({ issues, tool, selectedId, project }: { issues: Issue[]; tool: ToolId | null; selectedId: string | null; project: Project }) {
  const strip = useScrollEdges<HTMLDivElement>();
  return (
    <nav aria-label="Ferramentas" className="pb-safe relative z-10 shrink-0 border-t border-black/5 bg-white">
      <div ref={strip.ref} onScroll={strip.update} className="scrollbar-none flex gap-1 overflow-x-auto px-2 py-2">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => activateTool(t.id)}
            aria-pressed={isToolActive(t.id, tool, selectedId, project)}
            className="focus-ring relative flex h-16 w-[68px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold text-gray-700 active:bg-gray-100"
          >
            {t.icon}
            {t.label}
            {t.id === 'checks' && <IssueBadge issues={issues} />}
          </button>
        ))}
      </div>
      {/* há mais ferramentas para os lados: esmaece a borda e oferece uma seta */}
      {!strip.atStart && <div aria-hidden className="pointer-events-none absolute top-0 bottom-0 left-0 w-6 bg-linear-to-r from-white" />}
      {!strip.atEnd && (
        <div aria-hidden className="pointer-events-none absolute top-2 right-0 flex h-16 w-10 items-center justify-end bg-linear-to-l from-white from-35% pr-1 text-gray-400">
          <ChevronRight className="h-5 w-5" />
        </div>
      )}
    </nav>
  );
}

/** Dica mostrada uma única vez, até a pessoa tocar em "Entendi" ou selecionar algo. */
function FirstUseTip() {
  const seen = useSettings((s) => s.seenTips.includes('editor'));
  const selectedId = useEditor((s) => s.selectedId);
  const tool = useEditor((s) => s.tool);
  const dismiss = useCallback(() => {
    const st = useSettings.getState();
    if (!st.seenTips.includes('editor')) st.set({ seenTips: [...st.seenTips, 'editor'] });
  }, []);
  useEffect(() => {
    if (!seen && (selectedId || tool)) dismiss();
  }, [seen, selectedId, tool, dismiss]);
  if (seen) return null;
  return (
    <div role="note" className="animate-pop pointer-events-none absolute inset-x-2 top-2 z-10 mx-auto flex max-w-sm items-start gap-2.5 rounded-2xl bg-ink/95 p-3 text-white shadow-lg">
      <Hand className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" />
      <p className="min-w-0 flex-1 text-[13px] leading-snug">
        <b>Arraste</b> para mover e <b>toque</b> para ver as opções e escrever. Use <b>dois dedos</b> para aproximar.
      </p>
      <button type="button" onClick={dismiss} className="focus-ring pointer-events-auto -my-1 h-9 shrink-0 rounded-xl bg-white/15 px-3 text-xs font-bold active:bg-white/25">
        Entendi
      </button>
    </div>
  );
}

/** Conteúdo do painel: propriedades do elemento selecionado ou da ferramenta ativa. */
function PanelHost({ issues, desktop }: { issues: Issue[]; desktop?: boolean }) {
  const tool = useEditor((s) => s.tool);
  const selectedId = useEditor((s) => s.selectedId);
  const project = useEditor((s) => s.project)!;
  const { select, setTool, duplicateElement, removeElement } = useEditor.getState();
  const el = selectedId ? project.design.elements.find((e) => e.id === selectedId) : undefined;
  const isBg = selectedId === BACKGROUND_ID;

  // Seleção de um elemento que deixou de existir (ex.: após trocar de modelo).
  useEffect(() => {
    if (selectedId && !isBg && !el) select(null);
  }, [selectedId, isBg, el, select]);

  let title = '';
  let body: ReactNode = null;
  if (el) {
    title = elementLabel(el);
    body =
      el.type === 'text' ? (
        <TextPanel el={el} />
      ) : el.type === 'image' ? (
        <ImagePanel el={el} />
      ) : el.type === 'shape' ? (
        <ShapePanel el={el} />
      ) : (
        <CalendarPanel el={el} />
      );
  } else if (isBg) {
    title = 'Fundo';
    body = <BackgroundPanel bg={project.design.background} />;
  } else if (tool) {
    title = TOOL_TITLES[tool];
    body =
      tool === 'text' ? (
        <TextToolPanel />
      ) : tool === 'image' ? (
        <ImageToolPanel />
      ) : tool === 'brand' ? (
        <BrandToolPanel />
      ) : tool === 'layers' ? (
        <LayersPanel />
      ) : tool === 'period' ? (
        <DatesPanel />
      ) : tool === 'template' ? (
        <TemplateToolPanel />
      ) : tool === 'checks' ? (
        <ChecksPanel issues={issues} />
      ) : (
        <ViewPanel />
      );
  }

  if (!body) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto p-5">
        <p className="text-sm font-bold">Clique em um elemento para editar</p>
        <p className="mt-1 text-sm text-gray-500">
          Arraste para mover, use as alças para redimensionar e girar. Clique duas vezes em um texto para escrever.
        </p>
        <div className="mt-5">
          <p className="mb-2 text-[13px] font-semibold text-gray-600">Verificação</p>
          <ChecksPanel issues={issues} />
        </div>
      </div>
    );
  }

  const close = () => (el || isBg ? select(null) : setTool(null));
  return (
    <>
      <div className="flex shrink-0 items-center gap-1 px-4 pt-2 pb-1">
        {!desktop && (
          <IconButton label="Recolher painel" className="-ml-2 h-9 w-9 text-gray-500" onClick={() => useEditor.getState().setPanelCollapsed(true)}>
            <ChevronDown className="h-5 w-5" />
          </IconButton>
        )}
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold">{title}</h2>
        {el && !el.locked && (
          <>
            <IconButton label="Duplicar" className="h-9 w-9" onClick={() => duplicateElement(el.id)}>
              <Copy className="h-4.5 w-4.5" />
            </IconButton>
            <IconButton label="Excluir" className="h-9 w-9 text-red-600" onClick={() => removeElement(el.id)}>
              <Trash2 className="h-4.5 w-4.5" />
            </IconButton>
          </>
        )}
        <Button size="sm" variant="soft" onClick={close} aria-label="Fechar painel">
          {desktop ? <X className="h-4 w-4" /> : 'Concluído'}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{body}</div>
    </>
  );
}

/* --------------------------- edição de texto ----------------------------- */

function TextEditSheet() {
  const editingId = useEditor((s) => s.editingTextId);
  const el = useEditor((s) => s.project?.design.elements.find((e) => e.id === s.editingTextId));
  const { updateElement, editText } = useEditor.getState();
  const ref = useRef<HTMLTextAreaElement>(null);
  const open = !!editingId && el?.type === 'text';

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const ta = ref.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open || el?.type !== 'text') return null;
  const insert = (token: string) => {
    const ta = ref.current;
    const start = ta?.selectionStart ?? el.text.length;
    const end = ta?.selectionEnd ?? el.text.length;
    const text = el.text.slice(0, start) + token + el.text.slice(end);
    updateElement(el.id, { text }, 'text');
    requestAnimationFrame(() => {
      ta?.focus();
      ta?.setSelectionRange(start + token.length, start + token.length);
    });
  };
  return (
    <Sheet
      open
      onClose={() => editText(null)}
      title="Editar texto"
      footer={
        <Button variant="primary" block onClick={() => editText(null)}>
          Concluído
        </Button>
      }
    >
      <textarea
        ref={ref}
        aria-label="Texto"
        value={el.text}
        rows={4}
        onChange={(e) => updateElement(el.id, { text: e.target.value }, 'text')}
        className="w-full resize-none rounded-2xl bg-gray-50 p-4 text-lg ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-500"
        style={{ fontFamily: `"${el.fontFamily}", sans-serif`, fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? 'italic' : 'normal' }}
      />
      <p className="mt-3 mb-1.5 text-xs font-semibold text-gray-500">Inserir dado automático</p>
      <TokenButtons onInsert={insert} />
      <p className="mt-2 text-xs text-gray-500">Campos como {'{periodo}'} e {'{instagram}'} são preenchidos com seus dados reais na arte.</p>
    </Sheet>
  );
}

/* ----------------------------- visualização ------------------------------ */

function PreviewOverlay({ onClose }: { onClose: () => void }) {
  const { project, model, agenda, brand } = useEditorContext();
  const total = model.pages.length;
  const [index, setIndex] = useState(() => Math.min(useEditor.getState().pageIndex, total - 1));
  const [urls, setUrls] = useState<Array<string | null>>(() => Array(total).fill(null));
  const [error, setError] = useState<string | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const created: string[] = [];
    (async () => {
      try {
        // Mesma função usada na exportação final: o que aparece aqui é exatamente o arquivo gerado.
        const order = [index, ...Array.from({ length: total }, (_, i) => i).filter((i) => i !== index)];
        for (const i of order) {
          const canvas = await renderStoryCanvas(project, agenda, brand, i, { scale: 1, model });
          const blob = await canvasToBlob(canvas, 'png');
          canvas.width = 0;
          if (!alive) return;
          const url = URL.createObjectURL(blob);
          created.push(url);
          setUrls((u) => u.map((v, k) => (k === i ? url : v)));
        }
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Falha ao gerar a visualização');
      }
    })();
    return () => {
      alive = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
    // Gera uma vez ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(total - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, total]);

  const url = urls[index];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visualização do Story"
      className="animate-fade fixed inset-0 z-[70] flex items-center justify-center bg-black"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const st = touch.current;
        touch.current = null;
        if (!st) return;
        const dx = e.changedTouches[0].clientX - st.x;
        const dy = e.changedTouches[0].clientY - st.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) setIndex((i) => Math.max(0, Math.min(total - 1, i + (dx < 0 ? 1 : -1))));
        else if (dy > 90) onClose();
      }}
    >
      {url ? (
        <img src={url} alt={`Story ${index + 1} de ${total}`} className="h-full max-h-dvh w-full object-contain" draggable={false} data-testid="preview-image" />
      ) : error ? (
        <p className="px-8 text-center text-white">{error}</p>
      ) : (
        <Loader2 className="h-9 w-9 animate-spin text-white/70" />
      )}
      {total > 1 && (
        <>
          <div className="pt-safe absolute inset-x-0 top-0 flex gap-1 px-3 pt-3">
            {urls.map((_, i) => (
              <span key={i} className={cx('h-1 flex-1 rounded-full', i === index ? 'bg-white' : 'bg-white/35')} />
            ))}
          </div>
          <button type="button" aria-label="Story anterior" disabled={index === 0} onClick={() => setIndex(index - 1)} className="absolute top-1/2 left-2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white disabled:opacity-20 sm:flex">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button type="button" aria-label="Próximo Story" disabled={index === total - 1} onClick={() => setIndex(index + 1)} className="absolute top-1/2 right-2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white disabled:opacity-20 sm:flex">
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Fechar visualização"
        onClick={onClose}
        className="absolute top-[max(env(safe-area-inset-top),16px)] right-3 mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-white/25 backdrop-blur"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

/* ------------------------------- exportação ------------------------------ */

function ExportSheet({ open, onClose, issues }: { open: boolean; onClose: () => void; issues: Issue[] }) {
  const navigate = useNavigate();
  const { project, model, agenda, brand } = useEditorContext();
  const { update, setTool } = useEditor.getState();
  const setExportResult = useUi((s) => s.setExportResult);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const settings = project.exportSettings;
  const problems = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const total = model.pages.length;

  const run = async () => {
    setBusy({ done: 0, total });
    try {
      const images = await exportStory(project, agenda, brand, settings.format, settings.quality, (done, t) => setBusy({ done, total: t }));
      const now = Date.now();
      const saved = { ...project, lastExportAt: now, updatedAt: now };
      update(() => saved);
      await useProjects.getState().save(saved);
      useEditor.getState().markSaved();
      await flushProjectWrites();
      renderThumbnail(saved, agenda, brand)
        .then((b) => useProjects.getState().setThumb(saved.id, b))
        .catch((err) => console.warn('Miniatura não gerada', err));
      setExportResult({ projectId: project.id, images });
      onClose();
      navigate(`/exportar/${project.id}`);
    } catch (err) {
      console.error(err);
      toast(err instanceof Error ? `Não foi possível gerar a imagem: ${err.message}` : 'Não foi possível gerar a imagem', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => !busy && onClose()}
      title="Gerar imagem"
      footer={
        <Button variant="primary" size="lg" block disabled={!!busy} onClick={run} icon={busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}>
          {busy ? `Gerando ${Math.min(busy.done + 1, busy.total)} de ${busy.total}…` : total > 1 ? `Gerar ${total} imagens` : 'Gerar imagem'}
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          {total > 1 ? `${total} Stories` : '1 Story'} em 1080 × 1920 px (formato do Instagram), idêntico à visualização.
        </p>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Formato</p>
          <Segmented
            ariaLabel="Formato do arquivo"
            value={settings.format}
            onChange={(format) => update((p) => ({ ...p, exportSettings: { ...p.exportSettings, format } }))}
            options={[
              { value: 'png', label: <TwoLineLabel title="PNG" sub="máxima qualidade" /> },
              { value: 'jpg', label: <TwoLineLabel title="JPG" sub="arquivo menor" /> },
            ]}
          />
        </div>
        {settings.format === 'jpg' && (
          <Slider
            label="Qualidade do JPG"
            min={80}
            max={100}
            value={Math.round(settings.quality * 100)}
            format={(v) => `${v}%`}
            onChange={(v) => update((p) => ({ ...p, exportSettings: { ...p.exportSettings, quality: v / 100 } }), 'quality')}
          />
        )}
        {(problems.length > 0 || warnings.length > 0) && (
          <div className={cx('rounded-2xl p-3 text-sm ring-1', problems.length ? 'bg-red-50 ring-red-200' : 'bg-amber-50 ring-amber-200')}>
            <p className="font-semibold">
              {problems.length ? `${problems.length} problema(s) na arte` : `${warnings.length} ponto(s) de atenção`}
            </p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {[...problems, ...warnings].slice(0, 4).map((i) => (
                <li key={i.id}>{i.title}</li>
              ))}
            </ul>
            <Button
              size="sm"
              className="mt-2"
              onClick={() => {
                onClose();
                setTool('checks');
              }}
            >
              Revisar antes
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
