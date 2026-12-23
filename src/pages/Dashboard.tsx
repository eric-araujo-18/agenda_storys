import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCog, Check, ChevronRight, Download, MessageCircle, Palette, Plus, Sparkles, Star } from 'lucide-react';
import { addDays, formatDayMonth, formatHuman, todayKey, weekdayName } from '../lib/dates';
import { THEME_LABELS, defaultStoryPeriod, describePeriod, suggestThemes } from '../lib/periods';
import { countStatuses, getDayInfo, getDays } from '../lib/schedule';
import { useAgendaData } from '../store/agenda';
import { useBrand } from '../store/brand';
import { sortedProjects, useProjects } from '../store/projects';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { findTemplate } from '../templates/builtin';
import { StoryThumb } from '../components/Thumb';
import { TemplateCard, TemplatePreviewSheet } from '../components/TemplatePreview';
import { createStory, repeatStory } from '../components/storyActions';
import { repeatPeriod } from '../engine/project';
import { AvailabilityTextSheet } from '../components/AvailabilityTextSheet';
import { Button, SectionTitle, cx, inputClass, mx } from '../ui/controls';
import { HScroll } from '../ui/HScroll';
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
  const [textOpen, setTextOpen] = useState(false);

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
  // A última arte já passou (ex.: nova semana): sugere repeti-la com as datas novas.
  const last = recent[0];
  const repeatTo = last && last.period.end < today ? repeatPeriod(last.period, today) : null;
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
            className="mt-2 flex max-w-lg gap-2"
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
              className={mx(inputClass, 'h-11')}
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
          <span className="block text-sm leading-snug text-white/85">Escolha período e modelo</span>
        </span>
        <ArrowRight className="relative h-6 w-6 transition group-active:translate-x-1" />
      </button>

      {last && repeatTo && (
        <div className="card mt-4 flex items-center gap-3 p-3">
          <div className="w-12 shrink-0">
            <StoryThumb project={last} alt="" className="rounded-lg ring-1 ring-black/5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-snug font-bold">Repetir sua última arte</p>
            <p className="text-xs leading-snug text-gray-500">
              Mesmo visual, agora para <span className="font-semibold text-gray-700">{describePeriod(repeatTo)}</span>.
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={async () => {
              const copy = await repeatStory(last.id);
              if (copy) navigate(`/editor/${copy.id}`);
            }}
          >
            Repetir
          </Button>
        </div>
      )}

      <SetupCard />

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle
            action={
              <button type="button" onClick={() => navigate('/agenda')} className={linkAction}>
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
          <div className="card mt-3 divide-y divide-black/5 overflow-hidden">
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
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-50"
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
          {counts.available > 0 && (
            <Button variant="soft" block className="mt-3" icon={<MessageCircle className="h-4.5 w-4.5" />} onClick={() => setTextOpen(true)}>
              Enviar horários livres por texto
            </Button>
          )}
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
                    className="flex items-center gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-left ring-1 ring-amber-200 hover:bg-amber-100 active:bg-amber-100"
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
                  <button type="button" onClick={() => navigate('/projetos')} className={linkAction}>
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
              <HScroll fade="app" wrapperClassName="-mx-4" className="gap-3 px-4 pb-1">
                {recent.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/editor/${p.id}`)}
                    className="focus-ring group w-28 shrink-0 rounded-2xl text-left"
                    aria-label={`Abrir ${p.name}`}
                    title={p.name}
                  >
                    {p.lastExportAt && thumbs[p.id] ? (
                      <img src={thumbs[p.id]} alt={p.name} className="aspect-[9/16] w-full rounded-2xl object-cover shadow-sm ring-1 ring-black/5" />
                    ) : (
                      <StoryThumb project={p} alt={p.name} className="rounded-2xl shadow-sm ring-1 ring-black/5" />
                    )}
                    <span className="mt-1 line-clamp-2 text-xs leading-tight font-semibold break-words group-hover:text-brand-700">{p.name}</span>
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
              </HScroll>
            )}
          </div>

          <div>
            <SectionTitle
              action={
                <button type="button" onClick={() => navigate('/modelos')} className={linkAction}>
                  Ver modelos
                </button>
              }
            >
              Modelos favoritos
            </SectionTitle>
            {favList.length === 0 ? (
              <p className="card flex items-center gap-2 p-4 text-sm text-gray-500">
                <Star className="h-4 w-4 text-amber-500" /> Toque na estrela de um modelo para guardá‑lo aqui.
              </p>
            ) : (
              <HScroll fade="app" wrapperClassName="-mx-4" className="gap-3 px-4 pb-1">
                {favList.map((f) => (
                  <div key={f.id} className="w-28 shrink-0">
                    <TemplateCard id={f.id} name={f.name} period={period} onOpen={() => setPreview(f)} />
                  </div>
                ))}
              </HScroll>
            )}
          </div>
        </section>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Shortcut icon={<CalendarCog className="h-5 w-5" />} label="Meus horários" onClick={() => navigate('/agenda/horarios')} />
        <Shortcut icon={<Palette className="h-5 w-5" />} label="Identidade visual" onClick={() => navigate('/identidade')} />
        {installEvent && (
          <Shortcut
            icon={<Download className="h-5 w-5" />}
            label="Instalar app"
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              useUi.getState().set({ installEvent: null });
            }}
          />
        )}
      </div>

      <AvailabilityTextSheet open={textOpen} onClose={() => setTextOpen(false)} days={next7} start={today} end={addDays(today, 6)} />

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

/**
 * Primeiros passos: guia quem acabou de instalar sem bloquear nada. Some quando
 * tudo foi feito ou quando a pessoa toca em "Ocultar".
 */
function SetupCard() {
  const navigate = useNavigate();
  const scheduleReviewed = useSettings((s) => s.scheduleReviewed);
  const dismissed = useSettings((s) => s.setupDismissed);
  const setSettings = useSettings((s) => s.set);
  const brand = useBrand((s) => s.brand);
  const exportedOnce = useProjects((s) => Object.values(s.projects).some((p) => !!p.lastExportAt));
  const brandDone = !!(brand.logoAssetId || brand.professionalName.trim() || brand.companyName.trim() || brand.instagram.trim());

  const steps = [
    { done: scheduleReviewed, title: 'Confira seus dias e horários', text: 'Os horários iniciais são só um exemplo', to: '/agenda/horarios' },
    { done: brandDone, title: 'Adicione sua marca', text: 'Nome, logo e @ entram nas artes', to: '/identidade' },
    { done: exportedOnce, title: 'Crie e compartilhe um Story', text: 'Escolha o período, o modelo e pronto', to: '/criar' },
  ];
  const doneCount = steps.filter((st) => st.done).length;
  if (dismissed || doneCount === steps.length) return null;

  return (
    <section className="card mt-4 p-4" aria-label="Primeiros passos">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold tracking-tight">Primeiros passos</h2>
          <p className="text-xs text-gray-500">
            {doneCount} de {steps.length} concluídos
          </p>
        </div>
        <button type="button" onClick={() => setSettings({ setupDismissed: true })} className={cx(linkAction, 'text-gray-500')}>
          Ocultar
        </button>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
        <div className="gradient-brand h-full rounded-full transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="-mx-2 mt-2">
        {steps.map((st, i) => (
          <li key={st.to}>
            <button
              type="button"
              onClick={() => navigate(st.to)}
              className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-gray-50 active:bg-gray-50"
            >
              <span
                className={cx(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  st.done ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-700',
                )}
              >
                {st.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cx('block text-sm font-semibold', st.done && 'text-gray-400 line-through')}>{st.title}</span>
                {!st.done && <span className="block text-xs text-gray-500">{st.text}</span>}
              </span>
              {!st.done && <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Link de texto no título da seção, com área de toque de 40px sem mudar o layout. */
const linkAction = 'focus-ring -my-2 -mr-1.5 flex h-10 items-center rounded-lg px-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 active:bg-brand-50';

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
    <button type="button" onClick={onClick} className="card focus-ring flex flex-col items-start gap-2.5 p-3.5 text-left hover:bg-gray-50 active:bg-gray-50">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{icon}</span>
      <span className="min-w-0 text-sm leading-tight font-semibold">{label}</span>
    </button>
  );
}
