/**
 * Palco de composição do Story. O MESMO componente desenha a prévia no editor
 * (mode="edit", com seleção, gestos e guias) e a imagem final
 * (mode="export", sem nenhum elemento de interface). Isso garante que a
 * prévia seja fiel à imagem exportada.
 */
import Konva from 'konva';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Brand } from '../lib/brand';
import { useAssetImage, getLoadedImage } from '../store/assets';
import { backgroundKey, getBackground, getCachedBackground } from './backgrounds/render';
import { type CalendarLayout, type Prim, layoutCalendar } from './calendarLayout';
import { cssFamily, effectiveBold, konvaFontStyle } from './fonts';
import { canvasMeasure, measureTextElement } from './measure';
import { type PageModel, type TextContext, renderedText, resolveAssetId } from './model';
import {
  type Background,
  type CalendarElement,
  type ImageElement,
  type ShapeElement,
  type StoryElement,
  type TextElement,
  SAFE_BOTTOM,
  SAFE_SIDE,
  SAFE_TOP,
  STORY_H,
  STORY_W,
} from './types';

Konva.hitOnDragEnabled = true;

export const BACKGROUND_ID = '__background__';
/** Escala interna do palco de exportação (o canvas visível fica pequeno; toCanvas gera 1080 × 1920). */
export const EXPORT_STAGE_SCALE = 0.125;

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

/* ------------------------------ primitivas ------------------------------- */

const PrimNodes = memo(function PrimNodes({ prims }: { prims: Prim[] }) {
  return (
    <>
      {prims.map((p, i) => {
        switch (p.kind) {
          case 'rect':
            return (
              <Rect
                key={i}
                x={p.x}
                y={p.y}
                width={p.w}
                height={p.h}
                fill={p.fill}
                cornerRadius={p.radius}
                stroke={p.stroke}
                strokeWidth={p.strokeWidth ?? 0}
                listening={false}
                perfectDrawEnabled={false}
              />
            );
          case 'text':
            return (
              <Text
                key={i}
                x={p.x}
                y={p.y}
                width={p.w}
                text={p.text}
                fontSize={p.size}
                fontFamily={cssFamily(p.family)}
                fontStyle={effectiveBold(p.family, p.bold) ? 'bold' : 'normal'}
                fill={p.fill}
                align={p.align}
                lineHeight={1}
                wrap="none"
                listening={false}
                perfectDrawEnabled={false}
              />
            );
          case 'circle':
            return <Circle key={i} x={p.x} y={p.y} radius={p.r} fill={p.fill} listening={false} perfectDrawEnabled={false} />;
          case 'line':
            return <Line key={i} points={p.points} stroke={p.stroke} strokeWidth={p.width} lineCap="round" listening={false} />;
          default:
            return null;
        }
      })}
    </>
  );
});

/* ------------------------------ elementos -------------------------------- */

export interface NodeHandlers {
  onSelect: (id: string, e: KonvaEventObject<Event>) => void;
  onDblTap: (id: string) => void;
  onDragStart: (e: KonvaEventObject<DragEvent>) => void;
  onDragMove: (e: KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>) => void;
  onTransformStart: (e: KonvaEventObject<Event>) => void;
  onTransform: (e: KonvaEventObject<Event>) => void;
  onTransformEnd: (e: KonvaEventObject<Event>) => void;
}

interface CommonProps {
  interactive: boolean;
  handlers?: NodeHandlers;
}

function groupProps(el: StoryElement, w: number, h: number, { interactive, handlers }: CommonProps) {
  const base = {
    id: el.id,
    name: 'element',
    x: el.x,
    y: el.y,
    rotation: el.rotation,
    opacity: el.opacity,
    offsetX: w / 2,
    offsetY: h / 2,
    listening: interactive,
  };
  if (!interactive || !handlers) return base;
  return {
    ...base,
    draggable: !el.locked,
    onClick: (e: KonvaEventObject<Event>) => handlers.onSelect(el.id, e),
    onTap: (e: KonvaEventObject<Event>) => handlers.onSelect(el.id, e),
    onDblClick: () => handlers.onDblTap(el.id),
    onDblTap: () => handlers.onDblTap(el.id),
    onDragStart: handlers.onDragStart,
    onDragMove: handlers.onDragMove,
    onDragEnd: handlers.onDragEnd,
    onTransformStart: handlers.onTransformStart,
    onTransform: handlers.onTransform,
    onTransformEnd: handlers.onTransformEnd,
  };
}

