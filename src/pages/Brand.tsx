import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useBrand } from '../store/brand';
import { importImageFile, useAssetImage } from '../store/assets';
import { toast } from '../store/ui';
import { FONTS } from '../engine/fonts';
import { Button, ColorField, Field, SectionTitle, inputClass } from '../ui/controls';
import { formatInstagram, formatWhatsapp } from '../lib/brand';

export function BrandPage() {
  const brand = useBrand((s) => s.brand);
  const update = useBrand((s) => s.update);
  const logo = useAssetImage(brand.logoAssetId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const text = (key: 'professionalName' | 'companyName' | 'instagram' | 'whatsapp' | 'address' | 'extraInfo' | 'watermark', label: string, placeholder: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input className={inputClass} value={brand[key]} placeholder={placeholder} onChange={(e) => update({ [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 pb-6">
      <p className="mb-4 text-sm text-gray-600">
        Sua identidade visual padrão. Ela é aplicada automaticamente nos modelos (logomarca, Instagram e WhatsApp) e pode ser
        inserida em qualquer Story.
      </p>

      <section className="card p-4">
        <SectionTitle>Logomarca</SectionTitle>
        <div className="flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] ring-1 ring-black/10">
            {logo ? <img src={logo.src} alt="Logomarca" className="max-h-full max-w-full object-contain" /> : <ImagePlus className="h-8 w-8 text-gray-400" />}
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <Button variant="primary" className="px-3.5 text-sm" icon={<ImagePlus className="h-4 w-4" />} disabled={busy} onClick={() => fileRef.current?.click()}>
              {logo ? 'Trocar logomarca' : 'Enviar logomarca'}
            </Button>
            {brand.logoAssetId && (
              <Button variant="ghost" className="text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => update({ logoAssetId: null })}>
                Remover
              </Button>
            )}
            <p className="text-xs text-gray-500">PNG com fundo transparente fica melhor.</p>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy(true);
            try {
              const img = await importImageFile(file, 1200);
              update({ logoAssetId: img.id });
              toast('Logomarca salva', 'success');
            } catch (err) {
              toast(err instanceof Error ? err.message : 'Não foi possível usar esta imagem.', 'error');
            } finally {
              setBusy(false);
            }
          }}
        />
      </section>

      <section className="card mt-3 space-y-3 p-4">
        <SectionTitle>Informações</SectionTitle>
        {text('professionalName', 'Nome profissional', 'Ex.: Ana Souza')}
        {text('companyName', 'Nome da empresa', 'Ex.: Studio Bela')}
        {text('instagram', 'Instagram', '@seuperfil', brand.instagram ? `Na arte: ${formatInstagram(brand.instagram)}` : undefined)}
        {text('whatsapp', 'WhatsApp', '(85) 99999-9999', brand.whatsapp ? `Na arte: ${formatWhatsapp(brand.whatsapp)}` : undefined)}
        {text('address', 'Endereço', 'Rua, número — bairro')}
        {text('extraInfo', 'Informações adicionais', 'Ex.: Atendimento com hora marcada')}
        {text('watermark', "Marca d'água", 'Ex.: @seuperfil', 'Texto discreto que você pode inserir nas artes.')}
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Cores e fonte da marca</SectionTitle>
        <ColorField label="Cor principal" value={brand.colors.primary} onChange={(primary) => update({ colors: { ...brand.colors, primary } })} />
        <ColorField label="Cor secundária" value={brand.colors.secondary} onChange={(secondary) => update({ colors: { ...brand.colors, secondary } })} />
        <ColorField label="Cor do texto" value={brand.colors.text} onChange={(t) => update({ colors: { ...brand.colors, text: t } })} />
        <Field label="Fonte da marca">
          <select className={inputClass} value={brand.font} onChange={(e) => update({ font: e.target.value })} style={{ fontFamily: `"${brand.font}"` }}>
            {FONTS.map((f) => (
              <option key={f.family} value={f.family} style={{ fontFamily: `"${f.family}"` }}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <p className="mt-2 text-xs text-gray-500">As cores da marca aparecem como atalhos nos seletores de cor do editor.</p>
      </section>
    </div>
  );
}
