import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { usePdf, type PdfDoc } from '../state/pdfContextValue';
import { renderPageToCanvas } from '../lib/render';
import { FONT_FAMILIES, type Annotation, type AnnotationType, type FontFamily } from '../lib/annotations';
import AnnotationLayer, { type SignaturePlacement } from './AnnotationLayer';
import PdfTextLayer from './PdfTextLayer';

export type ViewMode =
  | 'pages'
  | 'annotate'
  | 'highlight'
  | 'edittext'
  | 'forms'
  | 'sign'
  | 'ocr'
  | 'export'
  | 'ai';

interface Props {
  doc: PdfDoc;
  pageIndex: number; // 0-based
  size: { w: number; h: number };
  scale: number;
  active: boolean; // perto do viewport -> renderiza canvas/texto
  mode: ViewMode;
  tool: AnnotationType | null;
  color: string;
  strokeWidth: number;
  fontSize: number;
  highlightColor: string;
  pendingSignature: SignaturePlacement | null;
  onSignaturePlaced: () => void;
  registerNode: (el: HTMLElement | null) => void;
}

type MarkupType = 'highlight' | 'underline' | 'strikethrough';
interface PendingSel {
  rects: { x: number; y: number; w: number; h: number }[];
  text: string;
  left: number;
  top: number;
}
interface Editing {
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
  fontSize: number;
  fontFamily: FontFamily;
  bgColor: string;
}

let gid = 0;
const newGroup = () => `grp-${Date.now()}-${gid++}`;