function TextNode({ el, ctx, ...common }: { el: TextElement; ctx: TextContext } & CommonProps) {
  const text = renderedText(el, ctx);
  if (text === null) return null;
  const m = measureTextElement(el, text);
  const pad = el.background.enabled ? el.background.padding : 0;
  const k = m.fontSize / el.fontSize;
  return (
    <Group {...groupProps(el, el.width, m.height, common)}>
      {el.background.enabled && (
        <Rect
          name="text-bg"
          x={-pad}
          y={-pad}
          width={el.width + pad * 2}
          height={m.height + pad * 2}
          fill={el.background.color}
          opacity={el.background.opacity}
          cornerRadius={el.background.radius}
        />
      )}
      <Text
        name="text-body"
        text={text}
        width={el.width}
        fontSize={m.fontSize}
        fontFamily={cssFamily(el.fontFamily)}
        fontStyle={konvaFontStyle(el.fontFamily, el.bold, el.italic)}
        letterSpacing={el.letterSpacing * k}
        lineHeight={el.lineHeight}
        align={el.align}
        wrap="word"
        fill={el.fill}
        stroke={el.stroke.enabled ? el.stroke.color : undefined}
        strokeWidth={el.stroke.enabled ? el.stroke.width * k : 0}
        fillAfterStrokeEnabled
        shadowEnabled={el.shadow.enabled}
        shadowColor={el.shadow.color}
        shadowBlur={el.shadow.blur * k}
        shadowOffsetX={el.shadow.offsetX * k}
        shadowOffsetY={el.shadow.offsetY * k}
        shadowOpacity={el.shadow.opacity}
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

export function containRect(imgW: number, imgH: number, w: number, h: number) {
  if (!imgW || !imgH) return { x: 0, y: 0, w, h };
  const a = imgW / imgH;
  if (a > w / h) {
    const dh = w / a;
    return { x: 0, y: (h - dh) / 2, w, h: dh };
  }
  const dw = h * a;
  return { x: (w - dw) / 2, y: 0, w: dw, h };
}

function ImageNode({ el, brand, ...common }: { el: ImageElement; brand: Brand } & CommonProps) {
  const id = resolveAssetId(el.assetId, brand);
  const img = useAssetImage(id);
  if (!id) return null;
  const r = img ? containRect(img.naturalWidth, img.naturalHeight, el.width, el.height) : null;
  return (
    <Group {...groupProps(el, el.width, el.height, common)}>
      <Rect width={el.width} height={el.height} fill="rgba(0,0,0,0)" />
      {img && r ? (
        <KImage image={img} x={r.x} y={r.y} width={r.w} height={r.h} cornerRadius={el.cornerRadius} />
      ) : (
        common.interactive && <Rect width={el.width} height={el.height} fill="#e5e7eb" opacity={0.6} cornerRadius={12} />
      )}
    </Group>
  );
}

function ShapeNode({ el, ...common }: { el: ShapeElement } & CommonProps) {
  return (
    <Group {...groupProps(el, el.width, el.height, common)}>
      {el.shape === 'ellipse' ? (
        <Ellipse
          x={el.width / 2}
          y={el.height / 2}
          radiusX={el.width / 2}
          radiusY={el.height / 2}
          fill={el.fill}
          stroke={el.strokeWidth > 0 ? el.stroke : undefined}
          strokeWidth={el.strokeWidth}
        />
      ) : el.shape === 'line' ? (
        <>
          <Rect width={el.width} height={Math.max(el.height, 24)} y={(el.height - Math.max(el.height, 24)) / 2} fill="rgba(0,0,0,0)" />
          <Line points={[0, el.height / 2, el.width, el.height / 2]} stroke={el.fill} strokeWidth={el.height} lineCap="round" />
        </>
      ) : (
        <Rect
          width={el.width}
          height={el.height}
          fill={el.fill}
          cornerRadius={Math.min(el.cornerRadius, el.width / 2, el.height / 2)}
          stroke={el.strokeWidth > 0 ? el.stroke : undefined}
          strokeWidth={el.strokeWidth}
        />
      )}
    </Group>
  );
}

function CalendarNode({ el, layout, ...common }: { el: CalendarElement; layout: CalendarLayout } & CommonProps) {
  return (
    <Group {...groupProps(el, el.width, el.height, common)}>
      <Rect width={el.width} height={el.height} fill="rgba(0,0,0,0)" />
      <PrimNodes prims={layout.prims} />
    </Group>
  );
}

/* -------------------------------- fundo ---------------------------------- */

const bgAssets = { getImage: (id: string) => getLoadedImage(id) };

/** No editor o fundo é processado fora do ciclo de renderização (sem travar a tela). */
function useBackgroundCanvas(bg: Background): HTMLCanvasElement | undefined {
  const img = useAssetImage(bg.kind === 'image' ? bg.imageAssetId : null);
  const key = backgroundKey(bg) + (img ? '|img' : '');
  const [state, setState] = useState<{ key: string; canvas?: HTMLCanvasElement }>(() => ({
    key,
    canvas: getCachedBackground(bg),
  }));
  const bgRef = useRef(bg);
  bgRef.current = bg;
  useEffect(() => {
    const cached = getCachedBackground(bgRef.current);
    if (cached) {
      setState({ key, canvas: cached });
      return;
    }
    const t = window.setTimeout(() => setState({ key, canvas: getBackground(bgRef.current, bgAssets) }), 40);
    return () => window.clearTimeout(t);
  }, [key]);
  return state.canvas;
}

function BackgroundNode({ canvas, color, onSelect }: { canvas?: HTMLCanvasElement; color: string; onSelect?: () => void }) {
  const props = onSelect ? { onClick: onSelect, onTap: onSelect } : { listening: false };
  if (!canvas || canvas.width === 0 || canvas.height === 0) return <Rect name="background" width={STORY_W} height={STORY_H} fill={color} {...props} />;
  return <KImage name="background" image={canvas} width={STORY_W} height={STORY_H} {...props} />;
}

/* ------------------------------ composição ------------------------------- */

export interface StoryContentProps {
  elements: StoryElement[];
  background: Background;
  page: PageModel;
  ctx: TextContext;
  brand: Brand;
  fontsVersion: number;
}

export function useCalendarLayouts(elements: StoryElement[], page: PageModel, fontsVersion: number) {
  return useMemo(() => {
    const map = new Map<string, CalendarLayout>();
    for (const el of elements) {
      if (el.type === 'calendar' && !el.hidden) {
        map.set(el.id, layoutCalendar(page.days, el.style, el.width, el.height, canvasMeasure));
      }
    }
    return map;
    // fontsVersion força nova medição após o carregamento de fontes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elements, page, fontsVersion]);
}

function ElementsLayer({
  elements,
  ctx,
  brand,
  layouts,
  interactive,
  handlers,
}: {
  elements: StoryElement[];
  ctx: TextContext;
  brand: Brand;
  layouts: Map<string, CalendarLayout>;
  interactive: boolean;
  handlers?: NodeHandlers;
}) {
  return (
    <>
      {elements.map((el) => {
        if (el.hidden) return null;
        const common = { interactive, handlers };
        switch (el.type) {
          case 'text':
            return <TextNode key={el.id} el={el} ctx={ctx} {...common} />;
          case 'image':
            return <ImageNode key={el.id} el={el} brand={brand} {...common} />;
          case 'shape':
            return <ShapeNode key={el.id} el={el} {...common} />;
          case 'calendar': {
            const layout = layouts.get(el.id);
            return layout ? <CalendarNode key={el.id} el={el} layout={layout} {...common} /> : null;
          }
          default:
            return null;
        }
      })}
    </>
  );
}

/* -------------------------------- exportação ----------------------------- */

export function ExportStage(
  props: StoryContentProps & { backgroundCanvas: HTMLCanvasElement; onReady: (stage: Konva.Stage) => void },
) {
  const stageRef = useRef<Konva.Stage>(null);
  const layouts = useCalendarLayouts(props.elements, props.page, props.fontsVersion);
  const { onReady } = props;
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const id = requestAnimationFrame(() => onReady(stage));
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  const s = EXPORT_STAGE_SCALE;
  return (
    <Stage ref={stageRef} width={STORY_W * s} height={STORY_H * s} listening={false}>
      <Layer listening={false}>
        <Group scaleX={s} scaleY={s} clipX={0} clipY={0} clipWidth={STORY_W} clipHeight={STORY_H}>
          <BackgroundNode canvas={props.backgroundCanvas} color={props.background.color} />
          <ElementsLayer elements={props.elements} ctx={props.ctx} brand={props.brand} layouts={layouts} interactive={false} />
        </Group>
      </Layer>
    </Stage>
  );
}

/* -------------------------------- editor --------------------------------- */

export interface ElementPatch {
  id: string;
  patch: Partial<StoryElement>;
}

export interface EditStageProps extends StoryContentProps {
  width: number;
  height: number;
  zoom: number;
  pan: { x: number; y: number };
  onViewChange: (zoom: number, pan: { x: number; y: number }) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRequestEdit: (id: string) => void;
  onChange: (id: string, patch: Partial<StoryElement>) => void;
  /** Início/fim do arrasto de um elemento (a tela não deve mudar de tamanho no meio do gesto). */
  onDragStateChange?: (dragging: boolean) => void;
  showSafeZones: boolean;
  showGrid: boolean;
  snap: boolean;
}

interface PinchState {
  mode: 'element' | 'view';
  dist: number;
  angle: number;
  center: { x: number; y: number };
  zoom: number;
  pan: { x: number; y: number };
  node?: Konva.Node;
  rotation: number;
}

function touchPoints(stage: Konva.Stage, touches: TouchList) {
  const rect = stage.container().getBoundingClientRect();
  const p = (t: Touch) => ({ x: t.clientX - rect.left, y: t.clientY - rect.top });
  return [p(touches[0]), p(touches[1])];
}

function scalePatch(el: StoryElement, sx: number, sy: number, liveWidth?: number): Partial<StoryElement> {
  if (el.type === 'text') {
    const sideOnly = Math.abs(sy - 1) < 1e-3 && liveWidth !== undefined;
    if (sideOnly) return { width: Math.max(60, Math.round(liveWidth!)) } as Partial<TextElement>;
    const s = sy;
    return {
      fontSize: Math.max(8, Math.round(el.fontSize * s * 10) / 10),
      width: Math.max(60, Math.round((liveWidth ?? el.width) * sx)),
      fitHeight: el.fitHeight ? Math.round(el.fitHeight * s) : undefined,
      letterSpacing: Math.round(el.letterSpacing * s * 10) / 10,
    } as Partial<TextElement>;
  }
  return {
    width: Math.max(20, Math.round(el.width * sx)),
    height: Math.max(el.type === 'shape' && el.shape === 'line' ? 2 : 20, Math.round(el.height * sy)),
  } as Partial<StoryElement>;
}

export function EditStage(props: EditStageProps) {
  const { width, height, zoom, pan, elements, selectedId } = props;
  const stageRef = useRef<Konva.Stage>(null);
  const viewRef = useRef<Konva.Group>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const snapRef = useRef<Konva.Group>(null);
  const pinch = useRef<PinchState | null>(null);
  // Momento em que o último gesto de pinça terminou: ignora o toque fantasma que alguns navegadores disparam ao soltar os dedos.
  const pinchEndedAt = useRef(0);
  const isView = (n: Konva.Node) => n === (viewRef.current as Konva.Node | null);
  const inGesture = () => !!pinch.current || Date.now() - pinchEndedAt.current < 350;
  const liveWidth = useRef<number | undefined>(undefined);
  const draggingEl = useRef(false);
  const bgCanvas = useBackgroundCanvas(props.background);
  const layouts = useCalendarLayouts(elements, props.page, props.fontsVersion);

  const fit = Math.max(0.05, Math.min((width - 24) / STORY_W, (height - 24) / STORY_H));
  const scale = fit * zoom;
  const baseX = (width - STORY_W * scale) / 2;
  const baseY = (height - STORY_H * scale) / 2;
  const viewX = baseX + pan.x;
  const viewY = baseY + pan.y;

  const elRef = useRef(elements);
  elRef.current = elements;
  const findEl = (id: string) => elRef.current.find((e) => e.id === id);
  const selected = selectedId ? elements.find((e) => e.id === selectedId) : undefined;
  const propsRef = useRef(props);
  propsRef.current = props;

  // Liga o Transformer ao elemento selecionado.
  useEffect(() => {
    const tr = trRef.current;
    const view = viewRef.current;
    if (!tr || !view) return;
    const node = selectedId && selectedId !== BACKGROUND_ID ? view.findOne(`#${selectedId}`) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  });

  const clearSnap = () => {
    snapRef.current?.destroyChildren();
    snapRef.current?.getLayer()?.batchDraw();
  };

  const drawSnap = (lines: Array<{ v?: number; h?: number }>) => {
    const g = snapRef.current;
    if (!g) return;
    g.destroyChildren();
    for (const l of lines) {
      g.add(
        new Konva.Line({
          points: l.v !== undefined ? [l.v, -40, l.v, STORY_H + 40] : [-40, l.h!, STORY_W + 40, l.h!],
          stroke: '#ec4899',
          strokeWidth: 2 / scale,
          dash: [10 / scale, 8 / scale],
          listening: false,
        }),
      );
    }
    g.getLayer()?.batchDraw();
  };

  const handlers: NodeHandlers = useMemo(
    () => ({
      onSelect: (id) => {
        // Um toque só seleciona. Escrever no texto é com dois toques (ou pelo painel), para que
        // tocar no texto para arrastá-lo nunca abra a tela de edição por engano.
        if (inGesture()) return;
        propsRef.current.onSelect(id);
      },
      onDblTap: (id) => {
        const el = elRef.current.find((e) => e.id === id);
        if (el?.type === 'text' && !el.locked) propsRef.current.onRequestEdit(id);
      },
      onDragStart: (e) => {
        if (isView(e.target)) return;
        const id = e.target.id();
        draggingEl.current = true;
        propsRef.current.onDragStateChange?.(true);
        if (propsRef.current.selectedId !== id) propsRef.current.onSelect(id);
      },
      onDragMove: (e) => {
        const node: Konva.Node = e.target;
        if (isView(node) || !propsRef.current.snap) return;
        const thr = 12 / (propsRef.current.zoom * fit);
        const box = node.getClientRect({ relativeTo: viewRef.current ?? undefined, skipShadow: true, skipStroke: true });
        const halfW = box.width / 2;
        const halfH = box.height / 2;
        let cx = box.x + halfW;
        let cy = box.y + halfH;
        const lines: Array<{ v?: number; h?: number }> = [];
        if (Math.abs(cx - STORY_W / 2) < thr) {
          cx = STORY_W / 2;
          lines.push({ v: STORY_W / 2 });
        } else if (Math.abs(cx - halfW - SAFE_SIDE) < thr) {
          cx = SAFE_SIDE + halfW;
          lines.push({ v: SAFE_SIDE });
        } else if (Math.abs(cx + halfW - (STORY_W - SAFE_SIDE)) < thr) {
          cx = STORY_W - SAFE_SIDE - halfW;
          lines.push({ v: STORY_W - SAFE_SIDE });
        }
        if (Math.abs(cy - STORY_H / 2) < thr) {
          cy = STORY_H / 2;
          lines.push({ h: STORY_H / 2 });
        }
        // Ajusta a posição do nó (centro) pelo deslocamento calculado na caixa.
        node.x(node.x() + (cx - (box.x + halfW)));
        node.y(node.y() + (cy - (box.y + halfH)));
        if (lines.length) drawSnap(lines);
        else clearSnap();
      },
      onDragEnd: (e) => {
        const node: Konva.Node = e.target;
        if (isView(node)) return;
        clearSnap();
        propsRef.current.onChange(node.id(), { x: Math.round(node.x() * 10) / 10, y: Math.round(node.y() * 10) / 10 });
        if (draggingEl.current) {
          draggingEl.current = false;
          propsRef.current.onDragStateChange?.(false);
        }
      },
      onTransformStart: (e) => {
        const el = findEl(e.target.id());
        liveWidth.current = el && 'width' in el ? el.width : undefined;
      },
      onTransform: (e) => {
        const node = e.target as unknown as Konva.Group;
        const el = findEl(node.id());
        const anchor = trRef.current?.getActiveAnchor();
        if (el?.type === 'text' && (anchor === 'middle-left' || anchor === 'middle-right')) {
          // Redimensiona a caixa do texto (reorganiza as linhas) sem esticar as letras.
          const w = Math.max(60, (liveWidth.current ?? el.width) * node.scaleX());
          liveWidth.current = w;
          const body = node.findOne<Konva.Text>('.text-body');
          const bg = node.findOne<Konva.Rect>('.text-bg');
          body?.width(w);
          const h = body?.height() ?? 0;
          node.scaleX(1);
          node.offsetX(w / 2);
          node.offsetY(h / 2);
          if (bg) {
            bg.width(w + el.background.padding * 2);
            bg.height(h + el.background.padding * 2);
          }
        }
      },
      onTransformEnd: (e) => {
        const node = e.target;
        const el = findEl(node.id());
        if (!el) return;
        const sx = node.scaleX();
        const sy = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        const patch = {
          ...scalePatch(el, sx, sy, el.type === 'text' ? liveWidth.current : undefined),
          x: Math.round(node.x() * 10) / 10,
          y: Math.round(node.y() * 10) / 10,
          rotation: Math.round(node.rotation() * 10) / 10,
        };
        liveWidth.current = undefined;
        propsRef.current.onChange(el.id, patch);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fit],
  );

  // Rede de segurança: se o navegador cancelar o gesto sem "dragend", libera o layout mesmo assim.
  useEffect(() => {
    let t = 0;
    const release = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        if (draggingEl.current && !Konva.isDragging()) {
          draggingEl.current = false;
          propsRef.current.onDragStateChange?.(false);
        }
      }, 60);
    };
    const evs = ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'] as const;
    evs.forEach((ev) => window.addEventListener(ev, release));
    return () => {
      window.clearTimeout(t);
      evs.forEach((ev) => window.removeEventListener(ev, release));
    };
  }, []);

  /* ------------------------------ gestos ------------------------------ */

  const onTouchStart = (e: KonvaEventObject<TouchEvent>) => {
    const stage = stageRef.current;
    if (!stage || e.evt.touches.length !== 2) return;
    e.evt.preventDefault();
    const [a, b] = touchPoints(stage, e.evt.touches);
    stage.find('.element').forEach((n) => n.isDragging() && n.stopDrag());
    if (viewRef.current?.isDragging()) viewRef.current.stopDrag();
    const p = propsRef.current;
    const el = p.selectedId ? findEl(p.selectedId) : undefined;
    const node = el && !el.locked ? viewRef.current?.findOne(`#${el.id}`) : undefined;
    pinch.current = {
      mode: node ? 'element' : 'view',
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      zoom: p.zoom,
      pan: p.pan,
      node: node ?? undefined,
      rotation: node?.rotation() ?? 0,
    };
    if (node && el && 'width' in el) liveWidth.current = el.width;
  };

  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const stage = stageRef.current;
    const st = pinch.current;
    if (!stage || !st || e.evt.touches.length !== 2) return;
    e.evt.preventDefault();
    const [a, b] = touchPoints(stage, e.evt.touches);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const s = dist / Math.max(1, st.dist);
    if (st.mode === 'element' && st.node) {
      st.node.scaleX(Math.max(0.1, s));
      st.node.scaleY(Math.max(0.1, s));
      let r = st.rotation + (angle - st.angle);
      for (const snapAngle of [0, 90, 180, 270, -90, -180, 360]) if (Math.abs(r - snapAngle) < 4) r = snapAngle;
      st.node.rotation(r);
      trRef.current?.forceUpdate();
      st.node.getLayer()?.batchDraw();
    } else if (viewRef.current) {
      const newZoom = Math.min(6, Math.max(1, st.zoom * s));
      const oldScale = fit * st.zoom;
      const newScale = fit * newZoom;
      const oldX = baseXFor(oldScale) + st.pan.x;
      const oldY = baseYFor(oldScale) + st.pan.y;
      const storyPt = { x: (st.center.x - oldX) / oldScale, y: (st.center.y - oldY) / oldScale };
      const nx = center.x - storyPt.x * newScale;
      const ny = center.y - storyPt.y * newScale;
      viewRef.current.setAttrs({ x: nx, y: ny, scaleX: newScale, scaleY: newScale });
      overlayRef.current?.setAttrs({ x: nx, y: ny, scaleX: newScale, scaleY: newScale });
      trRef.current?.forceUpdate();
      viewRef.current.getLayer()?.batchDraw();
    }
  };

  const baseXFor = (s: number) => (width - STORY_W * s) / 2;
  const baseYFor = (s: number) => (height - STORY_H * s) / 2;

  const onTouchEnd = (e: KonvaEventObject<TouchEvent>) => {
    const st = pinch.current;
    if (!st || e.evt.touches.length >= 2) return;
    pinch.current = null;
    pinchEndedAt.current = Date.now();
    if (st.mode === 'element' && st.node) {
      const el = findEl(st.node.id());
      const sx = st.node.scaleX();
      st.node.scaleX(1);
      st.node.scaleY(1);
      if (el) {
        propsRef.current.onChange(el.id, {
          ...scalePatch(el, sx, sx),
          rotation: Math.round(st.node.rotation() * 10) / 10,
        });
      }
    } else if (viewRef.current) {
      const newScale = viewRef.current.scaleX();
      const newZoom = newScale / fit;
      const nx = viewRef.current.x() - baseXFor(newScale);
      const ny = viewRef.current.y() - baseYFor(newScale);
      propsRef.current.onViewChange(newZoom, newZoom <= 1.001 ? { x: 0, y: 0 } : { x: nx, y: ny });
    }
  };

  const onWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const factor = e.evt.deltaY > 0 ? 1 / 1.12 : 1.12;
    const newZoom = Math.min(6, Math.max(1, zoom * factor));
    const newScale = fit * newZoom;
    const storyPt = { x: (pointer.x - viewX) / scale, y: (pointer.y - viewY) / scale };
    const nx = pointer.x - storyPt.x * newScale - baseXFor(newScale);
    const ny = pointer.y - storyPt.y * newScale - baseYFor(newScale);
    props.onViewChange(newZoom, newZoom <= 1.001 ? { x: 0, y: 0 } : { x: nx, y: ny });
  };

  const overlayRef = useRef<Konva.Group>(null);

  /* --------------------------- cursor do mouse --------------------------- */
  // No computador o cursor mostra o que dá para fazer: mover um elemento, clicar no fundo ou
  // arrastar a arte ampliada. As alças de redimensionar/girar trocam o cursor sozinhas (Transformer).
  const setCursor = (c: string) => {
    const box = stageRef.current?.container();
    if (box && box.style.cursor !== c) box.style.cursor = c;
  };
  const onMouseMove = (e: KonvaEventObject<MouseEvent>) => {
    if (Konva.isDragging()) return; // durante o arraste, mantém o cursor de quando começou
    const t = e.target;
    const node = t.findAncestor('.element', true);
    if (node) setCursor(findEl(node.id())?.locked ? 'pointer' : 'move');
    else if (t.hasName('background')) setCursor(zoom > 1.001 ? 'grab' : 'pointer');
    else setCursor('default');
  };

  const onViewDragStart = (e: KonvaEventObject<DragEvent>) => {
    if (isView(e.target)) setCursor('grabbing');
  };
  const onViewDragMove = (e: KonvaEventObject<DragEvent>) => {
    const view = viewRef.current;
    if (!view || !isView(e.target)) return;
    overlayRef.current?.position(view.position());
    trRef.current?.forceUpdate();
  };
  const onViewDragEnd = (e: KonvaEventObject<DragEvent>) => {
    const view = viewRef.current;
    if (!view || !isView(e.target)) return;
    setCursor('grab');
    props.onViewChange(zoom, { x: view.x() - baseX, y: view.y() - baseY });
  };

  const selectBackground = useCallback(() => {
    if (!inGesture()) propsRef.current.onSelect(BACKGROUND_ID);
  }, []);

  // Altura do elemento selecionado na tela. Num texto baixo (arte pequena, painel aberto), as alças
  // laterais empilhadas cobririam as pontas do texto e o toque para arrastar viraria "redimensionar".
  const selScreenH = !selected
    ? 0
    : selected.type === 'text'
      ? (() => {
          const t = renderedText(selected, props.ctx);
          return t ? measureTextElement(selected, t).height * scale : 0;
        })()
      : 'height' in selected
        ? selected.height * scale
        : 0;
  const shortText = selected?.type === 'text' && isTouch && selScreenH < 56;
  const anchors =
    selected?.type === 'text'
      ? shortText
        ? ['top-left', 'top-right', 'bottom-left', 'bottom-right']
        : ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right']
      : selected?.type === 'image'
        ? ['top-left', 'top-right', 'bottom-left', 'bottom-right']
        : selected?.type === 'shape' && selected.shape === 'line'
          ? ['middle-left', 'middle-right']
          : undefined;
  const locked = !!selected?.locked;
  const calLayout = selected?.type === 'calendar' ? layouts.get(selected.id) : undefined;

  return (
    <Stage
      ref={stageRef}
      width={width}
      height={height}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onWheel={onWheel}
      onMouseMove={onMouseMove}
      style={{ touchAction: 'none' }}
    >
      <Layer>
        <Rect
          width={width}
          height={height}
          fill="rgba(0,0,0,0)"
          onClick={() => props.onSelect(null)}
          onTap={() => !inGesture() && props.onSelect(null)}
        />
        <Group
          ref={viewRef}
          x={viewX}
          y={viewY}
          scaleX={scale}
          scaleY={scale}
          draggable={zoom > 1.001}
          onDragStart={onViewDragStart}
          onDragMove={onViewDragMove}
          onDragEnd={onViewDragEnd}
        >
          <Rect
            width={STORY_W}
            height={STORY_H}
            fill="#ffffff"
            shadowColor="#1e1b4b"
            shadowBlur={30 / scale}
            shadowOpacity={0.22}
            shadowOffsetY={8 / scale}
            listening={false}
          />
          <Group clipX={0} clipY={0} clipWidth={STORY_W} clipHeight={STORY_H}>
            <BackgroundNode canvas={bgCanvas} color={props.background.color} onSelect={selectBackground} />
            <ElementsLayer
              elements={elements}
              ctx={props.ctx}
              brand={props.brand}
              layouts={layouts}
              interactive
              handlers={handlers}
            />
          </Group>
        </Group>
        <Group ref={overlayRef} x={viewX} y={viewY} scaleX={scale} scaleY={scale} listening={false}>
          {props.showGrid && <GridLines scale={scale} />}
          {props.showSafeZones && <SafeZones scale={scale} />}
          {selectedId === BACKGROUND_ID && (
            <Rect width={STORY_W} height={STORY_H} stroke="#7c3aed" strokeWidth={4 / scale} dash={[14 / scale, 10 / scale]} />
          )}
          {selected?.type === 'calendar' && calLayout && !calLayout.fits && (
            <Group x={selected.x} y={selected.y} rotation={selected.rotation} offsetX={selected.width / 2} offsetY={selected.height / 2}>
              <Rect width={selected.width} height={selected.height} stroke="#dc2626" strokeWidth={4 / scale} dash={[12 / scale, 8 / scale]} />
            </Group>
          )}
          <Group ref={snapRef} />
        </Group>
        <Transformer
          ref={trRef}
          rotateEnabled={!locked}
          resizeEnabled={!locked}
          enabledAnchors={anchors}
          keepRatio={selected?.type === 'image' || selected?.type === 'text'}
          anchorSize={isTouch ? 22 : 12}
          anchorCornerRadius={12}
          anchorStroke="#7c3aed"
          anchorFill="#ffffff"
          anchorStrokeWidth={2}
          borderStroke={locked ? '#9ca3af' : '#7c3aed'}
          borderStrokeWidth={2}
          borderDash={locked ? [6, 4] : undefined}
          rotateAnchorOffset={isTouch ? 34 : 26}
          rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
          rotationSnapTolerance={5}
          flipEnabled={false}
          ignoreStroke
          padding={isTouch ? 10 : 4}
          boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 16 || Math.abs(newBox.height) < 8 ? oldBox : newBox)}
        />
      </Layer>
    </Stage>
  );
}

