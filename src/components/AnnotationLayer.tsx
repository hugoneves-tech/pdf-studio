import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cssFontFamily, type Annotation, type AnnotationType, type Point } from '../lib/annotations';

export interface SignaturePlacement {
  dataUrl: string;
  width: number; // pts
  height: number; // pts
}

interface Props {
  pageIndex: number;
  scale: number;
  pageWidthPts: number;
  pageHeightPts: number;
  annotations: Annotation[];
  /** ferramenta ativa; null = sem desenho (apenas visualização) */
  tool: AnnotationType | null;
  color: string;
  strokeWidth: number;
  fontSize: number;
  pendingSignature: SignaturePlacement | null;
  onChange: (annotations: Annotation[]) => void;
  /** chamado após colocar a assinatura para limpar o estado pendente */
  onSignaturePlaced?: () => void;
}

let aid = 0;
const newId = () => `anno-${Date.now()}-${aid++}`;

type Draft =
  | { kind: 'rectish'; type: AnnotationType; x: number; y: number; w: number; h: number }
  | { kind: 'lineish'; type: AnnotationType; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'draw'; points: Point[] };

export default function AnnotationLayer({
  pageIndex,
  scale,
  pageWidthPts,
  pageHeightPts,
  annotations,
  tool,
  color,
  strokeWidth,
  fontSize,
  pendingSignature,
  onChange,
  onSignaturePlaced,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const pageAnnos = annotations.filter((a) => a.page === pageIndex);
  const interactive = tool !== null || pendingSignature !== null;

  const toPts = (e: ReactPointerEvent): Point => {
    const rect = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
  };

  const add = (a: Annotation) => onChange([...annotations, a]);

  const onPointerDown = (e: ReactPointerEvent) => {
    if (!interactive) return;
    const p = toPts(e);

    if (pendingSignature) {
      add({
        id: newId(),
        page: pageIndex,
        type: 'image',
        color,
        x: p.x,
        y: p.y,
        w: pendingSignature.width,
        h: pendingSignature.height,
        dataUrl: pendingSignature.dataUrl,
      });
      onSignaturePlaced?.();
      return;
    }

    if (tool === 'text') {
      const text = window.prompt('Texto a inserir:');
      if (text) add({ id: newId(), page: pageIndex, type: 'text', color, x: p.x, y: p.y, text, fontSize });
      return;
    }
    if (tool === 'note') {
      const text = window.prompt('Conteúdo da nota:');
      if (text) add({ id: newId(), page: pageIndex, type: 'note', color, x: p.x, y: p.y, w: 160, h: 70, text });
      return;
    }
    if (tool === 'draw') {
      setDraft({ kind: 'draw', points: [p] });
    } else if (tool === 'line' || tool === 'arrow') {
      setDraft({ kind: 'lineish', type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y });
    } else if (tool === 'highlight' || tool === 'rect' || tool === 'ellipse') {
      setDraft({ kind: 'rectish', type: tool, x: p.x, y: p.y, w: 0, h: 0 });
    }
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!draft) return;
    const p = toPts(e);
    if (draft.kind === 'draw') setDraft({ ...draft, points: [...draft.points, p] });
    else if (draft.kind === 'lineish') setDraft({ ...draft, x2: p.x, y2: p.y });
    else if (draft.kind === 'rectish') setDraft({ ...draft, w: p.x - draft.x, h: p.y - draft.y });
  };

  const onPointerUp = () => {
    if (!draft) return;
    if (draft.kind === 'draw') {
      if (draft.points.length > 1)
        add({ id: newId(), page: pageIndex, type: 'draw', color, strokeWidth, points: draft.points });
    } else if (draft.kind === 'lineish') {
      add({
        id: newId(),
        page: pageIndex,
        type: draft.type,
        color,
        strokeWidth,
        x1: draft.x1,
        y1: draft.y1,
        x2: draft.x2,
        y2: draft.y2,
      });
    } else if (draft.kind === 'rectish') {
      const x = Math.min(draft.x, draft.x + draft.w);
      const y = Math.min(draft.y, draft.y + draft.h);
      const w = Math.abs(draft.w);
      const h = Math.abs(draft.h);
      if (w > 2 && h > 2)
        add({ id: newId(), page: pageIndex, type: draft.type, color, strokeWidth, x, y, w, h });
    }
    setDraft(null);
  };

  const removeAnno = (id: string) => onChange(annotations.filter((a) => a.id !== id));

  const S = scale;
  return (
    <div
      ref={ref}
      className="anno-layer"
      style={{
        position: 'absolute',
        inset: 0,
        cursor: interactive ? 'crosshair' : 'default',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <svg
        width={pageWidthPts * S}
        height={pageHeightPts * S}
        style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
      >
        {pageAnnos.map((a) => renderSvg(a, S))}
        {draft && renderDraftSvg(draft, color, strokeWidth, S)}
      </svg>
      {/* notas e textos como HTML para legibilidade e remoção por clique */}
      {pageAnnos
        .filter((a) => a.type === 'note' || a.type === 'text' || a.type === 'image')
        .map((a) => (
          <HtmlAnno key={a.id} a={a} scale={S} onRemove={() => removeAnno(a.id)} editable={!interactive} />
        ))}
    </div>
  );
}

function renderSvg(a: Annotation, S: number) {
  switch (a.type) {
    case 'highlight':
      return (
        <g key={a.id}>
          <title>{a.comment ? `💬 ${a.comment}` : a.text ?? ''}</title>
          <rect
            x={(a.x ?? 0) * S}
            y={(a.y ?? 0) * S}
            width={(a.w ?? 0) * S}
            height={(a.h ?? 0) * S}
            fill={a.color}
            opacity={0.35}
          />
        </g>
      );
    case 'underline':
    case 'strikethrough': {
      const yLine =
        a.type === 'underline' ? ((a.y ?? 0) + (a.h ?? 0) - 1) : ((a.y ?? 0) + (a.h ?? 0) * 0.55);
      return (
        <g key={a.id}>
          <title>{a.comment ? `💬 ${a.comment}` : a.text ?? ''}</title>
          <line
            x1={(a.x ?? 0) * S}
            y1={yLine * S}
            x2={((a.x ?? 0) + (a.w ?? 0)) * S}
            y2={yLine * S}
            stroke={a.color}
            strokeWidth={(a.strokeWidth ?? 2) * S}
          />
        </g>
      );
    }
    case 'whiteout':
      return (
        <rect
          key={a.id}
          x={(a.x ?? 0) * S}
          y={(a.y ?? 0) * S}
          width={(a.w ?? 0) * S}
          height={(a.h ?? 0) * S}
          fill={a.color || '#ffffff'}
        />
      );
    case 'rect':
      return (
        <rect
          key={a.id}
          x={(a.x ?? 0) * S}
          y={(a.y ?? 0) * S}
          width={(a.w ?? 0) * S}
          height={(a.h ?? 0) * S}
          fill="none"
          stroke={a.color}
          strokeWidth={(a.strokeWidth ?? 2) * S}
        />
      );
    case 'ellipse':
      return (
        <ellipse
          key={a.id}
          cx={((a.x ?? 0) + (a.w ?? 0) / 2) * S}
          cy={((a.y ?? 0) + (a.h ?? 0) / 2) * S}
          rx={(Math.abs(a.w ?? 0) / 2) * S}
          ry={(Math.abs(a.h ?? 0) / 2) * S}
          fill="none"
          stroke={a.color}
          strokeWidth={(a.strokeWidth ?? 2) * S}
        />
      );
    case 'line':
    case 'arrow':
      return (
        <g key={a.id}>
          <line
            x1={(a.x1 ?? 0) * S}
            y1={(a.y1 ?? 0) * S}
            x2={(a.x2 ?? 0) * S}
            y2={(a.y2 ?? 0) * S}
            stroke={a.color}
            strokeWidth={(a.strokeWidth ?? 2) * S}
          />
          {a.type === 'arrow' && arrowHead(a, S)}
        </g>
      );
    case 'draw':
      return (
        <polyline
          key={a.id}
          points={(a.points ?? []).map((p) => `${p.x * S},${p.y * S}`).join(' ')}
          fill="none"
          stroke={a.color}
          strokeWidth={(a.strokeWidth ?? 2) * S}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      );
    default:
      return null;
  }
}

function arrowHead(a: Annotation, S: number) {
  const x1 = a.x1 ?? 0;
  const y1 = a.y1 ?? 0;
  const x2 = a.x2 ?? 0;
  const y2 = a.y2 ?? 0;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (10 + (a.strokeWidth ?? 2));
  const pts = [Math.PI / 7, -Math.PI / 7].map((da) => {
    const hx = x2 - head * Math.cos(angle - da);
    const hy = y2 - head * Math.sin(angle - da);
    return `${hx * S},${hy * S}`;
  });
  return (
    <>
      {pts.map((p, i) => (
        <line
          key={i}
          x1={x2 * S}
          y1={y2 * S}
          x2={parseFloat(p.split(',')[0])}
          y2={parseFloat(p.split(',')[1])}
          stroke={a.color}
          strokeWidth={(a.strokeWidth ?? 2) * S}
        />
      ))}
    </>
  );
}

function renderDraftSvg(draft: Draft, color: string, sw: number, S: number) {
  if (draft.kind === 'draw') {
    return (
      <polyline
        points={draft.points.map((p) => `${p.x * S},${p.y * S}`).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={sw * S}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    );
  }
  if (draft.kind === 'lineish') {
    return (
      <line
        x1={draft.x1 * S}
        y1={draft.y1 * S}
        x2={draft.x2 * S}
        y2={draft.y2 * S}
        stroke={color}
        strokeWidth={sw * S}
      />
    );
  }
  const x = Math.min(draft.x, draft.x + draft.w) * S;
  const y = Math.min(draft.y, draft.y + draft.h) * S;
  const w = Math.abs(draft.w) * S;
  const h = Math.abs(draft.h) * S;
  if (draft.type === 'ellipse') {
    return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="none" stroke={color} strokeWidth={sw * S} />;
  }
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      fill={draft.type === 'highlight' ? color : 'none'}
      opacity={draft.type === 'highlight' ? 0.35 : 1}
      stroke={draft.type === 'highlight' ? 'none' : color}
      strokeWidth={sw * S}
    />
  );
}

function HtmlAnno({
  a,
  scale,
  onRemove,
  editable,
}: {
  a: Annotation;
  scale: number;
  onRemove: () => void;
  editable: boolean;
}) {
  const common: React.CSSProperties = {
    position: 'absolute',
    left: (a.x ?? 0) * scale,
    top: (a.y ?? 0) * scale,
    pointerEvents: editable ? 'auto' : 'none',
  };
  if (a.type === 'image' && a.dataUrl) {
    return (
      <img
        src={a.dataUrl}
        alt="assinatura"
        title="Clique duplo para remover"
        onDoubleClick={onRemove}
        style={{ ...common, width: (a.w ?? 0) * scale, height: (a.h ?? 0) * scale }}
      />
    );
  }
  if (a.type === 'note') {
    return (
      <div
        title="Clique duplo para remover"
        onDoubleClick={onRemove}
        style={{
          ...common,
          width: (a.w ?? 160) * scale,
          minHeight: (a.h ?? 70) * scale,
          background: '#fff0a8',
          border: '1px solid #c9a200',
          borderRadius: 4,
          padding: 4,
          fontSize: 10 * scale,
          color: '#222',
          overflow: 'hidden',
        }}
      >
        {a.text}
      </div>
    );
  }
  // text
  return (
    <div
      title="Clique duplo para remover"
      onDoubleClick={onRemove}
      style={{
        ...common,
        color: a.color,
        fontSize: (a.fontSize ?? 14) * scale,
        fontFamily: cssFontFamily(a.fontFamily),
        whiteSpace: 'pre',
      }}
    >
      {a.text}
    </div>
  );
}