export default function PageView({
  doc,
  pageIndex,
  size,
  scale,
  active,
  mode,
  tool,
  color,
  strokeWidth,
  fontSize,
  highlightColor,
  pendingSignature,
  onSignaturePlaced,
  registerNode,
}: Props) {
  const { setAnnotations } = usePdf();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(false);
  const [sel, setSel] = useState<PendingSel | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [commentEditor, setCommentEditor] = useState<{ group: string; left: number; top: number } | null>(null);

  const textActive = mode === 'highlight' || mode === 'edittext';

  // Grupos de comentário desta página (um marcador por grupo).
  const commentGroups: { group: string; left: number; top: number }[] = [];
  const seenGroups = new Set<string>();
  for (const a of doc.annotations) {
    if (a.page !== pageIndex || a.comment === undefined || !a.group) continue;
    if (seenGroups.has(a.group)) continue;
    seenGroups.add(a.group);
    commentGroups.push({ group: a.group, left: ((a.x ?? 0) + (a.w ?? 0)) * scale, top: (a.y ?? 0) * scale });
  }
  const commentValue = (group: string) =>
    doc.annotations.find((a) => a.group === group)?.comment ?? '';
  const updateComment = (group: string, value: string) =>
    setAnnotations(doc.id, doc.annotations.map((a) => (a.group === group ? { ...a, comment: value } : a)));
  const deleteGroup = (group: string) => {
    setAnnotations(doc.id, doc.annotations.filter((a) => a.group !== group));
    setCommentEditor(null);
  };

  useEffect(() => {
    let cancelled = false;
    if (!active || !canvasRef.current) return;
    (async () => {
      try {
        await renderPageToCanvas(doc.jsDoc, pageIndex + 1, scale, canvasRef.current!);
        if (!cancelled) setRendered(true);
      } catch {
        /* ignora; o utilizador verá a página em branco */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc.jsDoc, pageIndex, scale, active]);

  const captureSelection = () => {
    if (mode !== 'highlight' || !wrapRef.current) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      setSel(null);
      return;
    }
    const text = selection.toString().trim();
    const wrapRect = wrapRef.current.getBoundingClientRect();
    // só aceita seleção que começa dentro desta página
    const anchor = selection.getRangeAt(0).getBoundingClientRect();
    if (anchor.bottom < wrapRect.top || anchor.top > wrapRect.bottom) return;
    const clientRects = Array.from(selection.getRangeAt(0).getClientRects()).filter(
      (r) => r.width > 1 && r.height > 1 && r.top >= wrapRect.top - 2 && r.bottom <= wrapRect.bottom + 2,
    );
    if (!text || clientRects.length === 0) {
      setSel(null);
      return;
    }
    const rects = clientRects.map((r) => ({
      x: (r.left - wrapRect.left) / scale,
      y: (r.top - wrapRect.top) / scale,
      w: r.width / scale,
      h: r.height / scale,
    }));
    const first = clientRects[0];
    setSel({
      rects,
      text,
      left: first.left - wrapRect.left,
      top: Math.max(0, first.top - wrapRect.top - 38),
    });
  };

  const commitMarkup = (type: MarkupType, withComment: boolean) => {
    if (!sel) return;
    const group = newGroup();
    const additions: Annotation[] = sel.rects.map((r, i) => ({
      id: `${group}-${i}`,
      page: pageIndex,
      type,
      color: highlightColor,
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      strokeWidth: type === 'highlight' ? 1 : 2,
      text: sel.text,
      comment: withComment ? '' : undefined,
      group,
    }));
    setAnnotations(doc.id, [...doc.annotations, ...additions]);
    window.getSelection()?.removeAllRanges();
    if (withComment) {
      setCommentEditor({ group, left: sel.left, top: sel.top + 30 });
    }
    setSel(null);
  };

  // --- edição de texto ---
  /** Amostra a cor de fundo na zona da linha (faixa superior, ignorando o texto escuro). */
  const sampleBg = (xPt: number, yPt: number, wPt: number, hPt: number): string => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings);
    if (!canvas || !ctx) return '#ffffff';
    const dpr = window.devicePixelRatio || 1;
    const px = Math.max(0, Math.floor(xPt * scale * dpr));
    const py = Math.max(0, Math.floor(yPt * scale * dpr));
    const pw = Math.max(1, Math.min(canvas.width - px, Math.floor(wPt * scale * dpr)));
    const ph = Math.max(1, Math.min(canvas.height - py, Math.floor(hPt * scale * dpr * 0.3)));
    try {
      const data = ctx.getImageData(px, py, pw, ph).data;
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum > 130) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
      }
      if (n === 0) return '#ffffff';
      const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
      return `#${hex(r)}${hex(g)}${hex(b)}`;
    } catch {
      return '#ffffff';
    }
  };

  const onPageClick = (e: ReactMouseEvent) => {
    if (mode !== 'edittext' || !wrapRef.current) return;
    const target = e.target as HTMLElement;
    const span = target.closest('.textLayer span') as HTMLElement | null;
    if (!span) return;
    const wrapRect = wrapRef.current.getBoundingClientRect();
    const r = span.getBoundingClientRect();
    const x = (r.left - wrapRect.left) / scale;
    const y = (r.top - wrapRect.top) / scale;
    const h = r.height / scale;
    setEditing({
      x,
      y,
      w: r.width / scale + 6,
      h,
      value: span.textContent ?? '',
      fontSize: Math.round(h * 0.82),
      fontFamily: 'Helvetica',
      bgColor: sampleBg(x, y, r.width / scale, h),
    });
  };

  const commitEdit = () => {
    if (!editing) return;
    const group = newGroup();
    const additions: Annotation[] = [
      {
        id: `${group}-wo`,
        page: pageIndex,
        type: 'whiteout',
        color: editing.bgColor,
        x: editing.x - 1,
        y: editing.y - 1,
        w: editing.w + 2,
        h: editing.h + 2,
        group,
      },
    ];
    if (editing.value.trim()) {
      additions.push({
        id: `${group}-txt`,
        page: pageIndex,
        type: 'text',
        color: '#000000',
        x: editing.x,
        y: editing.y,
        text: editing.value,
        fontSize: editing.fontSize,
        fontFamily: editing.fontFamily,
        group,
      });
    }
    setAnnotations(doc.id, [...doc.annotations, ...additions]);
    setEditing(null);
  };

  return (
    <div
      ref={(el) => {
        wrapRef.current = el;
        registerNode(el);
      }}
      className="page-wrap"
      data-page={pageIndex + 1}
      style={{ width: size.w * scale, height: size.h * scale }}
      onMouseUp={captureSelection}
      onClick={onPageClick}
    >
      {active ? (
        <canvas ref={canvasRef} className="page-canvas" />
      ) : (
        <div className="page-placeholder" />
      )}
      {!rendered && active && <div className="page-loading">A renderizar…</div>}

      {active && textActive && (
        <PdfTextLayer doc={doc.jsDoc} page={pageIndex + 1} scale={scale} enabled />
      )}

      {active && (
        <AnnotationLayer
          pageIndex={pageIndex}
          scale={scale}
          pageWidthPts={size.w}
          pageHeightPts={size.h}
          annotations={doc.annotations}
          tool={mode === 'annotate' ? tool : null}
          color={color}
          strokeWidth={strokeWidth}
          fontSize={fontSize}
          pendingSignature={mode === 'sign' ? pendingSignature : null}
          onChange={(annos) => setAnnotations(doc.id, annos)}
          onSignaturePlaced={onSignaturePlaced}
        />
      )}

      {sel && (
        <div className="sel-popover" style={{ left: sel.left, top: sel.top }}>
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => commitMarkup('highlight', false)} title="Realçar">
            🖍
          </button>
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => commitMarkup('underline', false)} title="Sublinhar">
            <u>S</u>
          </button>
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => commitMarkup('strikethrough', false)} title="Rasurar">
            <s>R</s>
          </button>
          <button
            className="primary"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commitMarkup('highlight', true)}
            title="Realçar e comentar"
          >
            💬
          </button>
        </div>
      )}

      {editing && (
        <>
          <div
            className="text-edit-pop"
            style={{ left: editing.x * scale, top: Math.max(0, editing.y * scale - 44) }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <select
              value={editing.fontFamily}
              onChange={(e) => setEditing({ ...editing, fontFamily: e.target.value as FontFamily })}
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <button onClick={() => setEditing({ ...editing, fontSize: Math.max(4, editing.fontSize - 1) })}>−</button>
            <input
              className="te-size"
              type="number"
              min={4}
              max={120}
              value={editing.fontSize}
              onChange={(e) => setEditing({ ...editing, fontSize: +e.target.value || editing.fontSize })}
            />
            <button onClick={() => setEditing({ ...editing, fontSize: Math.min(120, editing.fontSize + 1) })}>＋</button>
            <input
              type="color"
              title="Cor de fundo"
              value={editing.bgColor}
              onChange={(e) => setEditing({ ...editing, bgColor: e.target.value })}
            />
            <button className="primary" onClick={commitEdit}>OK</button>
            <button onClick={() => setEditing(null)}>✕</button>
          </div>
          <input
            className="text-edit-input"
            autoFocus
            value={editing.value}
            style={{
              left: editing.x * scale,
              top: editing.y * scale,
              width: editing.w * scale,
              height: editing.h * scale,
              fontSize: editing.fontSize * scale,
              fontFamily:
                editing.fontFamily === 'Times'
                  ? 'Times New Roman, serif'
                  : editing.fontFamily === 'Courier'
                    ? 'Courier New, monospace'
                    : 'Helvetica, Arial, sans-serif',
              background: editing.bgColor,
            }}
            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditing(null);
            }}
          />
        </>
      )}

      {/* marcadores de comentário (clicáveis em qualquer modo) */}
      {commentGroups.map((g) => (
        <button
          key={`cm-${g.group}`}
          className="comment-marker-dot"
          title="Ver / editar comentário"
          style={{ position: 'absolute', left: g.left, top: g.top, pointerEvents: 'auto' }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setCommentEditor({ group: g.group, left: g.left, top: g.top + 18 });
          }}
        >
          💬
        </button>
      ))}

      {/* editor de comentário inline */}
      {commentEditor && (
        <div
          className="comment-editor"
          style={{ left: commentEditor.left, top: commentEditor.top }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <textarea
            autoFocus
            placeholder="Escreva o comentário…"
            value={commentValue(commentEditor.group)}
            onChange={(e) => updateComment(commentEditor.group, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommentEditor(null);
            }}
          />
          <div className="comment-editor-actions">
            <button onClick={() => deleteGroup(commentEditor.group)} title="Apagar comentário e marcação">
              🗑 Apagar
            </button>
            <button className="primary" onClick={() => setCommentEditor(null)}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