function SafeZones({ scale }: { scale: number }) {
  const sw = 2 / scale;
  return (
    <>
      <Rect width={STORY_W} height={SAFE_TOP} fill="rgba(124,58,237,0.06)" />
      <Rect y={STORY_H - SAFE_BOTTOM} width={STORY_W} height={SAFE_BOTTOM} fill="rgba(124,58,237,0.06)" />
      <Line points={[0, SAFE_TOP, STORY_W, SAFE_TOP]} stroke="#a78bfa" strokeWidth={sw} dash={[12 / scale, 10 / scale]} />
      <Line
        points={[0, STORY_H - SAFE_BOTTOM, STORY_W, STORY_H - SAFE_BOTTOM]}
        stroke="#a78bfa"
        strokeWidth={sw}
        dash={[12 / scale, 10 / scale]}
      />
      <Line points={[SAFE_SIDE, 0, SAFE_SIDE, STORY_H]} stroke="#c4b5fd" strokeWidth={sw} dash={[6 / scale, 12 / scale]} />
      <Line
        points={[STORY_W - SAFE_SIDE, 0, STORY_W - SAFE_SIDE, STORY_H]}
        stroke="#c4b5fd"
        strokeWidth={sw}
        dash={[6 / scale, 12 / scale]}
      />
    </>
  );
}

function GridLines({ scale }: { scale: number }) {
  const lines = [];
  const step = 90;
  for (let x = step; x < STORY_W; x += step) {
    lines.push(<Line key={`v${x}`} points={[x, 0, x, STORY_H]} stroke="rgba(17,24,39,0.18)" strokeWidth={1 / scale} />);
  }
  for (let y = step; y < STORY_H; y += step) {
    lines.push(<Line key={`h${y}`} points={[0, y, STORY_W, y]} stroke="rgba(17,24,39,0.18)" strokeWidth={1 / scale} />);
  }
  lines.push(<Line key="cx" points={[STORY_W / 2, 0, STORY_W / 2, STORY_H]} stroke="rgba(236,72,153,0.45)" strokeWidth={2 / scale} />);
  lines.push(<Line key="cy" points={[0, STORY_H / 2, STORY_W, STORY_H / 2]} stroke="rgba(236,72,153,0.45)" strokeWidth={2 / scale} />);
  return <>{lines}</>;
}
