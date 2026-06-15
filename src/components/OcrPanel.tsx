import { useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { renderPageToDataUrl } from '../lib/render';
import { ocrImage } from '../lib/ocr';

interface Props {
  currentPage: number;
}

export default function OcrPanel({ currentPage }: Props) {
  const { activeDoc } = usePdf();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const runOcr = async () => {
    if (!activeDoc) return;
    setRunning(true);
    setErr(null);
    setText('');
    setProgress(0);
    try {
      const img = await renderPageToDataUrl(activeDoc.jsDoc, currentPage, 2);
      const result = await ocrImage(img, setProgress);
      setText(result || '(sem texto reconhecido)');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const download = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ocr-pagina-${currentPage}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="panel">
      <h3>OCR (português + inglês)</h3>
      <p className="muted">Reconhece o texto da página atual. Funciona sem qualquer chave.</p>
      <button className="primary" disabled={!activeDoc || running} onClick={runOcr}>
        {running ? `A reconhecer… ${progress}%` : `Reconhecer página ${currentPage}`}
      </button>
      {err && <div className="banner error">{err}</div>}
      {text && (
        <>
          <textarea className="ocr-out" readOnly value={text} rows={12} />
          <div className="row">
            <button onClick={() => navigator.clipboard.writeText(text)}>Copiar</button>
            <button onClick={download}>Descarregar .txt</button>
          </div>
        </>
      )}
    </div>
  );
}
