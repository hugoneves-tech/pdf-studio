import { useEffect, useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { readFormFields, fillFormFields, type FormFieldInfo, type FormValue } from '../lib/forms';

export default function FormsPanel() {
  const { activeDoc, updateBytes, setError } = usePdf();
  const [fields, setFields] = useState<FormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, FormValue>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!activeDoc) return;
    (async () => {
      setLoaded(false);
      try {
        const f = await readFormFields(activeDoc.bytes);
        if (cancelled) return;
        setFields(f);
        const init: Record<string, FormValue> = {};
        for (const fld of f) init[fld.name] = { name: fld.name, value: fld.value, checked: fld.checked };
        setValues(init);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeDoc, setError]);

  if (!activeDoc) return <div className="panel">Sem documento.</div>;

  const set = (name: string, patch: Partial<FormValue>) =>
    setValues((v) => ({ ...v, [name]: { ...v[name], name, ...patch } }));

  const apply = async (flatten: boolean) => {
    try {
      const bytes = await fillFormFields(activeDoc.bytes, Object.values(values), flatten);
      await updateBytes(activeDoc.id, bytes, true);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="panel">
      <h3>Formulários</h3>
      {!loaded && <p className="muted">A ler campos…</p>}
      {loaded && fields.length === 0 && <p className="muted">Este PDF não tem campos de formulário (AcroForm).</p>}
      {fields.map((f) => (
        <div key={f.name} className="field">
          <label>{f.name} <span className="muted">({f.kind})</span></label>
          {f.kind === 'text' && (
            <input value={values[f.name]?.value ?? ''} onChange={(e) => set(f.name, { value: e.target.value })} />
          )}
          {f.kind === 'checkbox' && (
            <input
              type="checkbox"
              checked={values[f.name]?.checked ?? false}
              onChange={(e) => set(f.name, { checked: e.target.checked })}
            />
          )}
          {(f.kind === 'radio' || f.kind === 'dropdown' || f.kind === 'optionlist') && (
            <select value={values[f.name]?.value ?? ''} onChange={(e) => set(f.name, { value: e.target.value })}>
              <option value="">—</option>
              {f.options?.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          )}
        </div>
      ))}
      {fields.length > 0 && (
        <div className="row">
          <button className="primary" onClick={() => apply(false)}>Preencher</button>
          <button onClick={() => apply(true)} title="Torna os valores permanentes (não editáveis)">Preencher e fixar</button>
        </div>
      )}
    </div>
  );
}
