import { useRef } from 'react';
import { usePdf } from '../state/pdfContextValue';

interface Props {
  page: number;
  goToPage: (p: number) => void;
  scale: number;
  setScale: (s: number) => void;
}

export default function Toolbar({ page, goToPage, scale, setScale }: Props) {
  const { activeDoc, openFiles, download } = usePdf();
  const fileInput = useRef<HTMLInputElement>(null);
  const n = activeDoc?.numPages ?? 0;

  return (
    <header className="toolbar">
      <div className="brand">📄 PDF Studio</div>

      <div className="group">
        <button className="primary" onClick={() => fileInput.current?.click()}>Abrir PDF…</button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) openFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button disabled={!activeDoc} onClick={() => activeDoc && download(activeDoc.id)}>Descarregar</button>
      </div>

      {activeDoc && (
        <div className="group nav">
          <button disabled={page <= 1} onClick={() => goToPage(page - 1)}>‹</button>
          <span>
            <input
              type="number"
              min={1}
              max={n}
              value={page}
              onChange={(e) => goToPage(Math.max(1, Math.min(n, +e.target.value || 1)))}
            />
            / {n}
          </span>
          <button disabled={page >= n} onClick={() => goToPage(page + 1)}>›</button>
        </div>
      )}

      {activeDoc && (
        <div className="group zoom">
          <button onClick={() => setScale(Math.max(0.25, +(scale - 0.25).toFixed(2)))}>−</button>
          <span>{Math.round(scale * 100)}%</span>
          <button onClick={() => setScale(Math.min(4, +(scale + 0.25).toFixed(2)))}>＋</button>
        </div>
      )}
    </header>
  );
}
