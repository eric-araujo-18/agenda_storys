import { describe, expect, it } from 'vitest';
import { IDLE_MS, canReloadNow, versionLabel, type Activity } from '../src/lib/appVersion';

const calm: Activity = { typing: false, dialogOpen: false, dragging: false, unsaved: false, exportScreen: false, idleMs: IDLE_MS };

describe('troca de versão do app instalado', () => {
  it('troca sozinha só numa pausa, sem nada em andamento', () => {
    expect(canReloadNow(calm)).toBe(true);
    expect(canReloadNow({ ...calm, idleMs: IDLE_MS - 1 })).toBe(false);
  });

  it('nunca troca no meio de algo (digitando, janela aberta, arrastando, sem salvar, exportação), nem quando foi pedida', () => {
    for (const busy of ['typing', 'dialogOpen', 'dragging', 'unsaved', 'exportScreen'] as const) {
      expect(canReloadNow({ ...calm, [busy]: true })).toBe(false);
      expect(canReloadNow({ ...calm, idleMs: 0, [busy]: true }, true)).toBe(false);
    }
  });

  it('quem tocou em "Procurar atualização" não espera a pausa', () => {
    expect(canReloadNow({ ...calm, idleMs: 0 }, true)).toBe(true);
  });

  it('mostra a versão pela data em que foi gerada, no horário do aparelho', () => {
    expect(versionLabel(new Date(2026, 11, 23, 15, 40).toISOString())).toBe('23/12/2026 às 15:40');
    expect(versionLabel('dev')).toBe('dev');
    expect(versionLabel()).toMatch(/^\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/);
  });
});
