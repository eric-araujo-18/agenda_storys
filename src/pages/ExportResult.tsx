import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, FileArchive, Loader2, MessageCircle, Pencil, Plus, Share2 } from 'lucide-react';
import { type ExportedImage, buildZip, downloadBlob, exportStory, shareImages } from '../engine/export';
import { getAgendaData, useAgendaData } from '../store/agenda';
import { getDays } from '../lib/schedule';
import { AvailabilityTextSheet } from '../components/AvailabilityTextSheet';
import { useBrand } from '../store/brand';
import { useProjects } from '../store/projects';
import { toast, useUi } from '../store/ui';
import { Sheet } from '../ui/Sheet';
import { Button, IconButton, Segmented, cx } from '../ui/controls';

const isIOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent);

export default function ExportResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loaded = useProjects((s) => s.loaded);
  const project = useProjects((s) => (id ? s.projects[id] : undefined));
  const result = useUi((s) => s.exportResult);
  const setExportResult = useUi((s) => s.setExportResult);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [help, setHelp] = useState<null | 'unsupported' | 'error'>(null);
  const [textOpen, setTextOpen] = useState(false);
  const agenda = useAgendaData();
  // Mesmos dias da arte (sem os que foram tirados do Story).
  const textDays = useMemo(() => {
    if (!project || !textOpen) return [];
    const excluded = new Set(project.excludedDates);
    return getDays(agenda, project.period.start, project.period.end).filter((d) => !excluded.has(d.date));
  }, [project, textOpen, agenda]);
  const scroller = useRef<HTMLDivElement>(null);

  const images: ExportedImage[] | null = result && result.projectId === id ? result.images : null;
  const format = images?.[0]?.fileName.endsWith('.jpg') ? 'jpg' : 'png';

  const generate = async (fmt: 'png' | 'jpg') => {
    if (!project) return;
    setBusy(true);
    setError(null);
    try {
      const imgs = await exportStory(project, getAgendaData(), useBrand.getState().brand, fmt, project.exportSettings.quality);
      setExportResult({ projectId: project.id, images: imgs });
      setIndex(0);
      if (fmt !== project.exportSettings.format) {
        void useProjects.getState().save({ ...project, exportSettings: { ...project.exportSettings, format: fmt } });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao gerar a imagem');
    } finally {
      setBusy(false);
    }
  };

  // Após recarregar a página, as imagens não ficam na memória: gera de novo a partir do projeto salvo.
  useEffect(() => {
    if (project && !images && !busy && !error) void generate(project.exportSettings.format);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, images]);

  if (loaded && !project) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-bold">Projeto não encontrado</p>
        <Button variant="primary" onClick={() => navigate('/projetos', { replace: true })}>
          Ver meus projetos
        </Button>
      </div>
    );
  }

  const current = images?.[Math.min(index, images.length - 1)];
  const multi = (images?.length ?? 0) > 1;

  const share = async (list: ExportedImage[]) => {
    const r = await shareImages(list);
    if (r === 'unsupported' || r === 'error') {
      // Plano B: baixa o(s) arquivo(s) e explica como postar.
      for (const img of list) downloadBlob(img.blob, img.fileName);
      setHelp(r);
    }
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };
  const goTo = (i: number) => {
    setIndex(i);
    scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#120f1f] text-white">
      <header className="pt-safe shrink-0">
        <div className="flex h-14 items-center gap-1 px-1.5">
          <IconButton label="Voltar ao editor" className="text-white hover:bg-white/10 active:bg-white/10" onClick={() => navigate(`/editor/${id}`, { replace: true })}>
            <ArrowLeft className="h-5 w-5" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[15px] font-bold">
              {images ? <CheckCircle2 className="h-4.5 w-4.5 text-green-400" /> : null}
              {images ? (multi ? `${images.length} Stories prontos!` : 'Seu Story está pronto!') : 'Gerando imagem…'}
            </p>
            <p className="truncate text-[11px] text-white/60">{project?.name}</p>
          </div>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 lg:flex-row lg:gap-10">
        <div className="relative flex min-h-0 w-full max-w-[420px] flex-1 items-center justify-center lg:h-full lg:max-h-[86dvh] lg:flex-none lg:basis-[420px]">
          {images ? (
            <div ref={scroller} onScroll={onScroll} className="scrollbar-none flex h-full w-full snap-x snap-mandatory overflow-x-auto">
              {images.map((img) => (
                <div key={img.url} className="flex h-full w-full shrink-0 snap-center items-center justify-center p-1">
                  <img
                    src={img.url}
                    alt={`Story ${img.pageIndex + 1}`}
                    className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl ring-1 ring-white/10"
                    style={{ aspectRatio: '9 / 16' }}
                    data-testid="result-image"
                  />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="space-y-3 text-center">
              <p className="text-sm text-red-300">{error}</p>
              <Button onClick={() => project && generate(project.exportSettings.format)}>Tentar novamente</Button>
            </div>
          ) : (
            <Loader2 className="h-9 w-9 animate-spin text-white/70" />
          )}
        </div>

        <div className="w-full max-w-[420px] shrink-0 space-y-2.5 pb-[max(env(safe-area-inset-bottom),1rem)] lg:max-w-sm">
          {multi && images && (
            <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Stories">
              {images.map((img, i) => (
                <button
                  key={img.url}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Story ${i + 1}`}
                  onClick={() => goTo(i)}
                  className={cx('h-2 rounded-full transition-all', i === index ? 'w-6 bg-white' : 'w-2 bg-white/35')}
                />
              ))}
            </div>
          )}
          <p className="text-center text-xs text-white/60">
            1080 × 1920 px · {format.toUpperCase()}
            {current ? ` · ${(current.blob.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : ''}
          </p>
          <Button
            size="lg"
            variant="primary"
            block
            disabled={!current || busy}
            icon={<Share2 className="h-5 w-5" />}
            onClick={() => current && share(multi ? images! : [current])}
          >
            {multi ? 'Compartilhar todos' : 'Compartilhar'}
          </Button>
          <Button
            block
            className="whitespace-nowrap"
            disabled={!current || busy}
            icon={<Download className="h-5 w-5" />}
            onClick={() => current && downloadBlob(current.blob, current.fileName)}
          >
            {multi ? `Baixar imagem ${index + 1}` : 'Baixar imagem'}
          </Button>
          <Button
            block
            variant="ghost"
            className="whitespace-nowrap text-white ring-1 ring-white/15 hover:bg-white/10 active:bg-white/10"
            disabled={!project}
            icon={<MessageCircle className="h-5 w-5" />}
            onClick={() => setTextOpen(true)}
          >
            Horários em texto (WhatsApp)
          </Button>
          {multi && images && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="ghost" className="whitespace-nowrap text-white hover:bg-white/10 active:bg-white/10" disabled={busy} onClick={() => current && share([current])}>
                Compartilhar só esta
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="whitespace-nowrap text-white hover:bg-white/10 active:bg-white/10"
                disabled={busy}
                icon={<FileArchive className="h-4 w-4" />}
                onClick={async () => {
                  try {
                    const zip = await buildZip(images);
                    downloadBlob(zip, images[0].fileName.replace(/-1de\d+\.(png|jpg)$/, '.zip'));
                  } catch {
                    toast('Não foi possível criar o ZIP', 'error');
                  }
                }}
              >
                Baixar todas (ZIP)
              </Button>
            </div>
          )}
          <div className="rounded-2xl bg-white/5 p-1">
            <Segmented
              ariaLabel="Formato"
              size="sm"
              value={format}
              onChange={(f) => f !== format && generate(f)}
              options={[
                { value: 'png', label: 'PNG' },
                { value: 'jpg', label: 'JPG' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button variant="ghost" className="px-2 text-sm whitespace-nowrap text-white ring-1 ring-white/15 hover:bg-white/10 active:bg-white/10" icon={<Pencil className="hidden h-4 w-4 min-[400px]:block" />} onClick={() => navigate(`/editor/${id}`, { replace: true })}>
              Editar novamente
            </Button>
            <Button variant="ghost" className="px-2 text-sm whitespace-nowrap text-white ring-1 ring-white/15 hover:bg-white/10 active:bg-white/10" icon={<Plus className="hidden h-4 w-4 min-[400px]:block" />} onClick={() => navigate('/criar')}>
              Criar novo Story
            </Button>
          </div>
        </div>
      </main>

      {project && (
        <AvailabilityTextSheet open={textOpen} onClose={() => setTextOpen(false)} days={textDays} start={project.period.start} end={project.period.end} />
      )}

      <Sheet open={!!help} onClose={() => setHelp(null)} title="Imagem baixada">
        <div className="space-y-3 pb-2 text-sm text-gray-700">
          <p>
            {help === 'unsupported'
              ? 'Este navegador não permite enviar a imagem direto para outros apps, então ela foi baixada para o aparelho.'
              : 'O compartilhamento não foi concluído, então a imagem foi baixada para o aparelho.'}
          </p>
          <p className="font-semibold text-ink">Para postar no Instagram:</p>
          <ol className="list-decimal space-y-1 pl-5">
            {isIOS && <li>Se a imagem abrir em uma nova tela, toque e segure nela e escolha “Salvar na Fotos”.</li>}
            <li>Abra o Instagram e toque em “+” → Story.</li>
            <li>Escolha a imagem na galeria (ela é a mais recente).</li>
            <li>Não precisa ajustar: ela já está no tamanho certo (1080 × 1920).</li>
          </ol>
          <p className="text-xs text-gray-500">
            Dica: no Chrome do Android e no Safari do iPhone, “Compartilhar” abre direto o Instagram, WhatsApp e outros apps.
          </p>
          <Button variant="primary" block onClick={() => setHelp(null)}>
            Entendi
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
