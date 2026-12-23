import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ban,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Hand,
  MessageCircle,
  Moon,
  Redo2,
  Settings2,
  Sparkles,
  SquareDashedMousePointer,
  Undo2,
  X,
} from 'lucide-react';
import {
  type DateKey,
  WEEKDAY_MINI,
  addDays,
  addMonths,
  diffDays,
  formatDayMonth,
  formatHuman,
  formatPeriod,
  fromKey,
  rangeKeys,
  startOfMonth,
  startOfWeek,
  endOfMonth,
  todayKey,
  weekdayName,
  isDateKey,
} from '../lib/dates';
import { type DayInfo, type Slot, type SlotStatus, countStatuses, getDayInfo, getDays, scheduleFor } from '../lib/schedule';
import { useAgenda, useAgendaData } from '../store/agenda';
import { useSettings } from '../store/settings';
import { toast, useUi, type AgendaView } from '../store/ui';
import { DayCard, Legend, slotKey } from '../components/SlotGrid';
import { DayScheduleEditor } from '../components/DayScheduleEditor';
import { AvailabilityTextSheet } from '../components/AvailabilityTextSheet';
import { Button, Field, IconButton, Segmented, cx, inputClass } from '../ui/controls';
import { Sheet } from '../ui/Sheet';

export function AgendaPage() {
  const navigate = useNavigate();
  const data = useAgendaData();
  const view = useUi((s) => s.agendaView);
  const date = useUi((s) => s.agendaDate);
  const range = useUi((s) => s.agendaRange);
  const setUi = useUi((s) => s.set);
  const { toggleSlot, setSlots, setDayStatus, setDayOff, setCustomSchedule, undo, redo } = useAgenda.getState();
  const canUndo = useAgenda((s) => s.past.length > 0);
  const canRedo = useAgenda((s) => s.future.length > 0);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [menuDay, setMenuDay] = useState<DateKey | null>(null);
  const [customDay, setCustomDay] = useState<DateKey | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const tipSeen = useSettings((s) => s.seenTips.includes('agenda'));
  const markTipSeen = () => {
    const st = useSettings.getState();
    if (!st.seenTips.includes('agenda')) st.set({ seenTips: [...st.seenTips, 'agenda'] });
  };

  const days: DayInfo[] = useMemo(() => {
    let keys: DateKey[] = [];
    if (view === 'day') keys = [date];
    else if (view === 'week') {
      const s = startOfWeek(date);
      keys = rangeKeys(s, addDays(s, 6));
    } else if (view === 'range') keys = rangeKeys(range.start, range.end);
    return keys.map((k) => getDayInfo(data, k));
  }, [data, view, date, range]);

  const shift = (dir: 1 | -1) => {
    if (view === 'day') setUi({ agendaDate: addDays(date, dir) });
    if (view === 'week') setUi({ agendaDate: addDays(date, 7 * dir) });
    if (view === 'month') setUi({ agendaDate: addMonths(startOfMonth(date), dir) });
  };

  const headerLabel =
    view === 'day'
      ? formatHuman(date, true)
      : view === 'week'
        ? formatPeriod(startOfWeek(date), addDays(startOfWeek(date), 6), 'extenso', true)
        : view === 'month'
          ? formatPeriod(startOfMonth(date), endOfMonth(date), 'mes', true)
          : formatPeriod(range.start, range.end, 'extenso', true);

  const onTapSlot = (day: DayInfo, slot: Slot) => {
    if (selecting) {
      const k = slotKey(day.date, slot.time);
      const next = new Set(selected);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      setSelected(next);
    } else {
      toggleSlot(day.date, slot.time);
      if (!tipSeen) markTipSeen();
    }
  };

  const applyBatch = (status: SlotStatus) => {
    const refs = Array.from(selected).map((k) => {
      const [d, time] = k.split('|');
      return { date: d, time };
    });
    setSlots(refs, status);
    toast(`${refs.length} horário${refs.length === 1 ? '' : 's'} marcado${refs.length === 1 ? '' : 's'} como ${status === 'available' ? 'disponível' : status === 'busy' ? 'ocupado' : 'indisponível'}`, 'success', {
      label: 'Desfazer',
      run: () => useAgenda.getState().undo(),
    });
    setSelected(new Set());
  };

  // Período mostrado na tela (no mês, o mês inteiro): é o que vai no "Enviar em texto".
  const shownRange =
    view === 'day'
      ? { start: date, end: date }
      : view === 'week'
        ? { start: startOfWeek(date), end: addDays(startOfWeek(date), 6) }
        : view === 'month'
          ? { start: startOfMonth(date), end: endOfMonth(date) }
          : range;
  const textDays = useMemo(
    () => (!textOpen ? [] : view === 'month' ? getDays(data, shownRange.start, shownRange.end) : days),
    [textOpen, view, data, shownRange.start, shownRange.end, days],
  );

  const visibleCounts = countStatuses(days);
  const today = todayKey();
  const showsToday =
    view === 'day'
      ? date === today
      : view === 'week'
        ? startOfWeek(date) === startOfWeek(today)
        : view === 'month'
          ? startOfMonth(date) === startOfMonth(today)
          : true;
  const menuInfo = menuDay ? getDayInfo(data, menuDay) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4">
      <Segmented<AgendaView>
        ariaLabel="Visualização"
        value={view}
        onChange={(v) => {
          setUi({ agendaView: v });
          if (v === 'range' && diffDays(range.start, range.end) < 1) {
            setUi({ agendaRange: { start: date, end: addDays(date, 9) } });
          }
        }}
        options={[
          { value: 'day', label: 'Dia' },
          { value: 'week', label: 'Semana' },
          { value: 'month', label: 'Mês' },
          { value: 'range', label: 'Período' },
        ]}
      />

      {view !== 'range' ? (
        <div className="mt-3 flex items-center gap-1">
          <IconButton label="Anterior" onClick={() => shift(-1)}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[15px] font-bold first-letter:uppercase">{headerLabel}</p>
            {!showsToday && (
              <button
                type="button"
                onClick={() => setUi({ agendaDate: todayKey() })}
                className="focus-ring mt-0.5 inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 active:bg-brand-50"
              >
                Voltar para hoje
              </button>
            )}
          </div>
          <IconButton label="Próximo" onClick={() => shift(1)}>
            <ChevronRight className="h-5 w-5" />
          </IconButton>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Field label="De">
            <input
              type="date"
              className={inputClass}
              value={range.start}
              onChange={(e) => {
                const v = e.target.value;
                if (!isDateKey(v)) return;
                const end = range.end < v ? v : diffDays(v, range.end) > 62 ? addDays(v, 62) : range.end;
                setUi({ agendaRange: { start: v, end } });
              }}
            />
          </Field>
          <Field label="Até">
            <input
              type="date"
              className={inputClass}
              value={range.end}
              min={range.start}
              onChange={(e) => {
                const v = e.target.value;
                if (!isDateKey(v) || v < range.start) return;
                setUi({ agendaRange: { start: range.start, end: diffDays(range.start, v) > 62 ? addDays(range.start, 62) : v } });
              }}
            />
          </Field>
        </div>
      )}

      <div className="mt-2 flex items-center gap-1.5">
        <Button
          size="sm"
          variant={selecting ? 'primary' : 'secondary'}
          icon={selecting ? <X className="h-4 w-4" /> : <SquareDashedMousePointer className="h-4 w-4" />}
          onClick={() => {
            setSelecting(!selecting);
            setSelected(new Set());
          }}
        >
          {selecting ? 'Concluir' : 'Selecionar vários'}
        </Button>
        <div className="ml-auto flex items-center">
          <IconButton label="Desfazer" disabled={!canUndo} onClick={undo}>
            <Undo2 className="h-5 w-5" />
          </IconButton>
          <IconButton label="Refazer" disabled={!canRedo} onClick={redo}>
            <Redo2 className="h-5 w-5" />
          </IconButton>
          <IconButton label="Configurar horários" onClick={() => navigate('/agenda/horarios')}>
            <Settings2 className="h-5 w-5" />
          </IconButton>
        </div>
      </div>

      <div className="mt-2 mb-3 flex flex-wrap items-center justify-between gap-2">
        <Legend showSelected={selecting} />
        <div className="ml-auto flex items-center gap-2">
          {view !== 'month' && (
            <p className="text-xs font-semibold text-gray-500">
              {visibleCounts.available} livres · {visibleCounts.busy} ocupados
            </p>
          )}
          {!selecting && (
            <button
              type="button"
              onClick={() => setTextOpen(true)}
              className="focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 text-xs font-bold text-brand-700 ring-1 ring-brand-100 hover:bg-brand-100 active:bg-brand-100"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Enviar em texto
            </button>
          )}
        </div>
      </div>

      {!selecting && !tipSeen && view !== 'month' && (
        <div role="note" className="mb-3 flex items-start gap-2.5 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-950 ring-1 ring-brand-100">
          <Hand className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-600" />
          <p className="min-w-0 flex-1 leading-snug">
            Toque em um horário para marcá-lo como <b>ocupado</b>. Toque de novo para liberar.
          </p>
          <button type="button" onClick={markTipSeen} className="focus-ring -my-1 h-8 shrink-0 rounded-lg px-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100 active:bg-brand-100">
            Entendi
          </button>
        </div>
      )}

      {selecting && (
        <p className="mb-3 rounded-xl bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
          Toque nos horários para selecioná-los (amarelo) e escolha a ação abaixo.
        </p>
      )}

      {view === 'month' ? (
        <MonthGrid
          date={date}
          onPick={(d) => setUi({ agendaDate: d, agendaView: 'day' })}
        />
      ) : (
        <div className="space-y-3">
          {days.map((d) => (
            <DayCard
              key={d.date}
              day={d}
              large={view === 'day'}
              selecting={selecting}
              selected={selected}
              onTapSlot={(s) => onTapSlot(d, s)}
              onMenu={() => setMenuDay(d.date)}
            />
          ))}
        </div>
      )}

      {/* espaço para a barra de ações não cobrir o último dia */}
      {selecting && <div aria-hidden className="h-36 lg:h-24" />}

      {/* Barra de ações em lote */}
      {selecting && (
        <div className="fixed inset-x-0 bottom-[88px] z-30 px-3 lg:bottom-6 lg:left-64">
          <div className="animate-pop mx-auto max-w-2xl rounded-2xl bg-ink p-2 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 pl-2" aria-live="polite">
              <span className="truncate text-sm font-bold">
                {selected.size === 0
                  ? 'Toque nos horários'
                  : `${selected.size} horário${selected.size === 1 ? '' : 's'} selecionado${selected.size === 1 ? '' : 's'}`}
              </span>
              <button
                type="button"
                aria-label="Limpar seleção"
                disabled={!selected.size}
                onClick={() => setSelected(new Set())}
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 active:bg-white/10 disabled:opacity-40"
              >
                <X className="h-4 w-4" /> Limpar
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <BatchButton disabled={!selected.size} onClick={() => applyBatch('busy')} icon={<CircleX className="h-5 w-5 text-red-400" />}>
                Ocupado
              </BatchButton>
              <BatchButton disabled={!selected.size} onClick={() => applyBatch('available')} icon={<CircleCheck className="h-5 w-5 text-green-400" />}>
                Disponível
              </BatchButton>
              <BatchButton disabled={!selected.size} onClick={() => applyBatch('unavailable')} icon={<Ban className="h-5 w-5 text-gray-300" />}>
                Indisponível
              </BatchButton>
            </div>
          </div>
        </div>
      )}

      <AvailabilityTextSheet open={textOpen} onClose={() => setTextOpen(false)} days={textDays} start={shownRange.start} end={shownRange.end} />

      {/* Ações do dia */}
      <Sheet open={!!menuInfo} onClose={() => setMenuDay(null)} title={menuInfo ? `${weekdayName(menuInfo.date)}, ${formatDayMonth(menuInfo.date)}` : ''}>
        {menuInfo && (
          <div className="grid gap-2 pb-2">
            {selecting && menuInfo.working && (
              <MenuItem
                icon={<CheckSquare className="h-5 w-5 text-yellow-600" />}
                label="Selecionar todos os horários do dia"
                onClick={() => {
                  const next = new Set(selected);
                  menuInfo.slots.forEach((s) => next.add(slotKey(menuInfo.date, s.time)));
                  setSelected(next);
                  setMenuDay(null);
                }}
              />
            )}
            {menuInfo.working && (
              <>
                <MenuItem
                  icon={<CircleCheck className="h-5 w-5 text-green-600" />}
                  label="Liberar o dia inteiro"
                  hint="Todos os horários ficam disponíveis"
                  onClick={() => {
                    setDayStatus(menuInfo.date, 'available');
                    setMenuDay(null);
                  }}
                />
                <MenuItem
                  icon={<CircleX className="h-5 w-5 text-red-600" />}
                  label="Ocupar o dia inteiro"
                  onClick={() => {
                    setDayStatus(menuInfo.date, 'busy');
                    setMenuDay(null);
                  }}
                />
                <MenuItem
                  icon={<Ban className="h-5 w-5 text-gray-500" />}
                  label="Marcar o dia como indisponível"
                  onClick={() => {
                    setDayStatus(menuInfo.date, 'unavailable');
                    setMenuDay(null);
                  }}
                />
              </>
            )}
            <MenuItem
              icon={<Moon className="h-5 w-5 text-indigo-600" />}
              label={menuInfo.dayOff ? 'Remover folga' : 'Marcar como folga'}
              hint={menuInfo.dayOff ? 'Volta a usar os horários deste dia' : 'O dia não aparece nos Stories'}
              onClick={() => {
                setDayOff(menuInfo.date, !menuInfo.dayOff);
                setMenuDay(null);
              }}
            />
            <MenuItem
              icon={<CalendarClock className="h-5 w-5 text-brand-600" />}
              label={menuInfo.custom ? 'Editar horário especial' : 'Horário especial neste dia'}
              hint="Muda os horários só desta data"
              onClick={() => {
                setCustomDay(menuInfo.date);
                setMenuDay(null);
              }}
            />
            {menuInfo.custom && (
              <MenuItem
                icon={<Sparkles className="h-5 w-5 text-amber-600" />}
                label="Voltar à rotina semanal"
                onClick={() => {
                  setCustomSchedule(menuInfo.date, null);
                  setMenuDay(null);
                }}
              />
            )}
          </div>
        )}
      </Sheet>

      <CustomDaySheet date={customDay} onClose={() => setCustomDay(null)} />
    </div>
  );
}

