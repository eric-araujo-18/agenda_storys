import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleAlert,
  Eye,
  EyeOff,
  ImagePlus,
  Info,
  Lock,
  LockOpen,
  Minus,
  Palette,
  Save,
  Square,
  Stamp,
  Type,
} from 'lucide-react';
import { useEditor } from '../store';
import { useEditorContext } from '../context';
import { ToolButton } from '../common';
import { BACKGROUND_ID } from '../../engine/StoryStage';
import { NEW_TEXT, createCalendar, createImage, createShape, createText, elementLabel } from '../../engine/factory';
import { BRAND_LOGO, STORY_H, type StoryElement } from '../../engine/types';
import { type Issue, applyFix, freeSpotFor } from '../../engine/checks';
import { applyDesign } from '../../engine/project';
import { isRendered } from '../../engine/model';
import { CTA_PRESETS, suggestTitles } from '../../lib/periods';
import { countStatuses } from '../../lib/schedule';
import { deepClone, uid } from '../../lib/id';
import { importImageFile } from '../../store/assets';
import { useSettings } from '../../store/settings';
import { toast } from '../../store/ui';
import { BLANK_TEMPLATE, TEMPLATES, findTemplate } from '../../templates/builtin';
import { TemplateCard } from '../../components/TemplatePreview';
import { Button, Field, Toggle, cx, inputClass } from '../../ui/controls';
import { brandLogoAspect, withBackground } from '../../components/storyActions';

/** Posição para um elemento novo: no maior espaço livre da arte (nunca em cima da agenda, se houver espaço). */
function useFreeSpot() {
  const { project, page, brand } = useEditorContext();
  return () => freeSpotFor(project, page, brand);
}

