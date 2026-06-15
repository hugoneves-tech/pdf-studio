import { useEffect, useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { renderPageToDataUrl } from '../lib/render';

interface Props {
  currentPage: number; // 1-based
  onSelectPage: (page: number) => void;
}

/** Tira de miniaturas de navegação: tamanho de caixa uniforme, scrollável. */
export default function Thumbnails({ currentPage, onSelectPage }: Props) {
  const { activeDoc } = usePdf();
  const [thumbs, setThumbs] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (!activeDoc) return;
    (async () => {
      const out: string[] = [];
      for (let i = 1; i <= activeDoc.numPages; i++) {
        try {
          out.push(await renderPageToDataUrl(activeDoc.jsDoc, i, 0.3));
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

  if (!activeDoc) return <aside className="thumbs empty">Sem documento</aside>;

  return (
    <aside className="thumbs">
      <div className="thumbs-head">Páginas ({activeDoc.numPages})</div>
      <div className="thumbs-list">
        {Array.from({ length: activeDoc.numPages }, (_, i) => i).map((i) => (
          <button
            key={i}
            className={`thumb-nav ${currentPage === i + 1 ? 'active' : ''}`}
            onClick={() => onSelectPage(i + 1)}
            title={`Ir para a página ${i + 1}`}
          >
            <div className="thumb-box">
              {thumbs[i] ? <img src={thumbs[i]} alt={`Página ${i + 1}`} /> : <div className="thumb-ph" />}
            </div>
            <span className="thumb-num">{i + 1}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
