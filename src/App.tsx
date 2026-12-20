import { Component, type ReactNode, Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { Toasts } from './ui/Toasts';
import { Button } from './ui/controls';
import { DashboardPage } from './pages/Dashboard';
import { AgendaPage } from './pages/Agenda';
import { ScheduleConfigPage } from './pages/ScheduleConfig';
import { TemplatesPage } from './pages/Templates';
import { ProjectsPage } from './pages/Projects';
import { NewStoryPage } from './pages/NewStory';
import { BrandPage } from './pages/Brand';
import { SettingsPage } from './pages/Settings';

const EditorPage = lazy(() => import('./pages/Editor'));
const ExportPage = lazy(() => import('./pages/ExportResult'));

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-bold">Algo deu errado nesta tela.</p>
        <p className="max-w-sm text-sm text-gray-600">
          Seus projetos e sua agenda estão salvos no aparelho. Tente recarregar o aplicativo.
        </p>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              this.setState({ error: null });
              window.location.hash = '#/';
            }}
          >
            Voltar ao início
          </Button>
          <Button variant="primary" onClick={() => window.location.reload()}>
            Recarregar
          </Button>
        </div>
      </div>
    );
  }
}

function Loading() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="agenda" element={<AgendaPage />} />
              <Route path="agenda/horarios" element={<ScheduleConfigPage />} />
              <Route path="criar" element={<NewStoryPage />} />
              <Route path="modelos" element={<TemplatesPage />} />
              <Route path="projetos" element={<ProjectsPage />} />
              <Route path="identidade" element={<BrandPage />} />
              <Route path="configuracoes" element={<SettingsPage />} />
            </Route>
            <Route path="editor/:id" element={<EditorPage />} />
            <Route path="exportar/:id" element={<ExportPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <Toasts />
    </HashRouter>
  );
}