export function TextToolPanel() {
  const { project, model } = useEditorContext();
  const addElement = useEditor((s) => s.addElement);
  const editText = useEditor((s) => s.editText);
  const spot = useFreeSpot();
  const add = (text: string, patch: Partial<Parameters<typeof createText>[0]> = {}) => {
    const el = createText({ text, ...spot(), ...patch });
    addElement(el);
    return el;
  };
  return (
    <div className="space-y-4 pt-3">
      <Button
        variant="primary"
        block
        icon={<Type className="h-4 w-4" />}
        onClick={() => {
          const el = add(NEW_TEXT, { fontSize: 64 });
          editText(el.id);
        }}
      >
        Adicionar texto
      </Button>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Títulos sugeridos</p>
        <div className="flex flex-wrap gap-1.5">
          {suggestTitles(project.period, countStatuses(model.periodDays)).map((t) => (
            <button key={t} type="button" onClick={() => add(t, { fontSize: 84, role: 'title', name: 'Título', fitHeight: 110 })} className="h-10 rounded-full bg-gray-50 px-3.5 text-xs font-bold ring-1 ring-black/10 transition hover:bg-gray-100 active:bg-gray-200">
              {t}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Chamadas</p>
        <div className="flex flex-wrap gap-1.5">
          {['Confira os horários disponíveis!', ...CTA_PRESETS].map((t) => (
            <button key={t} type="button" onClick={() => add(t, { fontSize: 40, role: 'cta', name: 'Chamada', bold: true })} className="h-10 rounded-full bg-gray-50 px-3.5 text-xs font-semibold ring-1 ring-black/10 transition hover:bg-gray-100 active:bg-gray-200">
              {t}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Campos automáticos</p>
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" onClick={() => add('{periodo}', { role: 'period', name: 'Período', fontSize: 40, bold: false, textCase: 'upper', letterSpacing: 2 })}>
            Período geral
          </Button>
          <Button size="sm" onClick={() => add('AGENDA DE {mes}', { role: 'title', name: 'Mês', fontSize: 72, textCase: 'upper' })}>
            Agenda do mês
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ImageToolPanel() {
  const { project } = useEditorContext();
  const addElement = useEditor((s) => s.addElement);
  const updateElement = useEditor((s) => s.updateElement);
  const select = useEditor((s) => s.select);
  const calendar = project.design.elements.find((e) => e.type === 'calendar');
  const brand = useEditorContext().brand;
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const spot = useFreeSpot();
  return (
    <div className="space-y-4 pt-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try {
            const img = await importImageFile(f);
            const k = Math.min(560 / img.width, 560 / img.height, 1.5);
            addElement(createImage(img.id, Math.round(img.width * k), Math.round(img.height * k), { ...spot() }));
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Imagem inválida', 'error');
          } finally {
            setBusy(false);
          }
        }}
      />
      <div className="grid grid-cols-3 gap-2">
        <ToolButton icon={<ImagePlus className="h-6 w-6" />} label={busy ? 'Carregando…' : 'Foto da galeria'} disabled={busy} onClick={() => fileRef.current?.click()} />
        <ToolButton
          icon={<Stamp className="h-6 w-6" />}
          label="Logomarca"
          onClick={async () => {
            if (!brand.logoAssetId) {
              toast('Envie sua logomarca em Identidade visual.', 'info', { label: 'Abrir', run: () => navigate('/identidade') });
              return;
            }
            const a = (await brandLogoAspect()) ?? 1;
            const h = a >= 1 ? 160 / a : 160;
            addElement(createImage(BRAND_LOGO, Math.round(a >= 1 ? 160 : 160 * a), Math.round(h), { role: 'logo', name: 'Logomarca', ...spot() }));
          }}
        />
        <ToolButton
          icon={<CalendarDays className="h-6 w-6" />}
          label={calendar ? 'Editar agenda' : 'Agenda'}
          onClick={() => {
            // A arte tem uma agenda só: se ela já existe, o botão leva até ela (e a mostra, se estava oculta).
            if (!calendar) {
              addElement(createCalendar());
              return;
            }
            if (calendar.hidden) {
              updateElement(calendar.id, { hidden: false });
              toast('A agenda voltou a aparecer na arte', 'info');
            }
            select(calendar.id);
          }}
        />
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Formas</p>
        <div className="grid grid-cols-3 gap-2">
          <ToolButton icon={<Square className="h-6 w-6" />} label="Retângulo" onClick={() => addElement(createShape({ ...spot(), fill: brand.colors.primary }))} />
          <ToolButton icon={<Circle className="h-6 w-6" />} label="Círculo" onClick={() => addElement(createShape({ ...spot(), shape: 'ellipse', width: 300, height: 300, fill: brand.colors.secondary }))} />
          <ToolButton icon={<Minus className="h-6 w-6" />} label="Linha" onClick={() => addElement(createShape({ ...spot(), shape: 'line', width: 400, height: 6, fill: brand.colors.text }))} />
        </div>
      </div>
    </div>
  );
}

export function BrandToolPanel() {
  const { project, page, brand } = useEditorContext();
  const addElement = useEditor((s) => s.addElement);
  const update = useEditor((s) => s.update);
  const navigate = useNavigate();
  const empty = !brand.logoAssetId && !brand.professionalName && !brand.companyName && !brand.instagram && !brand.whatsapp;
  const font = brand.font;
  const color = brand.colors.text;
  const spot = useFreeSpot();
  const textEl = (text: string, y: number | null, patch = {}) =>
    createText({ text, ...spot(), ...(y === null ? {} : { y }), fontFamily: font, fill: color, fontSize: 34, bold: false, role: 'contact', name: 'Identidade', ...patch });

  const insertBlock = async () => {
    const els: StoryElement[] = [];
    if (brand.logoAssetId) {
      const a = (await brandLogoAspect()) ?? 1;
      els.push(createImage(BRAND_LOGO, Math.round(a >= 1 ? 160 : 160 * a), Math.round(a >= 1 ? 160 / a : 160), { role: 'logo', name: 'Logomarca' }));
    }
    if (brand.professionalName || brand.companyName) els.push(textEl(brand.companyName ? '{empresa}' : '{nome}', null, { fontSize: 40, bold: true, role: 'brand', name: 'Nome' }));
    if (brand.instagram || brand.whatsapp) els.push(textEl('{instagram} • {whatsapp}', null));
    // Um de cada vez, cada um no maior espaço que ainda sobra (sem cobrir a agenda nem a chamada do modelo).
    let working = project;
    const placed = els.map((el) => {
      const at = { ...el, ...freeSpotFor(working, page, brand) } as StoryElement;
      working = { ...working, design: { ...working.design, elements: [...working.design.elements, at] } };
      return at;
    });
    update((p) => ({ ...p, design: { ...p.design, elements: [...p.design.elements, ...placed] } }));
    toast('Identidade visual inserida', 'success');
  };

  if (empty) {
    return (
      <div className="space-y-3 pt-3 text-center">
        <p className="text-sm text-gray-600">Cadastre sua logomarca, nome, Instagram e WhatsApp para inserir nos Stories com um toque.</p>
        <Button variant="primary" icon={<Palette className="h-4 w-4" />} onClick={() => navigate('/identidade')}>
          Configurar identidade visual
        </Button>
      </div>
    );
  }
  const items: Array<{ label: string; show: boolean; make: () => StoryElement | Promise<StoryElement> }> = [
    {
      label: 'Logomarca',
      show: !!brand.logoAssetId,
      make: async () => {
        const a = (await brandLogoAspect()) ?? 1;
        return createImage(BRAND_LOGO, Math.round(a >= 1 ? 160 : 160 * a), Math.round(a >= 1 ? 160 / a : 160), { role: 'logo', name: 'Logomarca', ...spot() });
      },
    },
    { label: 'Nome profissional', show: !!brand.professionalName, make: () => textEl('{nome}', null, { fontSize: 44, bold: true, role: 'brand', name: 'Nome' }) },
    { label: 'Empresa', show: !!brand.companyName, make: () => textEl('{empresa}', null, { fontSize: 44, bold: true, role: 'brand', name: 'Empresa' }) },
    { label: 'Instagram', show: !!brand.instagram, make: () => textEl('{instagram}', null) },
    { label: 'WhatsApp', show: !!brand.whatsapp, make: () => textEl('WhatsApp: {whatsapp}', null) },
    { label: 'Endereço', show: !!brand.address, make: () => textEl('{endereco}', null, { fontSize: 30 }) },
    { label: 'Informações', show: !!brand.extraInfo, make: () => textEl('{info}', null, { fontSize: 30 }) },
    {
      label: "Marca d'água",
      show: !!(brand.watermark || brand.instagram),
      make: () =>
        createText({
          text: brand.watermark || '{instagram}',
          y: STORY_H / 2,
          rotation: -30,
          fontSize: 90,
          fill: color,
          opacity: 0.1,
          role: 'watermark',
          name: "Marca d'água",
          fontFamily: font,
        }),
    },
  ];
  return (
    <div className="space-y-3 pt-3">
      <Button variant="primary" block onClick={insertBlock}>
        Inserir identidade completa
      </Button>
      <div className="grid grid-cols-2 gap-2">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <Button key={i.label} size="sm" onClick={async () => addElement(await i.make())}>
              + {i.label}
            </Button>
          ))}
      </div>
      <Button size="sm" variant="ghost" block onClick={() => navigate('/identidade')}>
        Editar identidade visual
      </Button>
    </div>
  );
}

export function LayersPanel() {
  const { project, ctx } = useEditorContext();
  const { select, updateElement, moveLayer } = useEditor.getState();
  const selectedId = useEditor((s) => s.selectedId);
  const els = project.design.elements.slice().reverse();
  return (
    <div className="pt-3">
      <p className="mb-2 text-xs text-gray-500">O primeiro da lista fica na frente. Toque para selecionar.</p>
      <ul className="space-y-1.5">
        {els.map((el) => {
          const rendered = isRendered(el, ctx);
          return (
            <li
              key={el.id}
              className={cx('flex items-center gap-1 rounded-xl pl-3 ring-1', selectedId === el.id ? 'bg-brand-50 ring-brand-300' : 'bg-white ring-black/5')}
            >
              <button type="button" onClick={() => select(el.id)} className="min-w-0 flex-1 py-2.5 text-left hover:text-brand-700">
                <span className="block truncate text-sm font-semibold">{elementLabel(el)}</span>
                <span className="block truncate text-[11px] text-gray-500">
                  {el.type === 'text' ? 'Texto' : el.type === 'image' ? 'Imagem' : el.type === 'calendar' ? 'Agenda' : 'Forma'}
                  {!rendered && !el.hidden && ' · vazio, não aparece'}
                </span>
              </button>
              <IconToggle label={el.hidden ? 'Mostrar' : 'Ocultar'} onClick={() => updateElement(el.id, { hidden: !el.hidden })}>
                {el.hidden ? <EyeOff className="h-4 w-4 text-gray-400" /> : <Eye className="h-4 w-4" />}
              </IconToggle>
              <IconToggle label={el.locked ? 'Desbloquear' : 'Bloquear'} onClick={() => updateElement(el.id, { locked: !el.locked })}>
                {el.locked ? <Lock className="h-4 w-4 text-brand-600" /> : <LockOpen className="h-4 w-4 text-gray-400" />}
              </IconToggle>
              <IconToggle label="Avançar" onClick={() => moveLayer(el.id, 'up')}>
                <ChevronUp className="h-4 w-4" />
              </IconToggle>
              <IconToggle label="Recuar" onClick={() => moveLayer(el.id, 'down')}>
                <ChevronDown className="h-4 w-4" />
              </IconToggle>
            </li>
          );
        })}
        <li className={cx('flex items-center rounded-xl px-3 ring-1', selectedId === BACKGROUND_ID ? 'bg-brand-50 ring-brand-300' : 'bg-gray-50 ring-black/5')}>
          <button type="button" onClick={() => select(BACKGROUND_ID)} className="flex-1 py-2.5 text-left text-sm font-semibold hover:text-brand-700">
            Fundo
          </button>
        </li>
      </ul>
    </div>
  );
}

function IconToggle({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 active:bg-black/10">
      {children}
    </button>
  );
}

export function TemplateToolPanel() {
  const { project } = useEditorContext();
  const update = useEditor((s) => s.update);
  const addTemplate = useSettings((s) => s.addTemplate);
  const userTemplates = useSettings((s) => s.userTemplates);
  const [name, setName] = useState('');
  const current = project.design.background;
  const photo = current.kind === 'image' && current.imageAssetId ? current : null;
  const apply = async (id: string) => {
    const tpl = findTemplate(id);
    const ut = userTemplates.find((u) => u.id === id);
    let design = tpl ? tpl.build({ logoAspect: await brandLogoAspect() }) : ut ? deepClone(ut.design) : null;
    if (!design) return;
    // A foto escolhida pelo usuário continua no fundo; as cores do modelo se adaptam a ela.
    if (photo) design = withBackground(design, photo);
    const next = design;
    update((p) => applyDesign(p, next, id));
    useEditor.getState().select(null);
    toast(photo ? 'Modelo aplicado (foto, datas e título mantidos)' : 'Modelo aplicado (datas e título mantidos)', 'success', {
      label: 'Desfazer',
      run: () => useEditor.getState().undo(),
    });
  };
  return (
    <div className="space-y-4 pt-3">
      <div className="card p-3">
        <Field label="Salvar este design como modelo">
          <div className="flex gap-2">
            <input className={inputClass} placeholder="Nome do modelo" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
            <Button
              variant="primary"
              icon={<Save className="h-4 w-4" />}
              disabled={!name.trim()}
              onClick={() => {
                addTemplate({ id: uid('utpl'), name: name.trim(), createdAt: Date.now(), design: deepClone(project.design), display: { ...project.display } });
                setName('');
                toast('Modelo salvo em “Meus modelos”', 'success');
              }}
            >
              Salvar
            </Button>
          </div>
        </Field>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-semibold text-gray-600">
          Trocar modelo (mantém período, datas{photo ? ', título e a sua foto' : ' e título'})
        </p>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {[...userTemplates.map((u) => ({ id: u.id, name: u.name })), { id: BLANK_TEMPLATE.id, name: 'Em branco' }, ...TEMPLATES].map((t) => (
            <TemplateCard key={t.id} id={t.id} name={t.name} period={project.period} display={project.display} cover={photo} onOpen={() => apply(t.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChecksPanel({ issues }: { issues: Issue[] }) {
  const { project, page, brand } = useEditorContext();
  const update = useEditor((s) => s.update);
  const select = useEditor((s) => s.select);
  if (issues.length === 0) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Check className="h-6 w-6" />
        </span>
        <p className="font-semibold">Tudo certo!</p>
        <p className="text-sm text-gray-500">Nenhum texto cortado, sobreposição ou problema de leitura.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-2 pt-3">
      {issues.map((i) => (
        <li key={i.id} className={cx('rounded-2xl p-3 ring-1', i.severity === 'error' ? 'bg-red-50 ring-red-200' : i.severity === 'warning' ? 'bg-amber-50 ring-amber-200' : 'bg-gray-50 ring-black/5')}>
          <div className="flex gap-2">
            {i.severity === 'error' ? (
              <CircleAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-600" />
            ) : i.severity === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
            ) : (
              <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-gray-500" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{i.title}</p>
              <p className="text-xs text-gray-600">{i.detail}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {i.fix && (
                  <Button size="sm" variant="primary" onClick={() => update((p) => applyFix(p, i.fix!.action, page, brand))}>
                    {i.fix.label}
                  </Button>
                )}
                {i.elementIds[0] && (
                  <Button size="sm" onClick={() => select(i.elementIds[0])}>
                    Selecionar
                  </Button>
                )}
              </div>
            </div>
          </div>
        </li>
      ))}
      <p className="px-1 text-xs text-gray-500">Verificação feita no Story {page.index + 1}. {project.pagination.mode !== 'single' ? 'Confira também os demais.' : ''}</p>
    </ul>
  );
}

export function ViewPanel() {
  const s = useSettings();
  const setView = useEditor((x) => x.setView);
  return (
    <div className="pt-2">
      <div className="divide-y divide-black/5">
        <Toggle checked={s.showSafeZones} onChange={(v) => s.set({ showSafeZones: v })} label="Áreas seguras do Instagram" description="Topo e rodapé podem ser cobertos" />
        <Toggle checked={s.showGrid} onChange={(v) => s.set({ showGrid: v })} label="Grade" />
        <Toggle checked={s.snap} onChange={(v) => s.set({ snap: v })} label="Encaixar no centro e nas margens" />
      </div>
      <Button size="sm" className="mt-3" onClick={() => setView(1, { x: 0, y: 0 })}>
        Ajustar à tela
      </Button>
      <p className="mt-3 text-xs text-gray-500">Guias e grade aparecem só no editor — nunca na imagem final.</p>
    </div>
  );
}
