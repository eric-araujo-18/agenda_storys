import { useMemo, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import type { DateKey } from '../lib/dates';
import type { DayInfo } from '../lib/schedule';
import { availabilityText, whatsappShareUrl } from '../lib/availabilityText';
import { useBrand } from '../store/brand';
import { toast } from '../store/ui';
import { Sheet } from '../ui/Sheet';
import { Button, inputClass, mx } from '../ui/controls';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // navegadores sem a API (ou sem permissão): cópia pelo método antigo
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/**
 * Os horários livres de um período em texto, prontos para mandar no WhatsApp
 * ou usar como legenda. O texto pode ser ajustado antes de enviar.
 */
export function AvailabilityTextSheet({
  open,
  onClose,
  days,
  start,
  end,
}: {
  open: boolean;
  onClose: () => void;
  days: DayInfo[];
  start: DateKey;
  end: DateKey;
}) {
  const brand = useBrand((s) => s.brand);
  const generated = useMemo(() => (open ? availabilityText({ days, start, end, brand }) : ''), [open, days, start, end, brand]);
  // Edição da pessoa sobre o texto gerado; se a agenda mudar, volta ao texto novo.
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null);
  const text = draft && draft.base === generated ? draft.text : generated;
  const close = () => {
    setDraft(null);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Horários em texto"
      footer={
        <div className="flex gap-2">
          <Button
            block
            icon={<Copy className="h-4 w-4" />}
            onClick={async () => {
              const ok = await copyToClipboard(text);
              toast(ok ? 'Texto copiado. É só colar no WhatsApp ou na legenda.' : 'Não foi possível copiar', ok ? 'success' : 'error');
            }}
          >
            Copiar
          </Button>
          <Button
            block
            variant="primary"
            icon={<MessageCircle className="h-4 w-4" />}
            onClick={() => window.open(whatsappShareUrl(text), '_blank', 'noopener')}
          >
            WhatsApp
          </Button>
        </div>
      }
    >
      <p className="mb-2 text-sm text-gray-600">
        Para mandar para clientes ou usar como legenda. Só entram os horários livres que ainda não passaram. Dá para editar antes de enviar.
      </p>
      <textarea
        aria-label="Texto dos horários"
        value={text}
        onChange={(e) => setDraft({ base: generated, text: e.target.value })}
        rows={10}
        className={mx(inputClass, 'h-auto max-h-[46dvh] min-h-48 resize-none py-3 text-[15px] leading-relaxed [field-sizing:content]')}
      />
    </Sheet>
  );
}
