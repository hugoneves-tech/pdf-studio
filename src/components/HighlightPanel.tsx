import { usePdf } from '../state/pdfContextValue';
import { burnAnnotations } from '../lib/annotations';

interface Props {
  highlightColor: string;
  setHighlightColor: (c: string) => void;
  onJumpToPage: (page: number) => void;
}

interface MarkEntry {
  group: string;
  page: number;
  text: string;
  comment: string;
}

export default function HighlightPanel({ highlightColor, setHighlightColor, onJumpToPage }: Props) {
  const { activeDoc, setAnnotations, updateBytes, setError, setBusy } = usePdf();

  if (!activeDoc) return <div className="panel">Sem documento.</div>;
  const doc = activeDoc;

  // Comentários únicos por grupo (comment definido, incl. vazio).
  const seen = new Set<string>();
  const comments: MarkEntry[] = [];
  for (const a of doc.annotations) {
    if (a.comment !== undefined && a.group && !seen.has(a.group)) {
      seen.add(a.group);
      comments.push({ group: a.group, page: a.page + 1, text: a.text ?? '', comment: a.comment });
    }
  }

  const deleteGroup = (group: string) =>
    setAnnotations(doc.id, doc.annotations.filter((a) => a.group !== group));

  const updateComment = (group: string, value: string) =>
    setAnnotations(
      doc.id,
      doc.annotations.map((a) => (a.group === group ? { ...a, comment: value } : a)),
    );

  const markupCount = doc.annotations.filter(
    (a) => a.type === 'highlight' || a.type === 'underline' || a.type === 'strikethrough',
  ).length;

  const exportComments = () => {
    const lines = comments.map((c) => `Página ${c.page}\nTexto: ${c.text}\nComentário: ${c.comment}\n`);
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comentarios-${doc.name.replace(/\.pdf$/i, '')}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const burn = async () => {
    if (markupCount === 0) {
      setError('Não há marcações para gravar.');
      return;
    }
    setBusy('A gravar marcações no PDF…');
    try {
      const bytes = await burnAnnotations(doc.bytes, doc.annotations);
      await updateBytes(doc.id, bytes);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="panel">
      <h3>Realçar, sublinhar, rasurar e comentar</h3>
      <p className="muted small">
        Selecione texto no documento com o rato. No botão que aparece escolha 🖍 Realçar, <u>S</u> Sublinhar,{' '}
        <s>R</s> Rasurar, ou 💬 (realça e adiciona um comentário editável aqui ao lado).
      </p>
      <div className="field">
        <label>Cor da marcação</label>
        <input type="color" value={highlightColor} onChange={(e) => setHighlightColor(e.target.value)} />
      </div>

      <h4>Comentários ({comments.length})</h4>
      {comments.length === 0 && <p className="muted small">Ainda não há comentários.</p>}
      <ul className="comment-list">
        {comments.map((c) => (
          <li key={c.group} className="comment-item">
            <div className="comment-head">
              <button className="link" onClick={() => onJumpToPage(c.page)}>
                Pág. {c.page}
              </button>
              <button onClick={() => deleteGroup(c.group)} title="Apagar comentário e marcação">
                🗑
              </button>
            </div>
            {c.text && <div className="comment-quote">“{c.text.slice(0, 120)}”</div>}
            <textarea
              className="comment-edit"
              placeholder="Escreva o comentário…"
              value={c.comment}
              autoFocus={c.comment === ''}
              rows={2}
              onChange={(e) => updateComment(c.group, e.target.value)}
            />
          </li>
        ))}
      </ul>

      <div className="row">
        {comments.length > 0 && <button onClick={exportComments}>Exportar comentários</button>}
        <button className="primary" onClick={burn} disabled={markupCount === 0}>
          Gravar marcações no PDF ({markupCount})
        </button>
      </div>
    </div>
  );
}
