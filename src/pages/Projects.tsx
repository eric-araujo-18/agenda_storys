import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, Copy, FolderOpen, MoreVertical, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { describePeriod } from '../lib/periods';
import { formatPeriod, todayKey } from '../lib/dates';
import { repeatPeriod } from '../engine/project';
import { repeatStory } from '../components/storyActions';
import { sortedProjects, useProjects } from '../store/projects';
import { toast } from '../store/ui';
import { StoryThumb } from '../components/Thumb';
import { Button, EmptyState, Field, inputClass, mx } from '../ui/controls';
import { ConfirmDialog, Sheet } from '../ui/Sheet';
import type { Project } from '../engine/types';

/** "28/12 a 03/01" (ou só "28/12" para um dia). */
function shortPeriod(p: { start: string; end: string }): string {
  return formatPeriod(p.start, p.end, 'curto', false);
}

export function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'agora mesmo';
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `há ${d} dia${d === 1 ? '' : 's'}`;
  return new Date(ts).toLocaleDateString('pt-BR');
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const projects = useProjects((s) => s.projects);
  const { duplicate, remove, rename } = useProjects.getState();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState<Project | null>(null);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [toDelete, setToDelete] = useState<Project | null>(null);

  const list = useMemo(
    () => sortedProjects(projects).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())),
    [projects, q],
  );

  if (!Object.keys(projects).length) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="Nenhum projeto ainda"
          text="Cada Story que você cria fica salvo aqui automaticamente, mesmo sem internet."
          action={
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => navigate('/criar')}>
              Criar novo Story
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 pb-6">
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          aria-label="Buscar projetos"
          placeholder="Buscar projetos"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={mx(inputClass, 'pl-10')}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((p) => (
          <div key={p.id} className="card overflow-hidden">
            <button
              type="button"
              className="focus-ring block w-full text-left transition hover:brightness-95"
              onClick={() => navigate(`/editor/${p.id}`)}
              aria-label={`Abrir ${p.name}`}
              title={p.name}
            >
              <StoryThumb project={p} alt={p.name} />
            </button>
            <div className="flex items-start gap-1 p-2.5">
              <button type="button" className="min-w-0 flex-1 text-left hover:text-brand-700" onClick={() => navigate(`/editor/${p.id}`)} title={p.name}>
                {/* nome inteiro em até duas linhas: nomes longos ("Story — 23 a 27 de dezembro") eram cortados */}
                <span className="line-clamp-2 text-[13px] leading-snug font-bold break-words">{p.name}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-gray-500 first-letter:uppercase">{describePeriod(p.period)}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-gray-400">Editado {timeAgo(p.updatedAt)}</span>
              </button>
              <button
                type="button"
                aria-label={`Opções de ${p.name}`}
                onClick={() => setMenu(p)}
                className="focus-ring -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-black/5 active:bg-black/5"
              >
                <MoreVertical className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        {menu && (
          <div className="grid gap-2 pb-2">
            <Button block size="lg" icon={<FolderOpen className="h-5 w-5" />} onClick={() => navigate(`/editor/${menu.id}`)}>
              Abrir
            </Button>
            <Button
              block
              size="lg"
              className="h-auto min-h-14 py-2"
              icon={<CalendarPlus className="h-5 w-5 shrink-0" />}
              onClick={async () => {
                const copy = await repeatStory(menu.id);
                setMenu(null);
                if (copy) {
                  toast(`Nova arte: ${describePeriod(copy.period)}`, 'success');
                  navigate(`/editor/${copy.id}`);
                }
              }}
            >
              <span className="flex min-w-0 flex-col items-center leading-tight">
                <span>Repetir com novas datas</span>
                <span className="text-xs font-medium text-gray-500">{shortPeriod(repeatPeriod(menu.period, todayKey()))}</span>
              </span>
            </Button>
            <Button
              block
              size="lg"
              icon={<Copy className="h-5 w-5" />}
              onClick={async () => {
                await duplicate(menu.id);
                toast('Projeto duplicado', 'success');
                setMenu(null);
              }}
            >
              Duplicar
            </Button>
            <Button
              block
              size="lg"
              icon={<Pencil className="h-5 w-5" />}
              onClick={() => {
                setRenaming(menu);
                setName(menu.name);
                setMenu(null);
              }}
            >
              Renomear
            </Button>
            <Button
              block
              size="lg"
              className="text-red-600"
              icon={<Trash2 className="h-5 w-5" />}
              onClick={() => {
                setToDelete(menu);
                setMenu(null);
              }}
            >
              Excluir
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Renomear projeto"
        footer={
          <Button variant="primary" block type="submit" form="rename-project">
            Salvar
          </Button>
        }
      >
        {/* formulário: a tecla "OK/Enter" do teclado do celular já salva (o botão pode ficar atrás do teclado) */}
        <form
          id="rename-project"
          onSubmit={async (e) => {
            e.preventDefault();
            if (renaming) await rename(renaming.id, name);
            setRenaming(null);
          }}
        >
          <Field label="Nome">
            <input autoFocus enterKeyHint="done" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
        </form>
      </Sheet>

      <ConfirmDialog
        open={!!toDelete}
        title="Excluir projeto?"
        text={`“${toDelete?.name}” será removido deste aparelho. Sua agenda não é alterada.`}
        confirmLabel="Excluir"
        danger
        onConfirm={async () => {
          if (toDelete) await remove(toDelete.id);
          toast('Projeto excluído');
        }}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
