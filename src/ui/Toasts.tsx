import { CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';
import { useUi } from '../store/ui';
import { cx } from './controls';

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismiss);
  const online = useUi((s) => s.online);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)]">
      {!online && (
        <div className="animate-pop pointer-events-auto flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white shadow-lg">
          <WifiOff className="h-4 w-4" /> Sem internet — tudo continua salvo no aparelho
        </div>
      )}
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cx(
            'animate-pop pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ring-1',
            t.tone === 'error' ? 'bg-red-50 text-red-800 ring-red-200' : 'bg-white text-ink ring-black/5',
          )}
        >
          {t.tone === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
          ) : t.tone === 'error' ? (
            <XCircle className="h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-brand-600" />
          )}
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 py-1 font-bold text-brand-700 hover:bg-brand-50 active:bg-brand-50"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
