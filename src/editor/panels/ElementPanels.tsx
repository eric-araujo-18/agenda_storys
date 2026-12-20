import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { useEditor } from '../store';
import { ArrangeTab, Tabs, useBrandColors, useTab } from '../common';
import { BRAND_LOGO, type ImageElement, type ShapeElement } from '../../engine/types';
import { containRect } from '../../engine/StoryStage';
import { importImageFile, useAssetImage } from '../../store/assets';
import { useBrand } from '../../store/brand';
import { toast } from '../../store/ui';
import { Button, ColorField, Segmented, Slider } from '../../ui/controls';

const IMG_TABS = [
  { id: 'imagem', label: 'Imagem' },
  { id: 'organizar', label: 'Organizar' },
];

export function ImagePanel({ el }: { el: ImageElement }) {
  const [tab, setTab] = useTab(IMG_TABS);
  const updateElement = useEditor((s) => s.updateElement);
  const brand = useBrand((s) => s.brand);
  const img = useAssetImage(el.assetId === BRAND_LOGO ? brand.logoAssetId : el.assetId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <Tabs tabs={IMG_TABS} value={tab} onChange={setTab} />
      <div className="pt-3">
        {tab === 'imagem' && (
          <div className="space-y-3">
            {el.assetId === BRAND_LOGO && (
              <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-900">
                Esta é a logomarca da sua identidade visual. Ao trocá-la em Identidade visual, todos os Stories são atualizados.
              </p>
            )}
            <Button block icon={<ImagePlus className="h-4 w-4" />} disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Carregando…' : 'Trocar imagem'}
            </Button>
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
                  const im = await importImageFile(f);
                  // mantém a área ocupada, preservando a proporção da nova imagem
                  const r = containRect(im.width, im.height, el.width, el.height);
                  updateElement(el.id, { assetId: im.id, width: Math.round(r.w), height: Math.round(r.h) });
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Imagem inválida', 'error');
                } finally {
                  setBusy(false);
                }
              }}
            />
            {img && (
              <Button
                block
                variant="ghost"
                onClick={() => {
                  const r = containRect(img.naturalWidth, img.naturalHeight, el.width, el.height);
                  updateElement(el.id, { width: Math.round(r.w), height: Math.round(r.h) });
                }}
              >
                Ajustar caixa à proporção da imagem
              </Button>
            )}
            <Slider
              label="Tamanho"
              min={40}
              max={1080}
              value={Math.round(el.width)}
              format={(v) => `${v}px`}
              onChange={(w) => updateElement(el.id, { width: w, height: Math.round((el.height * w) / el.width) }, 'size')}
            />
            <Slider label="Arredondamento" min={0} max={Math.round(Math.min(el.width, el.height) / 2)} value={el.cornerRadius} onChange={(cornerRadius) => updateElement(el.id, { cornerRadius }, 'radius')} />
          </div>
        )}
        {tab === 'organizar' && <ArrangeTab el={el} />}
      </div>
    </div>
  );
}

const SHAPE_TABS = [
  { id: 'forma', label: 'Forma' },
  { id: 'organizar', label: 'Organizar' },
];

export function ShapePanel({ el }: { el: ShapeElement }) {
  const [tab, setTab] = useTab(SHAPE_TABS);
  const updateElement = useEditor((s) => s.updateElement);
  const brandColors = useBrandColors();
  const set = (patch: Partial<ShapeElement>, key?: string) => updateElement(el.id, patch, key);
  return (
    <div>
      <Tabs tabs={SHAPE_TABS} value={tab} onChange={setTab} />
      <div className="pt-3">
        {tab === 'forma' && (
          <div className="space-y-2">
            <Segmented
              ariaLabel="Tipo de forma"
              size="sm"
              value={el.shape}
              onChange={(shape) => set({ shape, height: shape === 'line' ? 8 : el.shape === 'line' ? 200 : el.height })}
              options={[
                { value: 'rect', label: 'Retângulo' },
                { value: 'ellipse', label: 'Círculo' },
                { value: 'line', label: 'Linha' },
              ]}
            />
            <ColorField label="Cor" value={el.fill} extra={brandColors} onChange={(fill) => set({ fill }, 'fill')} />
            <Slider label="Largura" min={10} max={1080} value={Math.round(el.width)} format={(v) => `${v}px`} onChange={(width) => set({ width }, 'w')} />
            <Slider
              label={el.shape === 'line' ? 'Espessura' : 'Altura'}
              min={el.shape === 'line' ? 1 : 10}
              max={el.shape === 'line' ? 40 : 1920}
              value={Math.round(el.height)}
              format={(v) => `${v}px`}
              onChange={(height) => set({ height }, 'h')}
            />
            {el.shape === 'rect' && <Slider label="Arredondamento" min={0} max={200} value={el.cornerRadius} onChange={(cornerRadius) => set({ cornerRadius }, 'r')} />}
            {el.shape !== 'line' && (
              <>
                <Slider label="Borda" min={0} max={30} value={el.strokeWidth} onChange={(strokeWidth) => set({ strokeWidth }, 'sw')} />
                {el.strokeWidth > 0 && <ColorField label="Cor da borda" value={el.stroke} extra={brandColors} onChange={(stroke) => set({ stroke }, 'sc')} />}
              </>
            )}
          </div>
        )}
        {tab === 'organizar' && <ArrangeTab el={el} />}
      </div>
    </div>
  );
}
