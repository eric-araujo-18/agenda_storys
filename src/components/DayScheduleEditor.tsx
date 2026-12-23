import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import {
  type DaySchedule,
  DURATION_OPTIONS,
  GAP_OPTIONS,
  generateSlots,
  validateSchedule,
} from '../lib/schedule';
import { Button, Field, Toggle, inputClass, mx } from '../ui/controls';

function TimeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      step={300}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className={mx(inputClass, 'h-11 min-w-0 flex-1 px-2 text-center tabular-nums')}
    />
  );
}

export function DayScheduleEditor({
  value,
  onChange,
  dayLabel,
}: {
  value: DaySchedule;
  onChange: (v: DaySchedule) => void;
  dayLabel: string;
}) {
  const problems = validateSchedule(value);
  const slots = generateSlots(value);
  const set = (patch: Partial<DaySchedule>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <Toggle
        checked={value.enabled}
        onChange={(enabled) => set({ enabled, periods: enabled && value.periods.length === 0 ? [{ start: '08:00', end: '12:00' }] : value.periods })}
        label={`Dia de atendimento (${dayLabel.toLowerCase()})`}
        description={value.enabled ? `${slots.length} horário${slots.length === 1 ? '' : 's'} gerado${slots.length === 1 ? '' : 's'}` : 'Dia sem atendimento'}
      />
      {value.enabled && (
        <>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Períodos de trabalho</p>
            <div className="space-y-2">
              {value.periods.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <TimeInput
                    label={`Início do período ${i + 1}`}
                    value={p.start}
                    onChange={(start) => set({ periods: value.periods.map((x, j) => (j === i ? { ...x, start } : x)) })}
                  />
                  <span className="text-sm text-gray-500">às</span>
                  <TimeInput
                    label={`Fim do período ${i + 1}`}
                    value={p.end}
                    onChange={(end) => set({ periods: value.periods.map((x, j) => (j === i ? { ...x, end } : x)) })}
                  />
                  <button
                    type="button"
                    aria-label={`Remover período ${i + 1}`}
                    disabled={value.periods.length <= 1}
                    onClick={() => set({ periods: value.periods.filter((_, j) => j !== i) })}
                    className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-500 hover:bg-black/5 active:bg-black/5 disabled:opacity-30"
                  >
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="soft"
              className="mt-2"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                const last = value.periods[value.periods.length - 1];
                set({ periods: [...value.periods, { start: last ? last.end : '14:00', end: '18:00' }] });
              }}
            >
              Adicionar período
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Duração">
              <select className={inputClass} value={value.duration} onChange={(e) => set({ duration: Number(e.target.value) })}>
                {Array.from(new Set([...DURATION_OPTIONS, value.duration]))
                  .sort((a, b) => a - b)
                  .map((d) => (
                    <option key={d} value={d}>
                      {d < 60 ? `${d} min` : d % 60 === 0 ? `${d / 60} h` : `${Math.floor(d / 60)} h ${d % 60} min`}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Intervalo">
              <select className={inputClass} value={value.gap} onChange={(e) => set({ gap: Number(e.target.value) })}>
                {Array.from(new Set([...GAP_OPTIONS, value.gap]))
                  .sort((a, b) => a - b)
                  .map((d) => (
                    <option key={d} value={d}>
                      {d === 0 ? 'Sem intervalo' : `${d} min`}
                    </option>
                  ))}
              </select>
            </Field>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Pausas (almoço, café…)</p>
            <div className="space-y-2">
              {value.pauses.map((p, i) => (
                <div key={i} className="rounded-xl bg-gray-50 p-2 ring-1 ring-black/5">
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`Nome da pausa ${i + 1}`}
                      value={p.label}
                      placeholder="Pausa"
                      onChange={(e) => set({ pauses: value.pauses.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
                      className={mx(inputClass, 'h-11 min-w-0 flex-1')}
                    />
                    <button
                      type="button"
                      aria-label={`Remover pausa ${i + 1}`}
                      onClick={() => set({ pauses: value.pauses.filter((_, j) => j !== i) })}
                      className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-gray-500 hover:bg-black/5 active:bg-black/5"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 pr-[52px]">
                    <TimeInput
                      label={`Início da pausa ${i + 1}`}
                      value={p.start}
                      onChange={(start) => set({ pauses: value.pauses.map((x, j) => (j === i ? { ...x, start } : x)) })}
                    />
                    <span className="text-sm text-gray-500">às</span>
                    <TimeInput
                      label={`Fim da pausa ${i + 1}`}
                      value={p.end}
                      onChange={(end) => set({ pauses: value.pauses.map((x, j) => (j === i ? { ...x, end } : x)) })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="soft"
              className="mt-2"
              icon={<Plus className="h-4 w-4" />}
              onClick={() =>
                set({
                  pauses: [
                    ...value.pauses,
                    value.pauses.length === 0
                      ? { start: '12:00', end: '13:00', label: 'Almoço' }
                      : { start: '15:00', end: '15:15', label: 'Pausa' },
                  ],
                })
              }
            >
              Adicionar pausa
            </Button>
          </div>

          {problems.length > 0 && (
            <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
              {problems.map((p, i) => (
                <p key={i} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {p.message}
                </p>
              ))}
            </div>
          )}

          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-gray-600">Horários gerados</p>
            {slots.length ? (
              <div className="flex flex-wrap gap-1.5">
                {slots.map((s) => (
                  <span key={s.start} className="rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800 tabular-nums ring-1 ring-green-600/30">
                    {s.start}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">Nenhum horário com esta configuração.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
