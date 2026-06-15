import { useRef, useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { mergePdf, extractRange, insertPdfAfter } from '../lib/pageOps';

interface Props {
  currentPage: number;
}

export default function PagesPanel({ currentPage }: Props) {
  const { activeDoc, updateBytes, readFileBytes, setError } = usePdf();
  const mergeInput = useRef<HTMLInputElement>(null);
  const insertInput = useRef<HTMLInputElement>(null);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);

  if (!activeDoc) return <div className="panel">Sem documento.</div>;
  const doc = activeDoc;

  const onMerge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const other = await readFileBytes(file);
      await updateBytes(doc.id, await mergePdf(doc.bytes, other), true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const onInsert = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const other = await readFileBytes(file);
      await updateBytes(doc.id, await insertPdfAfter(doc.bytes, other, currentPage - 1), true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const onSplit = async () => {
    const f = Math.max(1, Math.min(from, doc.numPages)) - 1;
    const t = Math.max(1, Math.min(to, doc.numPages)) - 1;
    if (t < f) {
      setError('Intervalo inválido.');
      return;
    }
    try {
      const bytes = await extractRange(doc.bytes, f, t);
      const blob = new Blob([bytes.slice(0) as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.name.replace(/\.pdf$/i, '')}_p${f + 1}-${t + 1}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="panel">
      <h3>Operações de páginas</h3>
      <p className="muted small">Reordenar (arrastar), rodar, apagar e inserir página em branco fazem-se nas miniaturas à esquerda.</p>

      <h4>Juntar</h4>
      <button className="primary" onClick={() => mergeInput.current?.click()}>Juntar outro PDF (no fim)</button>
      <input ref={mergeInput} type="file" accept="application/pdf" hidden onChange={onMerge} />

      <h4>Inserir PDF</h4>
      <button onClick={() => insertInput.current?.click()}>Inserir PDF após a página {currentPage}</button>
      <input ref={insertInput} type="file" accept="application/pdf" hidden onChange={onInsert} />

      <h4>Dividir / extrair</h4>
      <div className="row">
        <label>De <input type="number" min={1} max={doc.numPages} value={from} onChange={(e) => setFrom(+e.target.value)} /></label>
        <label>Até <input type="number" min={1} max={doc.numPages} value={to} onChange={(e) => setTo(+e.target.value)} /></label>
      </div>
      <button className="primary" onClick={onSplit}>Extrair intervalo para novo PDF</button>
    </div>
  );
}
