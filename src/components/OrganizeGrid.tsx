import { useEffect, useRef, useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { renderPageToDataUrl } from '../lib/render';
import { reorderPages, rotatePage, deletePages, insertBlankPage, mergePdf } from '../lib/pageOps';

export default function OrganizeGrid() {
  const { activeDoc, updateBytes, readFileBytes, setError } = usePdf();
  const [thumbs, setThumbs] = useState<string[]>([]);
  const dragFrom = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (!activeDoc) return;
    (async () => {
      const out: string[] = [];
      for (let i = 1; i <= activeDoc.numPages; i++) {
        try {
          out.push(await renderPageToDataUrl(activeDoc.jsDoc, i, 0.35));
        } catch {
          out.push('');
        }
        if (cancelled) return;
      }
      if (!cancelled) setThumbs(out);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeDoc]);

  if (!activeDoc) {
    return <div className="viewer-empty">Abra um PDF para organizar as páginas.</div>;
  }
  const doc = activeDoc;

  const run = async (fn: () => Promise<Uint8Array>, keepAnnotations = false) => {
    try {
      await updateBytes(doc.id, await fn(), keepAnnotations);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onDrop = async (to: number) => {
    const from = dragFrom.current;
    dragFrom.current = null;
    setDragOver(null);
    if (from === null || from === to) return;
    const order = Array.from({ length: doc.numPages }, (_, i) => i);
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    await run(() => reorderPages(doc.bytes, order));
  };

  const onInsertFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const other = await readFileBytes(file);
      await updateBytes(doc.id, await mergePdf(doc.bytes, other), true);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="organize">
      <div className="organize-bar">
        <strong>Organizar páginas</strong>
        <span className="muted small">Arraste para reordenar</span>
        <div className="spacer" />
        <button onClick={() => run(() => insertBlankPage(doc.bytes, doc.numPages - 1), true)}>
          ＋ Página em branco
        </button>
        <button onClick={() => fileInput.current?.click()}>📄 Inserir PDF (no fim)</button>
        <input ref={fileInput} type="file" accept="application/pdf" hidden onChange={onInsertFile} />
      </div>

      <div className="organize-grid">
        {Array.from({ length: doc.numPages }, (_, i) => i).map((i) => (
          <div
            key={i}
            className={`org-card ${dragOver === i ? 'dragover' : ''}`}
            draggable
            onDragStart={() => (dragFrom.current = i)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(i);
            }}
            onDragLeave={() => setDragOver((d) => (d === i ? null : d))}
            onDrop={() => onDrop(i)}
          >
            <div className="org-thumb">
              {thumbs[i] ? <img src={thumbs[i]} alt={`Página ${i + 1}`} /> : <div className="thumb-ph" />}
            </div>
            <div className="org-actions">
              <button title="Rodar 90°" onClick={() => run(() => rotatePage(doc.bytes, i, 90), true)}>⟳</button>
              <button title="Inserir página em branco depois" onClick={() => run(() => insertBlankPage(doc.bytes, i), true)}>
                ＋
              </button>
              <button
                title="Apagar página"
                disabled={doc.numPages <= 1}
                onClick={() => run(() => deletePages(doc.bytes, [i]), true)}
              >
                🗑
              </button>
            </div>
            <div className="org-num">{i + 1}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
