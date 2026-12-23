/**
 * Horários livres em texto: para mandar no WhatsApp ou usar como legenda do Story.
 * Módulo puro — recebe os dias já calculados da agenda.
 */
import { type DateKey, formatDayMonth, formatPeriod, todayKey, weekdayName } from './dates';
import type { DayInfo } from './schedule';
import { type Brand, formatInstagram, formatWhatsapp } from './brand';

export interface AvailabilityTextInput {
  days: DayInfo[];
  start: DateKey;
  end: DateKey;
  brand: Brand;
  /** Referência de "agora": dias e horários que já passaram não entram. */
  now?: Date;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "Segunda", "Sábado"... (sem o "-feira", mais curto para mensagem). */
function dayName(date: DateKey): string {
  return weekdayName(date).replace(/-feira$/i, '');
}

/** Horários livres de um dia que ainda não passaram. */
function upcomingFree(d: DayInfo, now: Date): string[] {
  const today = todayKey(now);
  if (!d.working || d.date < today) return [];
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return d.slots.filter((s) => s.status === 'available' && (d.date > today || s.time > clock)).map((s) => s.time);
}

export function availabilityText({ days, start, end, brand, now = new Date() }: AvailabilityTextInput): string {
  const period = start === end ? `${weekdayName(start)}, ${formatDayMonth(start)}` : formatPeriod(start, end, 'extenso', false);

  const lines: string[] = [];
  const name = brand.companyName.trim() || brand.professionalName.trim();
  if (name) lines.push(`✨ ${name}`);
  lines.push(`📅 Horários disponíveis · ${period}`, '');

  let any = false;
  for (const d of days) {
    const free = upcomingFree(d, now);
    if (!free.length) continue;
    any = true;
    lines.push(`• ${dayName(d.date)}, ${formatDayMonth(d.date)}: ${free.join(', ')}`);
  }
  if (!any) lines.push('Todos os horários deste período já estão preenchidos.');

  const contact: string[] = [];
  if (brand.whatsapp.trim()) contact.push(`📲 Agende pelo WhatsApp: ${formatWhatsapp(brand.whatsapp)}`);
  if (brand.instagram.trim()) contact.push(`📸 ${formatInstagram(brand.instagram)}`);
  if (brand.address.trim()) contact.push(`📍 ${brand.address.trim()}`);
  if (contact.length) lines.push('', ...contact);
  return lines.join('\n');
}

/** Quantos horários livres (ainda por vir) o texto lista. */
export function countUpcomingFree(days: DayInfo[], now = new Date()): number {
  return days.reduce((n, d) => n + upcomingFree(d, now).length, 0);
}

/** Link que abre o WhatsApp com a mensagem pronta (a pessoa escolhe o contato). */
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
