import { usePdf } from '../state/pdfContextValue';
import { burnAnnotations } from '../lib/annotations';

export default function EditTextPanel() {
  const { activeDoc, updateBytes, setError, setBusy } = usePdf();

  if (!activeDoc) return <div className="panel">Sem documento.</div>;
  const doc = activeDoc;

  const editCount = doc.annotations.filter((a) => a.type === 'whiteout').length;

  const burn = async () => {
    if (doc.annotations.length === 0) {
      setError('Não há edições para gravar.');
      return;
    }
    setBusy('A gravar edições no PDF…');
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
      <h3>Editar texto</h3>
      <p className="muted small">
        Clique numa linha de texto do documento para a editar. O texto original fica coberto a branco e é
        substituído pelo que escrever. Prima <b>Enter</b> para confirmar ou <b>Esc</b> para cancelar.
      </p>
      <p className="muted small">
        Nota: funciona melhor em fundos brancos. Para reposicionar/ajustar livremente, use também o modo
        <b> Anotar → Texto</b>.
      </p>
      <button className="primary" onClick={burn} disabled={editCount === 0}>
        Gravar edições no PDF ({editCount})
      </button>
    </div>
  );
}