function BatchButton({ children, icon, onClick, disabled }: { children: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 px-1 text-xs font-semibold hover:bg-white/20 active:bg-white/20 disabled:opacity-40"
    >
      {icon}
      {children}
    </button>
  );
}

function MenuItem({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex min-h-14 items-center gap-3 rounded-2xl bg-gray-50 px-4 py-2.5 text-left hover:bg-gray-100 active:bg-gray-100"
    >
      {icon}
      <span>
        <span className="block text-[15px] font-semibold">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
    </button>
  );
}

function CustomDaySheet({ date, onClose }: { date: DateKey | null; onClose: () => void }) {
  const data = useAgendaData();
  const [draft, setDraft] = useState<ReturnType<typeof scheduleFor>['schedule'] | null>(null);
  const current = date ? scheduleFor(data, date).schedule : null;
  const value = draft ?? current;
  return (
    <Sheet
      open={!!date}
      onClose={() => {
        setDraft(null);
        onClose();
      }}
      title={date ? `Horário especial — ${formatDayMonth(date)}` : ''}
      footer={
        <Button
          variant="primary"
          block
          onClick={() => {
            if (date && value) useAgenda.getState().setCustomSchedule(date, value);
            toast('Horário especial salvo', 'success');
            setDraft(null);
            onClose();
          }}
        >
          Salvar horário deste dia
        </Button>
      }
    >
      {date && value && (
        <>
          <p className="mb-3 text-sm text-gray-600">
            Vale somente para {formatHuman(date, true)}. A rotina semanal continua igual.
          </p>
          <DayScheduleEditor value={value} onChange={setDraft} dayLabel={weekdayName(date)} />
        </>
      )}
    </Sheet>
  );
}

