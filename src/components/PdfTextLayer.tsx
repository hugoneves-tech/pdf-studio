import { useEffect, useRef } from 'react';
import { pdfjsLib } from '../lib/pdfjs';
import type { PdfJsDocument } from '../lib/pdfjs';

interface Props {
  doc: PdfJsDocument;
  page: number; // 1-based
  scale: number;
  enabled: boolean; // se a seleção de texto está ativa
}

/**
 * Camada de texto selecionável do pdf.js, alinhada sobre o canvas.
 * Usa a classe TextLayer e as variáveis CSS de escala que o pdf.js espera.
 */
export default function PdfTextLayer({ doc, page, scale, enabled }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const container = ref.current;
    if (!container) return;
    // variáveis de escala exigidas pelo CSS do pdf.js
    container.style.setProperty('--total-scale-factor', String(scale));
    container.style.setProperty('--scale-factor', String(scale));
    container.style.setProperty('--scale-round-x', '1px');
    container.style.setProperty('--scale-round-y', '1px');

    let layer: { cancel: () => void } | null = null;
    (async () => {
      const pdfPage = await doc.getPage(page);
      const viewport = pdfPage.getViewport({ scale });
      const source = await pdfPage.getTextContent();
      if (cancelled || !ref.current) return;
      ref.current.innerHTML = '';
      const tl = new pdfjsLib.TextLayer({ textContentSource: source, container: ref.current, viewport });
      layer = tl;
      await tl.render();
    })();

    return () => {
      cancelled = true;
      layer?.cancel();
    };
  }, [doc, page, scale]);

  return (
    <div
      ref={ref}
      className="textLayer"
      style={{ pointerEvents: enabled ? 'auto' : 'none', userSelect: enabled ? 'text' : 'none' }}
    />
  );
}
