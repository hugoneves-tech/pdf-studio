import { usePdf } from '../state/pdfContextValue';
import { burnAnnotations } from '../lib/annotations';
import SignaturePad from './SignaturePad';
import type { SignaturePlacement } from './AnnotationLayer';

interface Props {
  pending: SignaturePlacement | null;
  setPending: (p: SignaturePlacement | null) => void;
}

export default function SignPanel({ pending, setPending }: Props) {
  const { activeDoc, updateBytes, setError, setBusy } = usePdf();

  const burn = async () => {
    if (!activeDoc || activeDoc.annotations.length === 0) {
      setError('Não há assinaturas/anotações para gravar.');
      return;
    }
    setBusy('A gravar…');
    try {
      const bytes = await burnAnnotations(activeDoc.bytes, activeDoc.annotations);
      await updateBytes(activeDoc.id, bytes);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="panel">
      <h3>Assinatura</h3>
      <SignaturePad onReady={(p) => setPending(p)} />
      {pending && <div className="banner ok">Assinatura pronta — clique no documento para a colocar.</div>}
      {pending && <button onClick={() => setPending(null)}>Cancelar colocação</button>}
      <button className="primary" onClick={burn} disabled={!activeDoc || activeDoc.annotations.length === 0}>
        Gravar no PDF ({activeDoc?.annotations.length ?? 0})
      </button>
    </div>
  );
}
