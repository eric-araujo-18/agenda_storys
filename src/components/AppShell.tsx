import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck2, CalendarDays, FolderOpen, Home, LayoutTemplate, Palette, Plus, Settings } from 'lucide-react';
import { cx } from '../ui/controls';

export const NAV = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/criar', label: 'Criar Story', icon: Plus, primary: true },
  { to: '/modelos', label: 'Modelos', icon: LayoutTemplate },
  { to: '/projetos', label: 'Projetos', icon: FolderOpen },
];

const TITLES: Record<string, string> = {
  '/': 'Agenda Story',
  '/agenda': 'Agenda',
  '/agenda/horarios': 'Horários de atendimento',
  '/criar': 'Criar Story',
  '/modelos': 'Modelos',
  '/projetos': 'Projetos',
  '/identidade': 'Identidade visual',
  '/configuracoes': 'Configurações',
};

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cx('gradient-brand flex items-center justify-center rounded-xl text-white', className)}>
      <CalendarCheck2 className="h-[60%] w-[60%]" strokeWidth={2.2} />
    </div>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-full">
      {/* Menu lateral (computador) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-black/5 bg-white px-3 py-5 lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <Logo className="h-10 w-10" />
          <span className="text-lg font-extrabold tracking-tight">Agenda Story</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Navegação principal">
          {NAV.map(({ to, label, icon: Icon, end, primary }) =>
            primary ? (
              <NavLink
                key={to}
                to={to}
                className="gradient-brand my-2 flex h-12 items-center gap-3 rounded-xl px-3 font-bold text-white shadow-[0_8px_20px_-8px_rgba(124,58,237,0.7)]"
              >
                <Icon className="h-5 w-5" /> {label}
              </NavLink>
            ) : (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx(
                    'flex h-11 items-center gap-3 rounded-xl px-3 font-semibold transition',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-50',
                  )
                }
              >
                <Icon className="h-5 w-5" /> {label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          <NavLink
            to="/identidade"
            className={({ isActive }) =>
              cx('flex h-11 items-center gap-3 rounded-xl px-3 font-semibold', isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-50')
            }
          >
            <Palette className="h-5 w-5" /> Identidade visual
          </NavLink>
          <NavLink
            to="/configuracoes"
            className={({ isActive }) =>
              cx('flex h-11 items-center gap-3 rounded-xl px-3 font-semibold', isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-50')
            }
          >
            <Settings className="h-5 w-5" /> Configurações
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior */}
        <header className="pt-safe sticky top-0 z-30 border-b border-black/5 bg-white/85 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
            {pathname === '/' ? (
              <div className="flex items-center gap-2 lg:hidden">
                <Logo className="h-8 w-8" />
                <span className="font-extrabold tracking-tight">Agenda Story</span>
              </div>
            ) : (
              <h1 className="truncate text-[17px] font-bold tracking-tight lg:text-xl">{TITLES[pathname] ?? 'Agenda Story'}</h1>
            )}
            {pathname === '/' && <h1 className="hidden text-xl font-bold tracking-tight lg:block">Início</h1>}
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                aria-label="Identidade visual"
                title="Identidade visual"
                onClick={() => navigate('/identidade')}
                className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-black/5 active:bg-black/5 lg:hidden"
              >
                <Palette className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Configurações"
                title="Configurações"
                onClick={() => navigate('/configuracoes')}
                className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-black/5 active:bg-black/5 lg:hidden"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        <main ref={main} className="min-h-0 flex-1 overflow-y-auto pb-28 lg:pb-10">
          <Outlet />
        </main>

        {/* Navegação inferior (celular) */}
        <nav
          aria-label="Navegação principal"
          className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 backdrop-blur-lg lg:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-1">
            {NAV.map(({ to, label, icon: Icon, end, primary }) =>
              primary ? (
                <NavLink key={to} to={to} className="flex flex-col items-center pb-1.5" aria-label={label}>
                  <span className="gradient-brand -mt-5 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.8)] ring-4 ring-white">
                    <Icon className="h-7 w-7" strokeWidth={2.5} />
                  </span>
                  <span className="mt-1 text-[11px] font-bold text-brand-700">Criar</span>
                </NavLink>
              ) : (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive ? 'text-brand-700' : 'text-gray-500')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', isActive && 'bg-brand-100')}>
                        <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 2} />
                      </span>
                      {label}
                    </>
                  )}
                </NavLink>
              ),
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
