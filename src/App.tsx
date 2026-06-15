import { useCallback, useEffect, useState } from 'react';
import './App.css';
import { usePdf } from './state/pdfContextValue';
import type { AnnotationType } from './lib/annotations';
import type { SignaturePlacement } from './components/AnnotationLayer';
import type { ViewMode } from './components/PageView';
import Toolbar from './components/Toolbar';
import Tabs from './components/Tabs';
import Thumbnails from './components/Thumbnails';
import Viewer from './components/Viewer';
import OrganizeGrid from './components/OrganizeGrid';
import PagesPanel from './components/PagesPanel';
import AnnotatePanel from './components/AnnotatePanel';
import HighlightPanel from './components/HighlightPanel';
import EditTextPanel from './components/EditTextPanel';
import FormsPanel from './components/FormsPanel';
import SignPanel from './components/SignPanel';
import OcrPanel from './components/OcrPanel';
import ExportPanel from './components/ExportPanel';
import AiPanel from './components/AiPanel';

const MODES: { id: ViewMode; label: string; icon: string }[] = [
  { id: 'pages', label: 'Organizar', icon: '▦' },
  { id: 'annotate', label: 'Anotar', icon: '✎' },
  { id: 'highlight', label: 'Realçar', icon: '🖍' },
  { id: 'edittext', label: 'Editar texto', icon: '✏️' },
  { id: 'forms', label: 'Formulários', icon: '🧾' },
  { id: 'sign', label: 'Assinar', icon: '✍' },
  { id: 'ocr', label: 'OCR', icon: '🔍' },
  { id: 'export', label: 'Exportar', icon: '📤' },
  { id: 'ai', label: 'IA', icon: '✨' },
];

export default function App() {
  const { activeDoc, busy, error, setError, openFiles } = usePdf();
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [mode, setMode] = useState<ViewMode>('pages');
  const [scrollReq, setScrollReq] = useState<{ page: number; n: number } | null>(null);

  const [tool, setTool] = useState<AnnotationType | null>(null);
  const [color, setColor] = useState('#ffeb3b');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [fontSize, setFontSize] = useState(16);
  const [pending, setPending] = useState<SignaturePlacement | null>(null);
  const [highlightColor, setHighlightColor] = useState('#ffe14d');

  // Clamp da página atual (ajuste de estado durante o render).
  if (activeDoc && page > activeDoc.numPages) setPage(activeDoc.numPages);
  else if (page < 1) setPage(1);

  const goToPage = useCallback((p: number) => {
    setPage(p);
    setScrollReq((prev) => ({ page: p, n: (prev?.n ?? 0) + 1 }));
  }, []);

  const onVisiblePage = useCallback((p: number) => setPage(p), []);

  // Abertura de PDFs a partir do Electron (associação de ficheiros / menu).
  useEffect(() => {
    const d = window.desktop;
    if (!d?.onOpenPdf) return;
    d.onOpenPdf(({ name, base64 }) => {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      void openFiles([new File([bytes], name, { type: 'application/pdf' })]);
    });
  }, [openFiles]);

  // Trocar de modo limpa o estado interativo de anotação/assinatura.
  const selectMode = (m: ViewMode) => {
    setMode(m);
    if (m !== 'annotate') setTool(null);
    if (m !== 'sign') setPending(null);
  };

  return (
    <div className="app">
      <Toolbar page={page} goToPage={goToPage} scale={scale} setScale={setScale} />
      <Tabs />

      <nav className="mode-bar">
        {MODES.map((m) => (
          <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => selectMode(m.id)}>
            <span className="mb-ic">{m.icon}</span>
            <span className="mb-lb">{m.label}</span>
          </button>
        ))}
      </nav>

      {error && (
        <div className="banner error global" onClick={() => setError(null)}>
          {error} <span className="dismiss">(fechar)</span>
        </div>
      )}
      {busy && <div className="banner info global">{busy}</div>}

      <div className="layout">
        <Thumbnails currentPage={page} onSelectPage={goToPage} />

        <main className="center">
          {mode === 'pages' ? (
            <OrganizeGrid />
          ) : (
            <Viewer
              scale={scale}
              mode={mode}
              tool={tool}
              color={color}
              strokeWidth={strokeWidth}
              fontSize={fontSize}
              highlightColor={highlightColor}
              pendingSignature={pending}
              onSignaturePlaced={() => setPending(null)}
              onVisiblePage={onVisiblePage}
              scrollReq={scrollReq}
            />
          )}
        </main>

        <section className="sidebar">
          <div className="mode-body">
            {mode === 'pages' && <PagesPanel currentPage={page} />}
            {mode === 'annotate' && (
              <AnnotatePanel
                tool={tool}
                setTool={setTool}
                color={color}
                setColor={setColor}
                strokeWidth={strokeWidth}
                setStrokeWidth={setStrokeWidth}
                fontSize={fontSize}
                setFontSize={setFontSize}
              />
            )}
            {mode === 'highlight' && (
              <HighlightPanel
                highlightColor={highlightColor}
                setHighlightColor={setHighlightColor}
                onJumpToPage={goToPage}
              />
            )}
            {mode === 'edittext' && <EditTextPanel />}
            {mode === 'forms' && <FormsPanel />}
            {mode === 'sign' && <SignPanel pending={pending} setPending={setPending} />}
            {mode === 'ocr' && <OcrPanel currentPage={page} />}
            {mode === 'export' && <ExportPanel />}
            {mode === 'ai' && <AiPanel />}
          </div>
        </section>
      </div>
    </div>
  );
}
