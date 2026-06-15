import { useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { pdfToMarkdown } from '../lib/markdown';

type Fmt = 'md' | 'docx' | 'xlsx' | 'pptx' | 'txt' | 'html';

const FORMATS: { id: Fmt; label: string; icon: string; desc: string }[] = [
  { id: 'docx', label: 'Word (.docx)', icon: '📘', desc: 'Documento com títulos e parágrafos' },
  { id: 'xlsx', label: 'Excel (.xlsx)', icon: '📗', desc: 'Linhas de texto por página' },
  { id: 'pptx', label: 'PowerPoint (.pptx)', icon: '📙', desc: 'Um slide por página' },
  { id: 'md', label: 'Markdown (.md)', icon: '📝', desc: 'Títulos e parágrafos' },
  { id: 'txt', label: 'Texto (.txt)', icon: '📄', desc: 'Texto simples' },
  { id: 'html', label: 'HTML (.html)', icon: '🌐', desc: 'Página web' },
];

export default function ExportPanel() {
  const { activeDoc } = usePdf();
  const [busy, setBusy] = useState<Fmt | null>(null);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!activeDoc) return <div className="panel">Sem documento.</div>;
  const doc = activeDoc;

  const run = async (fmt: Fmt) => {
    setBusy(fmt);
    setErr(null);
    setStatus('A extrair texto…');
    try {
      if (fmt === 'md') {
        const md = await pdfToMarkdown(doc.jsDoc, (p, t) => setStatus(`Página ${p}/${t}`));
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${doc.name.replace(/\.pdf$/i, '')}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const exporters = await import('../lib/exporters');
        const pages = await exporters.loadPages(doc.jsDoc, (p, t) => setStatus(`Página ${p}/${t}`));
        setStatus('A gerar ficheiro…');
        if (fmt === 'docx') await exporters.exportDocx(pages, doc.name);
        else if (fmt === 'xlsx') await exporters.exportXlsx(pages, doc.name);
        else if (fmt === 'pptx') await exporters.exportPptx(pages, doc.name);
        else if (fmt === 'txt') exporters.exportTxt(pages, doc.name);
        else if (fmt === 'html') exporters.exportHtml(pages, doc.name);
      }
      setStatus('Concluído ✓');
    } catch (e) {
      setErr((e as Error).message);
      setStatus('');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="panel">
      <h3>Exportar</h3>
      <p className="muted small">
        Conversão no browser (sem servidor nem chave) a partir do texto do PDF. Para PDFs digitalizados,
        use primeiro o OCR. Tabelas/layout complexos não são totalmente reconstruídos.
      </p>
      <div className="export-grid">
        {FORMATS.map((f) => (
          <button key={f.id} className="export-btn" disabled={busy !== null} onClick={() => run(f.id)}>
            <span className="export-ic">{f.icon}</span>
            <span className="export-lb">{f.label}</span>
            <span className="export-ds muted small">{busy === f.id ? status || 'A processar…' : f.desc}</span>
          </button>
        ))}
      </div>
      {status && !busy && <div className="banner ok">{status}</div>}
      {err && <div className="banner error">{err}</div>}
    </div>
  );
}
