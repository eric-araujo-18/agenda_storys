/**
 * Agenda — fonte única de dados de horários. O editor de Stories apenas lê
 * estes dados; nunca mantém uma cópia própria.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { DateKey } from '../lib/dates';
import {
  type AgendaData,
  type DaySchedule,
  type SlotStatus,
  defaultWeekly,
  getDayInfo,
  nextStatusOnTap,
} from '../lib/schedule';
import { deepClone } from '../lib/id';
import { kvStorage } from './db';

type Snapshot = Pick<AgendaData, 'weekly' | 'overrides' | 'statuses'>;

export interface SlotRef {
  date: DateKey;
  time: string;
}

interface AgendaStore extends AgendaData {
  past: Snapshot[];
  future: Snapshot[];
  setWeekday: (weekday: number, schedule: DaySchedule) => void;
  copyWeekday: (from: number, to: number[]) => void;
  setDayOff: (date: DateKey, off: boolean) => void;
  setCustomSchedule: (date: DateKey, schedule: DaySchedule | null) => void;
  toggleSlot: (date: DateKey, time: string) => void;
  setSlots: (slots: SlotRef[], status: SlotStatus) => void;
  setDayStatus: (date: DateKey, status: SlotStatus) => void;
  undo: () => void;
  redo: () => void;
  replaceAll: (data: AgendaData) => void;
}

const LIMIT = 60;

function snapshot(s: AgendaData): Snapshot {
  return { weekly: s.weekly, overrides: s.overrides, statuses: s.statuses };
}

function applyStatus(
  statuses: AgendaData['statuses'],
  date: DateKey,
  time: string,
  status: SlotStatus,
): AgendaData['statuses'] {
  const day = { ...(statuses[date] ?? {}) };
  if (status === 'available') delete day[time];
  else day[time] = status;
  const next = { ...statuses };
  if (Object.keys(day).length) next[date] = day;
  else delete next[date];
  return next;
}

export const useAgenda = create<AgendaStore>()(
  persist(
    (set, get) => {
      /** Registra o estado atual para permitir desfazer. */
      const commit = (patch: Partial<AgendaData>) => {
        const s = get();
        set({
          ...patch,
          past: [...s.past.slice(-LIMIT + 1), snapshot(s)],
          future: [],
        });
      };
      return {
        weekly: defaultWeekly(),
        overrides: {},
        statuses: {},
        past: [],
        future: [],

        setWeekday: (weekday, schedule) => {
          const weekly = get().weekly.slice();
          weekly[weekday] = deepClone(schedule);
          commit({ weekly });
        },

        copyWeekday: (from, to) => {
          const weekly = get().weekly.slice();
          for (const t of to) if (t !== from) weekly[t] = deepClone(weekly[from]);
          commit({ weekly });
        },

        setDayOff: (date, off) => {
          const overrides = { ...get().overrides };
          const cur = { ...(overrides[date] ?? {}) };
          if (off) cur.off = true;
          else delete cur.off;
          if (Object.keys(cur).length) overrides[date] = cur;
          else delete overrides[date];
          commit({ overrides });
        },

        setCustomSchedule: (date, schedule) => {
          const overrides = { ...get().overrides };
          const cur = { ...(overrides[date] ?? {}) };
          if (schedule) cur.schedule = deepClone(schedule);
          else delete cur.schedule;
          if (Object.keys(cur).length) overrides[date] = cur;
          else delete overrides[date];
          commit({ overrides });
        },

        toggleSlot: (date, time) => {
          const s = get();
          const current = s.statuses[date]?.[time] ?? 'available';
          commit({ statuses: applyStatus(s.statuses, date, time, nextStatusOnTap(current)) });
        },

        setSlots: (slots, status) => {
          let statuses = get().statuses;
          for (const r of slots) statuses = applyStatus(statuses, r.date, r.time, status);
          commit({ statuses });
        },

        setDayStatus: (date, status) => {
          const s = get();
          const info = getDayInfo(s, date);
          let statuses = s.statuses;
          if (status === 'available') {
            statuses = { ...statuses };
            delete statuses[date];
          } else {
            for (const slot of info.slots) statuses = applyStatus(statuses, date, slot.time, status);
          }
          commit({ statuses });
        },

        undo: () => {
          const s = get();
          const prev = s.past[s.past.length - 1];
          if (!prev) return;
          set({ ...prev, past: s.past.slice(0, -1), future: [snapshot(s), ...s.future].slice(0, LIMIT) });
        },

        redo: () => {
          const s = get();
          const next = s.future[0];
          if (!next) return;
          set({ ...next, future: s.future.slice(1), past: [...s.past, snapshot(s)].slice(-LIMIT) });
        },

        replaceAll: (data) => set({ ...data, past: [], future: [] }),
      };
    },
    {
      name: 'agenda',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ weekly: s.weekly, overrides: s.overrides, statuses: s.statuses }),
    },
  ),
);

/** Dados da agenda (referência estável enquanto nada muda). */
export function useAgendaData(): AgendaData {
  return useAgenda(useShallow((s) => ({ weekly: s.weekly, overrides: s.overrides, statuses: s.statuses })));
}

export function getAgendaData(): AgendaData {
  const s = useAgenda.getState();
  return { weekly: s.weekly, overrides: s.overrides, statuses: s.statuses };
}
