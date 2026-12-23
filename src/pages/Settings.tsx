import { useEffect, useRef, useState } from 'react';
import { Download, HardDrive, RefreshCw, Share, Smartphone, Trash2, Upload } from 'lucide-react';
import { checkForUpdate } from '../appUpdate';
import { versionLabel } from '../lib/appVersion';
import { useSettings } from '../store/settings';
import { useAgenda, getAgendaData } from '../store/agenda';
import { useBrand } from '../store/brand';
import { useProjects } from '../store/projects';
import { toast, useUi } from '../store/ui';
import { assetDb, clearKv } from '../store/db';
import { assetToDataUrl, dataUrlToAsset } from '../store/assets';
import { migrateProject } from '../engine/migrate';
import { downloadBlob } from '../engine/export';
import { emptyAgenda, type AgendaData } from '../lib/schedule';
import { EMPTY_BRAND, type Brand } from '../lib/brand';
import { todayKey } from '../lib/dates';
import { Button, Field, SectionTitle, Segmented, Slider, Toggle, TwoLineLabel, cx, inputClass } from '../ui/controls';
import { ConfirmDialog } from '../ui/Sheet';

const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone);

export function SettingsPage() {
  const s = useSettings();
  const installEvent = useUi((x) => x.installEvent);
  const fileRef = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const findUpdate = async () => {
    setChecking(true);
    const result = await checkForUpdate();
    setChecking(false);
    if (result === 'downloading') toast('Baixando a versão nova. O app recarrega sozinho em instantes.', 'info');
    else if (result === 'latest') toast('Você já está com a versão mais nova.', 'success');
    else toast('Não deu para procurar agora. Confira a internet e tente de novo.', 'error');
  };
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<File | null>(null);

  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((e) => setUsage(`${((e.usage ?? 0) / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB usados neste aparelho`))
      .catch(() => undefined);
  }, []);

  const exportBackup = async () => {
    const projects = Object.values(useProjects.getState().projects);
    const ids = await assetDb.keys();
    const assets: Record<string, string> = {};
    for (const id of ids) {
      const url = await assetToDataUrl(id);
      if (url) assets[id] = url;
    }
    const { set: _set, toggleFavorite: _t, addTemplate: _a, removeTemplate: _r, ...settings } = useSettings.getState();
    const data = {
      app: 'agenda-story',
      version: 1,
      exportedAt: new Date().toISOString(),
      agenda: getAgendaData(),
      brand: useBrand.getState().brand,
      settings,
      projects,
      assets,
    };
    downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `agenda-story-backup-${todayKey()}.json`);
    toast('Backup gerado', 'success');
  };

  const importBackup = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== 'agenda-story') throw new Error('Arquivo não é um backup do Agenda Story.');
      for (const [id, url] of Object.entries<string>(data.assets ?? {})) await dataUrlToAsset(id, url);
      const agenda = { ...emptyAgenda(), ...(data.agenda as Partial<AgendaData>) };
      useAgenda.getState().replaceAll(agenda);
      useBrand.getState().replace({ ...EMPTY_BRAND, ...(data.brand as Partial<Brand>) });
      if (data.settings) useSettings.getState().set(data.settings);
      for (const raw of data.projects ?? []) {
        const p = migrateProject(raw);
        if (p) await useProjects.getState().save(p);
      }
      toast('Backup restaurado', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível ler o backup.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 pb-6">
      <section className="card p-4">
        <SectionTitle>Perfil</SectionTitle>
        <Field label="Seu nome (para a saudação)">
          <input className={inputClass} value={s.userName} onChange={(e) => s.set({ userName: e.target.value })} placeholder="Seu nome" />
        </Field>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Exportação padrão</SectionTitle>
        <Segmented
          ariaLabel="Formato"
          value={s.exportDefaults.format}
          onChange={(format) => s.set({ exportDefaults: { ...s.exportDefaults, format } })}
          options={[
            { value: 'png', label: <TwoLineLabel title="PNG" sub="máxima qualidade" /> },
            { value: 'jpg', label: <TwoLineLabel title="JPG" sub="arquivo menor" /> },
          ]}
        />
        {s.exportDefaults.format === 'jpg' && (
          <Slider
            label="Qualidade do JPG"
            min={0.7}
            max={1}
            step={0.01}
            value={s.exportDefaults.quality}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(quality) => s.set({ exportDefaults: { ...s.exportDefaults, quality } })}
          />
        )}
        <p className="mt-2 text-xs text-gray-500">As imagens são sempre geradas em 1080 × 1920 pixels (9:16).</p>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Editor</SectionTitle>
        <div className="divide-y divide-black/5">
          <Toggle
            checked={s.showSafeZones}
            onChange={(v) => s.set({ showSafeZones: v })}
            label="Mostrar áreas seguras do Instagram"
            description="Faixas do topo e do rodapé que podem ficar cobertas"
          />
          <Toggle checked={s.showGrid} onChange={(v) => s.set({ showGrid: v })} label="Mostrar grade" />
          <Toggle checked={s.snap} onChange={(v) => s.set({ snap: v })} label="Encaixar no centro e nas margens" />
        </div>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Aplicativo</SectionTitle>
        {isStandalone ? (
          <p className="flex items-center gap-2 text-sm text-green-700">
            <Smartphone className="h-4 w-4" /> Instalado e funcionando como aplicativo.
          </p>
        ) : installEvent ? (
          <Button
            variant="primary"
            icon={<Download className="h-4 w-4" />}
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              useUi.getState().set({ installEvent: null });
            }}
          >
            Instalar na tela inicial
          </Button>
        ) : isIOS ? (
          <p className="text-sm text-gray-600">
            No iPhone: toque em <Share className="-mt-1 inline h-4 w-4" /> <b>Compartilhar</b> no Safari e depois em <b>Adicionar à Tela de Início</b>.
          </p>
        ) : (
          <p className="text-sm text-gray-600">
            Para instalar, abra o menu do navegador e escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.
          </p>
        )}
        <p className="mt-3 flex items-center gap-2 text-xs text-gray-500">
          <HardDrive className="h-4 w-4" /> Tudo fica salvo neste aparelho e funciona sem internet. {usage}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3">
          <p className="text-xs text-gray-500">
            Versão de <span className="font-semibold text-gray-700">{versionLabel()}</span>
          </p>
          <Button size="sm" variant="soft" icon={<RefreshCw className={cx('h-4 w-4', checking && 'animate-spin')} />} disabled={checking} onClick={findUpdate}>
            {checking ? 'Procurando…' : 'Procurar atualização'}
          </Button>
        </div>
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Backup</SectionTitle>
        <p className="mb-3 text-sm text-gray-600">
          Gere um arquivo com agenda, projetos, imagens e identidade visual para guardar ou abrir em outro aparelho.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon={<Download className="h-4 w-4" />} onClick={exportBackup}>
            Salvar backup
          </Button>
          <Button icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
            Restaurar backup
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setPendingImport(f);
          }}
        />
      </section>

      <section className="card mt-3 p-4">
        <SectionTitle>Dados</SectionTitle>
        <Button variant="ghost" className="text-red-600" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmReset(true)}>
          Apagar todos os dados
        </Button>
        <p className="mt-1 text-xs text-gray-500">Remove agenda, projetos, imagens e configurações deste aparelho.</p>
      </section>

      <ConfirmDialog
        open={!!pendingImport}
        title="Restaurar backup?"
        text="A agenda, a identidade visual e as configurações atuais serão substituídas. Os projetos do backup serão adicionados."
        confirmLabel="Restaurar"
        onConfirm={() => pendingImport && importBackup(pendingImport)}
        onClose={() => setPendingImport(null)}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Apagar todos os dados?"
        text="Agenda, projetos, imagens e configurações serão removidos deste aparelho. Esta ação não pode ser desfeita."
        confirmLabel="Apagar tudo"
        danger
        onConfirm={async () => {
          await useProjects.getState().clearAll();
          await assetDb.clear();
          await clearKv();
          useAgenda.getState().replaceAll(emptyAgenda());
          useBrand.getState().replace(EMPTY_BRAND);
          window.location.reload();
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
