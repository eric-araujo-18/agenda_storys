/**
 * Atualização do aplicativo instalado.
 *
 * A versão nova é baixada em segundo plano e assume na hora (skipWaiting e clientsClaim em
 * vite.config.ts). A página só recarrega quando ninguém está no meio de algo: nunca com
 * alguém digitando, com uma janela aberta ou com alterações por salvar, porque recarregar
 * fecha o teclado e a tela de escrever. O app reaberto da lista de recentes, sem ter sido
 * fechado, também procura versão nova.
 */
import { registerSW } from 'virtual:pwa-register';
import { useEditor } from './editor/store';
import { toast } from './store/ui';
import { type Activity, canReloadNow } from './lib/appVersion';

/** Intervalo mínimo entre duas procuras automáticas por versão nova. */
const CHECK_GAP_MS = 60_000;
const UPDATED_KEY = 'agenda-story:atualizado';
const RELOADED_KEY = 'agenda-story:recarregado';

let lastInput = Date.now();
let registration: ServiceWorkerRegistration | undefined;
let pending = false;
let requested = false;
let timer = 0;

function currentActivity(): Activity {
  const el = document.activeElement;
  const ed = useEditor.getState();
  return {
    typing: el instanceof HTMLElement && (el.matches('input, textarea, select') || el.isContentEditable),
    dialogOpen: !!ed.editingTextId || !!document.querySelector('[role="dialog"], [role="alertdialog"]'),
    dragging: ed.dragging,
    unsaved: ed.dirty,
    exportScreen: window.location.hash.startsWith('#/exportar'),
    idleMs: Date.now() - lastInput,
  };
}

function recall(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* navegação privada: segue sem o aviso */
  }
}

function tryApply() {
  if (!pending || !canReloadNow(currentActivity(), requested)) return;
  window.clearInterval(timer);
  remember(UPDATED_KEY, '1');
  window.location.reload();
}

export function setupAppUpdates() {
  if (recall(UPDATED_KEY)) {
    remember(UPDATED_KEY, null);
    toast('Aplicativo atualizado para a versão mais nova', 'success');
  }
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  const markInput = () => {
    lastInput = Date.now();
  };
  window.addEventListener('pointerdown', markInput, { capture: true, passive: true });
  window.addEventListener('keydown', markInput, { capture: true, passive: true });

  registerSW({
    immediate: true,
    onOfflineReady: () => toast('Pronto para usar sem internet', 'success'),
    // A versão nova já está instalada: troca na primeira pausa, nunca no meio de algo.
    onNeedReload: () => {
      if (pending) return;
      pending = true;
      timer = window.setInterval(tryApply, 1000);
      tryApply();
    },
    onRegisteredSW: (_url, reg) => {
      if (!reg) return;
      registration = reg;
      let lastCheck = Date.now();
      const check = () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_GAP_MS) return;
        lastCheck = Date.now();
        reg.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', check);
      window.setInterval(check, 30 * 60_000);
    },
  });

  // Página antiga pedindo um arquivo que a versão nova já trocou: recarrega uma vez.
  window.addEventListener('vite:preloadError', (e) => {
    if (Date.now() - Number(recall(RELOADED_KEY) ?? 0) < 10_000) return;
    remember(RELOADED_KEY, String(Date.now()));
    e.preventDefault();
    window.location.reload();
  });
}

export type UpdateCheck = 'downloading' | 'latest' | 'unavailable';

/** Botão "Procurar atualização": baixa a versão nova, se houver, e troca assim que ela ficar pronta. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  const reg = registration ?? (await navigator.serviceWorker?.getRegistration().catch(() => undefined));
  if (!reg) return 'unavailable';
  try {
    await reg.update();
  } catch {
    return 'unavailable';
  }
  if (pending || reg.installing || reg.waiting) {
    requested = true;
    tryApply();
    return 'downloading';
  }
  return 'latest';
}
