import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, Trash2 } from 'lucide-react';
import { todayKey } from '../lib/dates';
import { STYLE_LABELS, THEME_LABELS, type StyleId, type ThemeId, defaultStoryPeriod, suggestThemes } from '../lib/periods';
import { type Background, DEFAULT_DISPLAY } from '../engine/types';
import { useSettings } from '../store/settings';
import { toast } from '../store/ui';
import { TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory, findTemplate } from '../templates/builtin';
import { TemplateCard, TemplatePreviewSheet } from '../components/TemplatePreview';
import { createStory } from '../components/storyActions';
import { Chip, EmptyState, SectionTitle } from '../ui/controls';
import { HScroll } from '../ui/HScroll';
import { ConfirmDialog } from '../ui/Sheet';

type Filter = { kind: 'all' } | { kind: 'fav' } | { kind: 'cat'; value: TemplateCategory } | { kind: 'theme'; value: ThemeId } | { kind: 'style'; value: StyleId };

export function TemplatesPage() {
  const navigate = useNavigate();
  const favorites = useSettings((s) => s.favorites);
  const userTemplates = useSettings((s) => s.userTemplates);
  const removeTemplate = useSettings((s) => s.removeTemplate);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [preview, setPreview] = useState<{ id: string; name: string } | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [cover, setCover] = useState<Background | null>(null);
  const period = useMemo(() => defaultStoryPeriod(todayKey()), []);
  const suggestions = useMemo(() => suggestThemes(todayKey()), []);

  const list = TEMPLATES.filter((t) => {
    switch (filter.kind) {
      case 'all':
        return true;
      case 'fav':
        return favorites.includes(t.id);
      case 'cat':
        return t.category === filter.value;
      case 'theme':
        return t.themes.includes(filter.value);
      case 'style':
        return t.styles.includes(filter.value);
    }
  });
  const showUser = filter.kind === 'all' || (filter.kind === 'fav' && userTemplates.some((u) => favorites.includes(u.id)));
  const userList = filter.kind === 'fav' ? userTemplates.filter((u) => favorites.includes(u.id)) : userTemplates;

  const is = (f: Filter) => JSON.stringify(f) === JSON.stringify(filter);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 pb-6">
      <HScroll wrapLg fade="app" wrapperClassName="-mx-4" className="gap-2 px-4 pb-2">
        <Chip active={is({ kind: 'all' })} onClick={() => setFilter({ kind: 'all' })}>
          Todos
        </Chip>
        <Chip active={is({ kind: 'fav' })} onClick={() => setFilter({ kind: 'fav' })}>
          <Star className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
          Favoritos
        </Chip>
        {TEMPLATE_CATEGORIES.map((c) => (
          <Chip key={c} active={is({ kind: 'cat', value: c })} onClick={() => setFilter({ kind: 'cat', value: c })}>
            {c}
          </Chip>
        ))}
      </HScroll>
      <HScroll wrapLg fade="app" wrapperClassName="-mx-4" className="gap-2 px-4 pb-2">
        {(Object.keys(THEME_LABELS) as ThemeId[]).map((th) => (
          <Chip
            key={th}
            className="h-8 text-xs"
            active={is({ kind: 'theme', value: th })}
            onClick={() => setFilter({ kind: 'theme', value: th })}
          >
            {suggestions.some((s) => s.theme === th) ? '✨ ' : ''}
            {THEME_LABELS[th]}
          </Chip>
        ))}
      </HScroll>
      <HScroll wrapLg fade="app" wrapperClassName="-mx-4 mb-4" className="gap-2 px-4">
        {(Object.keys(STYLE_LABELS) as StyleId[]).map((st) => (
          <Chip
            key={st}
            className="h-8 text-xs"
            active={is({ kind: 'style', value: st })}
            onClick={() => setFilter({ kind: 'style', value: st })}
          >
            {STYLE_LABELS[st]}
          </Chip>
        ))}
      </HScroll>

      {showUser && userList.length > 0 && (
        <section className="mb-6">
          <SectionTitle>Meus modelos</SectionTitle>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {userList.map((u) => (
              <div key={u.id} className="relative">
                <TemplateCard id={u.id} name={u.name} period={period} cover={cover} onOpen={() => setPreview({ id: u.id, name: u.name })} />
                <button
                  type="button"
                  aria-label={`Excluir modelo ${u.name}`}
                  onClick={() => setToDelete(u.id)}
                  className="focus-ring absolute top-2 left-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-red-600 shadow ring-1 ring-black/5"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {list.length === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title={filter.kind === 'fav' ? 'Nenhum favorito ainda' : 'Nenhum modelo neste filtro'}
          text={filter.kind === 'fav' ? 'Toque na estrela de um modelo para salvá-lo aqui.' : undefined}
        />
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {list.map((t) => (
            <TemplateCard
              key={t.id}
              id={t.id}
              name={t.name}
              period={period}
              cover={cover}
              badge={t.themes.some((th) => suggestions.some((s) => s.theme === th)) ? 'Época' : undefined}
              onOpen={() => setPreview({ id: t.id, name: t.name })}
            />
          ))}
        </div>
      )}

      <TemplatePreviewSheet
        template={preview}
        period={period}
        cover={cover}
        onCoverChange={setCover}
        siblings={[...(showUser ? userList : []).map((u) => ({ id: u.id, name: u.name })), ...list.map((t) => ({ id: t.id, name: t.name }))]}
        onNavigate={setPreview}
        onClose={() => setPreview(null)}
        onUse={async (id) => {
          const tpl = findTemplate(id);
          const ut = userTemplates.find((u) => u.id === id);
          try {
            const p = await createStory(tpl ? { template: tpl } : { user: ut! }, period, DEFAULT_DISPLAY, { cover });
            navigate(`/editor/${p.id}`);
          } catch {
            toast('Não foi possível criar o Story.', 'error');
          }
        }}
      />
      <ConfirmDialog
        open={!!toDelete}
        title="Excluir este modelo?"
        text="Os projetos já criados com ele não serão afetados."
        confirmLabel="Excluir"
        danger
        onConfirm={() => toDelete && removeTemplate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
