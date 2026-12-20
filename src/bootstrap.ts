/**
 * Inicialização: recupera os dados salvos no aparelho (agenda, identidade
 * visual, configurações e projetos), registra o service worker e liga os
 * avisos de conexão.
 */
import { registerSW } from 'virtual:pwa-register';
import { useAgenda } from './store/agenda';
import { useBrand } from './store/brand';
import { useSettings } from './store/settings';
import { useProjects } from './store/projects';
import { requestPersistentStorage } from './store/db';
import { collectGarbage } from './store/assets';
import { toast, useUi, type BeforeInstallPromptEvent } from './store/ui';
import { BRAND_LOGO, type Design } from './engine/types';

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } };

function hydrated(store: Persisted): Promise<void> {
  if (store.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsub = store.persist.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });
}

function designAssets(d: Design, into: Set<string>) {
  if (d.background.imageAssetId) into.add(d.background.imageAssetId);
  for (const el of d.elements) if (el.type === 'image' && el.assetId !== BRAND_LOGO) into.add(el.assetId);
}

export async function bootstrap() {
  const timeout = new Promise<void>((r) => setTimeout(r, 6000));
  await Promise.race([
    Promise.all([
      hydrated(useAgenda as unknown as Persisted),
      hydrated(useBrand as unknown as Persisted),
      hydrated(useSettings as unknown as Persisted),
      useProjects.getState().load(),
    ]),
    timeout,
  ]);

  void requestPersistentStorage();

  // Remove imagens que não são mais usadas por nenhum projeto (libera espaço).
  window.setTimeout(() => {
    const inUse = new Set<string>();
    for (const p of Object.values(useProjects.getState().projects)) designAssets(p.design, inUse);
    for (const t of useSettings.getState().userTemplates) designAssets(t.design, inUse);
    const logo = useBrand.getState().brand.logoAssetId;
    if (logo) inUse.add(logo);
    void collectGarbage(inUse);
  }, 4000);

  window.addEventListener('online', () => {
    useUi.getState().set({ online: true });
    toast('Conexão restabelecida', 'success');
  });
  window.addEventListener('offline', () => useUi.getState().set({ online: false }));

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useUi.getState().set({ installEvent: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    useUi.getState().set({ installEvent: null });
    toast('Agenda Story instalado na tela inicial!', 'success');
  });

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onOfflineReady: () => toast('Pronto para usar sem internet', 'success'),
    });
  }
}
