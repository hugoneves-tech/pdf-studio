import { usePdf } from '../state/pdfContextValue';
import { burnAnnotations, type AnnotationType } from '../lib/annotations';

const TOOLS: { type: AnnotationType; label: string; icon: string }[] = [
  { type: 'highlight', label: 'Realce', icon: '▭' },
  { type: 'note', label: 'Nota', icon: '🗒' },
  { type: 'draw', label: 'Desenho livre', icon: '✎' },
  { type: 'line', label: 'Linha', icon: '／' },
  { type: 'arrow', label: 'Seta', icon: '↗' },
  { type: 'rect', label: 'Retângulo', icon: '▢' },
  { type: 'ellipse', label: 'Elipse', icon: '◯' },
  { type: 'text', label: 'Texto', icon: 'T' },
];

interface Props {
  tool: AnnotationType | null;
  setTool: (t: AnnotationType | null) => void;
  color: string;
  setColor: (c: string) => void;
  strokeWidth: number;
  setStrokeWidth: (n: number) => void;
  fontSize: number;
  setFontSize: (n: number) => void;
}

export default function AnnotatePanel({
  tool,
  setTool,
  color,
  setColor,
  strokeWidth,
  setStrokeWidth,
  fontSize,
  setFontSize,
}: Props) {
  const { activeDoc, updateBytes, setError, setBusy } = usePdf();

  const burn = async () => {
    if (!activeDoc) return;
    if (activeDoc.annotations.length === 0) {
      setError('Não há anotações para gravar.');
      return;
    }
    setBusy('A gravar anotações…');
    try {
      const bytes = await burnAnnotations(activeDoc.bytes, activeDoc.annotations);
      await updateBytes(activeDoc.id, bytes); // limpa anotações (já fixadas)
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="panel">
      <h3>Anotações</h3>
      <div className="tool-grid">
        {TOOLS.map((t) => (
          <button
            key={t.type}
            className={`tool-btn ${tool === t.type ? 'on' : ''}`}
            onClick={() => setTool(tool === t.type ? null : t.type)}
            title={t.label}
          >
            <span className="tool-ic">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="field">
        <label>Cor</label>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      <div className="field">
        <label>Espessura: {strokeWidth}px</label>
        <input type="range" min={1} max={12} value={strokeWidth} onChange={(e) => setStrokeWidth(+e.target.value)} />
      </div>
      <div className="field">
        <label>Tamanho do texto: {fontSize}pt</label>
        <input type="range" min={8} max={48} value={fontSize} onChange={(e) => setFontSize(+e.target.value)} />
      </div>

      <p className="muted small">
        {tool ? `Ferramenta ativa: desenhe sobre o documento.` : 'Escolha uma ferramenta para começar a anotar.'}
        {' '}Clique duplo numa nota/texto/assinatura para remover.
      </p>

      <button className="primary" onClick={burn} disabled={!activeDoc || activeDoc.annotations.length === 0}>
        Gravar anotações no PDF ({activeDoc?.annotations.length ?? 0})
      </button>
    </div>
  );
}