function MonthGrid({ date, onPick }: { date: DateKey; onPick: (d: DateKey) => void }) {
  const data = useAgendaData();
  const first = startOfMonth(date);
  const last = endOfMonth(date);
  const gridStart = startOfWeek(first);
  const cells = rangeKeys(gridStart, addDays(startOfWeek(last), 6));
  const today = todayKey();
  return (
    <div className="card p-2">
      <div className="grid grid-cols-7 text-center text-[11px] font-bold text-gray-500">
        {[1, 2, 3, 4, 5, 6, 0].map((w) => (
          <div key={w} className="py-1.5">
            {WEEKDAY_MINI[w]}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((k) => {
          const inMonth = k >= first && k <= last;
          const info = getDayInfo(data, k);
          const c = countStatuses([info]);
          const ratio = c.total ? c.available / c.total : 0;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onPick(k)}
              aria-label={`${formatHuman(k)}: ${info.working ? `${c.available} livres de ${c.total}` : 'sem atendimento'}`}
              className={cx(
                'focus-ring flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition active:scale-95',
                inMonth ? 'bg-gray-50' : 'opacity-35',
                k === today && 'ring-2 ring-brand-500',
              )}
            >
              <span className="font-bold tabular-nums">{fromKey(k).getDate()}</span>
              {info.dayOff ? (
                <Moon className="mt-0.5 h-3 w-3 text-indigo-500" />
              ) : info.working ? (
                <span className="mt-1 flex h-1.5 w-7 overflow-hidden rounded-full bg-red-400/80">
                  <span className="h-full bg-available" style={{ width: `${ratio * 100}%` }} />
                </span>
              ) : (
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-gray-300" />
              )}
              {info.working && <span className="mt-0.5 text-[10px] font-semibold text-gray-500 tabular-nums">{c.available}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-xs text-gray-500">
        Barra verde = horários livres. Toque em um dia para marcar os horários.
      </p>
    </div>
  );
}
