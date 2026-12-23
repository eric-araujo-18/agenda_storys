import { Check, Moon, MoreHorizontal, Sparkles } from 'lucide-react';
import type { DayInfo, Slot, SlotStatus } from '../lib/schedule';
import { countStatuses } from '../lib/schedule';
import { formatDayMonth, todayKey, weekdayName } from '../lib/dates';
import { cx } from '../ui/controls';

export const STATUS_TEXT: Record<SlotStatus, string> = {
  available: 'Disponível',
  busy: 'Ocupado',
  unavailable: 'Indisponível',
};

const CHIP: Record<SlotStatus, string> = {
  available: 'bg-green-50 text-green-800 ring-green-600/40',
  busy: 'bg-red-50 text-red-800 ring-red-600/40',
  unavailable: 'bg-gray-100 text-gray-500 ring-gray-400/40',
};

const DOT: Record<SlotStatus, string> = {
  available: 'bg-available',
  busy: 'bg-busy',
  unavailable: 'bg-unavailable',
};

export function slotKey(date: string, time: string) {
  return `${date}|${time}`;
}

export function SlotChip({
  slot,
  selected,
  selecting,
  onTap,
  large,
}: {
  slot: Slot;
  selected: boolean;
  selecting: boolean;
  onTap: () => void;
  large?: boolean;
}) {
  const action = selecting
    ? selected
      ? 'Toque para desmarcar a seleção'
      : 'Toque para selecionar'
    : slot.status === 'available'
      ? 'Toque para marcar como ocupado'
      : 'Toque para marcar como disponível';
  return (
    <button
      type="button"
      onClick={onTap}
      aria-pressed={selecting ? selected : slot.status === 'busy'}
      aria-label={`${slot.time} — ${STATUS_TEXT[slot.status]}. ${action}`}
      data-status={slot.status}
      data-time={slot.time}
      className={cx(
        'focus-ring relative flex min-w-0 items-center justify-center gap-1.5 rounded-xl font-bold tabular-nums ring-1 transition hover:brightness-95 active:scale-[0.97]',
        large ? 'h-14 text-base' : 'h-11 text-[14px]',
        selected ? 'bg-selected/90 text-ink ring-2 ring-yellow-500' : CHIP[slot.status],
      )}
    >
      <span className={cx('h-2 w-2 shrink-0 rounded-full', selected ? 'bg-ink' : DOT[slot.status])} />
      <span className={cx(slot.status === 'busy' && !selected && 'line-through decoration-2')}>{slot.time}</span>
      {large && <span className="ml-1 text-xs font-semibold opacity-80">{STATUS_TEXT[slot.status]}</span>}
      {selected && <Check className="absolute top-0.5 right-0.5 h-3.5 w-3.5" />}
    </button>
  );
}

export function DayCard({
  day,
  selecting,
  selected,
  onTapSlot,
  onMenu,
  large,
  compactHeader,
}: {
  day: DayInfo;
  selecting: boolean;
  selected: Set<string>;
  onTapSlot: (slot: Slot) => void;
  onMenu?: () => void;
  large?: boolean;
  compactHeader?: boolean;
}) {
  const c = countStatuses([day]);
  const isToday = day.date === todayKey();
  return (
    // @container: as colunas dos horários seguem a largura do cartão, não a da tela (no painel estreito do
    // editor, num PC de 1024 px, seis colunas espremiam os horários para fora dos botões).
    <section className="card @container p-3.5" aria-label={`${weekdayName(day.date)}, ${formatDayMonth(day.date)}`}>
      <div className="mb-2.5 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-bold">
              {weekdayName(day.date)}
              <span className="ml-1.5 font-semibold text-gray-500">{formatDayMonth(day.date)}</span>
            </h3>
            {isToday && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">Hoje</span>}
            {day.custom && !day.dayOff && (
              <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                <Sparkles className="h-3 w-3" /> Especial
              </span>
            )}
          </div>
          {!compactHeader && day.working && (
            <p className="text-xs text-gray-500">
              <span className="font-semibold text-green-700">{c.available} livres</span> · {c.busy} ocupados
              {c.unavailable > 0 && ` · ${c.unavailable} indisponíveis`}
            </p>
          )}
        </div>
        {onMenu && (
          <button
            type="button"
            onClick={onMenu}
            aria-label={`Opções de ${weekdayName(day.date)}`}
            title={`Opções de ${weekdayName(day.date)}`}
            className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-black/5 hover:text-ink active:bg-black/10"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        )}
      </div>
      {day.dayOff ? (
        <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-3 text-sm text-gray-600">
          <Moon className="h-4 w-4" /> Folga marcada para este dia
        </div>
      ) : !day.working ? (
        <div className="rounded-xl bg-gray-50 px-3 py-3 text-sm text-gray-500">Sem atendimento neste dia</div>
      ) : (
        <div className={cx('grid gap-2', large ? 'grid-cols-2 @md:grid-cols-3' : 'grid-cols-4 @sm:grid-cols-6')}>
          {day.slots.map((s) => (
            <SlotChip
              key={s.time}
              slot={s}
              large={large}
              selecting={selecting}
              selected={selected.has(slotKey(day.date, s.time))}
              onTap={() => onTapSlot(s)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function Legend({ showSelected = false }: { showSelected?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-gray-600">
      {(['available', 'busy', 'unavailable'] as SlotStatus[]).map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={cx('h-2.5 w-2.5 rounded-full', DOT[s])} /> {STATUS_TEXT[s]}
        </span>
      ))}
      {showSelected && (
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-selected" /> Selecionado
        </span>
      )}
    </div>
  );
}
