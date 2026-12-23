/**
 * Regras da troca de versão do app instalado (sem dependência do navegador, para testar).
 * A ligação com o service worker fica em src/appUpdate.ts.
 */

/** Tempo sem tocar na tela antes de trocar de versão sozinho. */
export const IDLE_MS = 4000;

export type Activity = {
  /** um campo de texto está com o cursor */
  typing: boolean;
  /** alguma janela aberta, inclusive a de escrever texto */
  dialogOpen: boolean;
  /** arrastando um elemento da arte */
  dragging: boolean;
  /** alterações do editor ainda não gravadas */
  unsaved: boolean;
  /** tela final da exportação: as imagens geradas sumiriam */
  exportScreen: boolean;
  /** tempo desde o último toque ou tecla */
  idleMs: number;
};

/** Recarregar agora não interrompe nada? Quem pediu a atualização não precisa esperar a pausa. */
export function canReloadNow(a: Activity, requested = false): boolean {
  if (a.typing || a.dialogOpen || a.dragging || a.unsaved || a.exportScreen) return false;
  return requested || a.idleMs >= IDLE_MS;
}

/** Versão em uso, pela data em que foi gerada: "23/12/2026 às 15:40" (fuso do aparelho). */
export function versionLabel(iso: string = __BUILD_TIME__): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString('pt-BR');
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${date} às ${time}`;
}
