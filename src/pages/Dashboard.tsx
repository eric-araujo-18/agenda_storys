import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCog, ChevronRight, Download, Palette, Plus, Sparkles, Star } from 'lucide-react';
import { addDays, formatDayMonth, formatHuman, todayKey, weekdayName } from '../lib/dates';
import { THEME_LABELS, defaultStoryPeriod, suggestThemes } from '../lib/periods';
import { countStatuses, getDayInfo, getDays } from '../lib/schedule';
import { useAgendaData } from '../store/agenda';
import { sortedProjects, useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { findTemplate } from '../templates/builtin';
import { StoryThumb } from '../components/Thumb';
import { TemplateCard, TemplatePreviewSheet } from '../components/TemplatePreview';
import { createStory } from '../components/storyActions';
import { Button, SectionTitle, cx, inputClass } from '../ui/controls';
import { DEFAULT_DISPLAY } from '../engine/types';
import { timeAgo } from './Projects';

function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const agenda = useAgendaData();
  const userName = useSettings((s) => s.userName);
  const favorites = useSettings((s) => s.favorites);
  const userTemplates = useSettings((s) => s.userTemplates);
  const setSettings = useSettings((s) => s.set);
  const projects = useProjects((s) => s.projects);
  const thumbs = useProjects((s) => s.thumbs);
  const loadThumb = useProjects((s) => s.loadThumb);
  const installEvent = useUi((s) => s.installEvent);
  const [nameDraft, setNameDraft] = useState('');
  const [preview, setPreview] = useState<{ id: string; name: string } | null>(null);

  const today = todayKey();
  const next7 = useMemo(() => getDays(agenda, today, addDays(today, 6)), [agenda, today]);
  const counts = countStatuses(next7);
  const workDays = next7.filter((d) => d.working).length;
  const upcoming = useMemo(() => {
    const out = [];
    for (let i = 0; i < 21 && out.length < 7; i++) {
      const d = getDayInfo(agenda, addDays(today, i));
      if (d.working) out.push(d);
    }
    return out;
  }, [agenda, today]);
  const recent = useMemo(() => sortedProjects(projects).slice(0, 8), [projects]);
  const exported = recent.filter((p) => p.lastExportAt);
  const suggestions = useMemo(() => suggestThemes(today).slice(0, 3), [today]);
  const period = useMemo(() => defaultStoryPeriod(today), [today]);
  const favList = favorites
    .map((id) => {
      const t = findTemplate(id);
      if (t) return { id, name: t.name };
      const u = userTemplates.find((x) => x.id === id);
      return u ? { id, name: u.name } : null;
    })
    .filter((x): x is { id: string; name: string } => !!x);

  useEffect(() => {
    exported.forEach((p) => void loadThumb(p.id));
  }, [exported, loadThumb]);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-6">
      <div className="mb-4">
        <p className="text-sm font-medium text-gray-500 first-letter:uppercase">{formatHuman(today)}</p>
        <h2 className="text-2xl font-extrabold tracking-tight">
          {greeting()}
          {userName ? `, ${userName}` : ''}! 👋
        </h2>
        {!userName && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameDraft.trim()) setSettings({ userName: nameDraft.trim(), onboarded: true });
            }}
          >
            <input
              aria-label="Seu nome"
              placeholder="Como podemos te chamar?"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className={`${inputClass} h-11`}
            />
            <Button type="submit" variant="soft" disabled={!nameDraft.trim()}>
              Salvar
            </Button>
          </form>
        )}
      </div>

      <button
        type="button"
        onClick={() => navigate('/criar')}
        className="gradient-brand focus-ring group relative flex w-full items-center gap-4 overflow-hidden rounded-3xl p-5 text-left text-white shadow-[0_18px_40px_-16px_rgba(124,58,237,0.8)]"
      >
        <span className="absolute -top-10 -right-8 h-40 w-40 rounded-full bg-white/10" />
        <span className="absolute -right-2 -bottom-16 h-32 w-32 rounded-full bg-white/10" />
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
          <Plus className="h-8 w-8" strokeWidth={2.5} />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block text-xl font-extrabold">Criar novo Story</span>
          <span className="block text-sm text-white/85">Período, modelo e pronto para compartilhar</span>
        </span>
        <ArrowRight className="relative h-6 w-6 transition group-active:translate-x-1" />
      </button>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle
            action={
              <button type="button" onClick={() => navigate('/agenda')} className="text-sm font-semibold text-brand-700">
                Abrir agenda
              </button>
            }
          >
            Próximos 7 dias
          </SectionTitle>
          <div className="grid grid-cols-3 gap-2.5">
            <Stat value={counts.available} label="disponíveis" tone="green" />
            <Stat value={counts.busy} label="ocupados" tone="red" />
            <Stat value={workDays} label="dias de atendimento" tone="violet" />
          </div>
          <div className="card mt-3 divide-y divide-black/5">
            {upcoming.length === 0 && (
              <p className="p-4 text-sm text-gray-500">Nenhum dia de atendimento configurado nas próximas semanas.</p>
            )}
            {upcoming.map((d) => {
              const c = countStatuses([d]);
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => {
                    useUi.getState().set({ agendaView: 'day', agendaDate: d.date });
                    navigate('/agenda');
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-gray-50"
                >
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <span className="text-[10px] font-bold uppercase">{weekdayName(d.date, 'short')}</span>
                    <span className="text-[15px] leading-none font-extrabold">{formatDayMonth(d.date).slice(0, 2)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">
                      {d.date === today ? 'Hoje' : weekdayName(d.date)}{' '}
                      <span className="font-normal text-gray-500">{formatDayMonth(d.date)}</span>
                    </span>
                    <span className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-red-200">
                      <span className="bg-available" style={{ width: `${c.total ? (c.available / c.total) * 100 : 0}%` }} />
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    <span className="block font-bold text-green-700">{c.available} livres</span>
                    <span className="block text-xs text-gray-500">{c.busy} ocupados</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-gray-400" />
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-6">
          {suggestions.length > 0 && (
            <div>
              <SectionTitle>Sugestões para a época</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s.theme}
                    type="button"
                    onClick={() => navigate('/modelos')}
                    className="flex items-center gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-left ring-1 ring-amber-200 active:bg-amber-100"
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    <span>
                      <span className="block text-sm font-bold text-amber-950">{THEME_LABELS[s.theme]}</span>
                      <span className="block text-xs text-amber-800">{s.reason}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <SectionTitle
              action={
                recent.length > 0 && (
                  <button type="button" onClick={() => navigate('/projetos')} className="text-sm font-semibold text-brand-700">
                    Ver todos
                  </button>
                )
              }
            >
              Últimas artes criadas
            </SectionTitle>
            {recent.length === 0 ? (
              <p className="card p-4 text-sm text-gray-500">Suas artes aparecerão aqui depois que você criar o primeiro Story.</p>
            ) : (
              <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {recent.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/editor/${p.id}`)}
                    className="focus-ring w-28 shrink-0 text-left"
                    aria-label={`Abrir ${p.name}`}
                  >
                    {p.lastExportAt && thumbs[p.id] ? (
                      <img src={thumbs[p.id]} alt={p.name} className="aspect-[9/16] w-full rounded-2xl object-cover shadow-sm ring-1 ring-black/5" />
                    ) : (
                      <StoryThumb project={p} alt={p.name} className="rounded-2xl shadow-sm ring-1 ring-black/5" />
                    )}
                    <span className="mt-1 block truncate text-xs font-semibold">{p.name}</span>
                    <span className="block text-[11px] text-gray-500">
                      {p.lastExportAt ? (
                        <>
                          <Download className="-mt-0.5 inline h-3 w-3" /> {timeAgo(p.lastExportAt)}
                        </>
                      ) : (
                        `Editado ${timeAgo(p.updatedAt)}`
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <SectionTitle
              action={
                <button type="button" onClick={() => navigate('/modelos')} className="text-sm font-semibold text-brand-700">
                  Ver modelos
                </button>
              }
            >
              Modelos favoritos
            </SectionTitle>
            {favList.length === 0 ? (
              <p className="card flex items-center gap-2 p-4 text-sm text-gray-500">
                <Star className="h-4 w-4 text-amber-500" /> Toque na estrela de um modelo para guardá-lo aqui.
              </p>
            ) : (
              <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {favList.map((f) => (
                  <div key={f.id} className="w-28 shrink-0">
                    <TemplateCard id={f.id} name={f.name} period={period} onOpen={() => setPreview(f)} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Shortcut icon={<CalendarCog className="h-5 w-5" />} label="Configurar horários" onClick={() => navigate('/agenda/horarios')} />
        <Shortcut icon={<Palette className="h-5 w-5" />} label="Identidade visual" onClick={() => navigate('/identidade')} />
        {installEvent && (
          <Shortcut
            icon={<Download className="h-5 w-5" />}
            label="Instalar aplicativo"
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              useUi.getState().set({ installEvent: null });
            }}
          />
        )}
      </div>

      <TemplatePreviewSheet
        template={preview}
        period={period}
        onClose={() => setPreview(null)}
        onUse={async (id) => {
          const tpl = findTemplate(id);
          const ut = userTemplates.find((u) => u.id === id);
          const p = await createStory(tpl ? { template: tpl } : { user: ut! }, period, DEFAULT_DISPLAY);
          navigate(`/editor/${p.id}`);
        }}
      />
    </div>
  );
}

function Stat({ value, label, tone }: { value: number; label: string; tone: 'green' | 'red' | 'violet' }) {
  return (
    <div
      className={cx(
        'rounded-2xl p-3 ring-1',
        tone === 'green' && 'bg-green-50 text-green-900 ring-green-200',
        tone === 'red' && 'bg-red-50 text-red-900 ring-red-200',
        tone === 'violet' && 'bg-brand-50 text-brand-900 ring-brand-200',
      )}
    >
      <p className="text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="text-xs leading-tight font-semibold opacity-80">{label}</p>
    </div>
  );
}

function Shortcut({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card focus-ring flex items-center gap-3 p-3.5 text-left active:bg-gray-50">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{icon}</span>
      <span className="text-sm font-semibold">{label}</span>
    </button>
  );
}
