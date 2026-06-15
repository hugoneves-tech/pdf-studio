import { useEffect, useRef, useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import type { AnnotationType } from '../lib/annotations';
import type { SignaturePlacement } from './AnnotationLayer';
import PageView, { type ViewMode } from './PageView';

interface Props {
  scale: number;
  mode: ViewMode;
  tool: AnnotationType | null;
  color: string;
  strokeWidth: number;
  fontSize: number;
  highlightColor: string;
  pendingSignature: SignaturePlacement | null;
  onSignaturePlaced: () => void;
  onVisiblePage: (page: number) => void;
  scrollReq: { page: number; n: number } | null;
}

export default function Viewer({
  scale,
  mode,
  tool,
  color,
  strokeWidth,
  fontSize,
  highlightColor,
  pendingSignature,
  onSignaturePlaced,
  onVisiblePage,
  scrollReq,
}: Props) {
  const { activeDoc } = usePdf();
  const scrollRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<(HTMLElement | null)[]>([]);
  const ratiosRef = useRef<Map<number, number>>(new Map());
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [activePages, setActivePages] = useState<Set<number>>(new Set([0, 1, 2]));

  const docId = activeDoc?.id;
  const numPages = activeDoc?.numPages ?? 0;

  // Calcula as dimensões (não escaladas) de cada página.
  useEffect(() => {
    let cancelled = false;
    if (!activeDoc) return;
    (async () => {
      const out: { w: number; h: number }[] = [];
      for (let i = 1; i <= activeDoc.numPages; i++) {
        const page = await activeDoc.jsDoc.getPage(i);
        const vp = page.getViewport({ scale: 1 });
        out.push({ w: vp.width, h: vp.height });
        if (cancelled) return;
      }
      if (!cancelled) {
        setSizes(out);
        nodesRef.current = new Array(out.length).fill(null);
        setActivePages(new Set(out.map((_, i) => i).slice(0, 3)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeDoc]);

  // Observa as páginas: define quais renderizar e qual é a página visível.
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || sizes.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const idx = Number((e.target as HTMLElement).dataset.page) - 1;
          ratiosRef.current.set(idx, e.isIntersecting ? e.intersectionRatio : 0);
        }
        // páginas a renderizar (visíveis ou perto, via rootMargin)
        const active = new Set<number>();
        let best = -1;
        let bestRatio = -1;
        ratiosRef.current.forEach((ratio, idx) => {
          if (ratio > 0) active.add(idx);
          if (ratio > bestRatio) {
            bestRatio = ratio;
            best = idx;
          }
        });
        setActivePages(active);
        if (best >= 0 && bestRatio > 0) onVisiblePage(best + 1);
      },
      { root, rootMargin: '600px 0px', threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    nodesRef.current.forEach((n) => n && obs.observe(n));
    return () => obs.disconnect();
  }, [sizes, docId, onVisiblePage]);

  // Scroll programático para uma página (toolbar / miniaturas).
  useEffect(() => {
    if (!scrollReq) return;
    const node = nodesRef.current[scrollReq.page - 1];
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [scrollReq]);

  if (!activeDoc) {
    return (
      <div className="viewer-scroll">
        <div className="viewer-empty">
          <p>Abra um PDF para começar.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="viewer-scroll" ref={scrollRef}>
      <div className="pages-column">
        {sizes.length === 0 && <div className="viewer-empty">A preparar páginas…</div>}
        {sizes.map((size, i) => (
          <PageView
            key={`${docId}-${i}`}
            doc={activeDoc}
            pageIndex={i}
            size={size}
            scale={scale}
            active={activePages.has(i)}
            mode={mode}
            tool={tool}
            color={color}
            strokeWidth={strokeWidth}
            fontSize={fontSize}
            highlightColor={highlightColor}
            pendingSignature={pendingSignature}
            onSignaturePlaced={onSignaturePlaced}
            registerNode={(el) => {
              nodesRef.current[i] = el;
            }}
          />
        ))}
      </div>
      <div className="page-count-badge">{numPages} página(s)</div>
    </div>
  );
}
