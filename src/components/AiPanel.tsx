import { useState } from 'react';
import { usePdf } from '../state/pdfContextValue';
import { loadApiKey, saveApiKey, clearApiKey, looksLikeValidKey } from '../state/apiKeyStore';
import { extractAllText } from '../lib/textExtract';
import { summarizeDocument, askDocument, extractData } from '../lib/gemini';

type Fn = 'summary' | 'ask' | 'extract';

export default function AiPanel() {
  const { activeDoc } = usePdf();
  // Inicializa a partir do armazenamento uma única vez (lazy initializer).
  const [initial] = useState(loadApiKey);
  const [key, setKey] = useState(initial.key);
  const [persist, setPersist] = useState(initial.persist);
  const [savedKey, setSavedKey] = useState(initial.key);
  const [show, setShow] = useState(false);

  const [fn, setFn] = useState<Fn>('summary');
  const [question, setQuestion] = useState('');
  const [extractInstr, setExtractInstr] = useState('');
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const valid = looksLikeValidKey(savedKey);

  const onSave = () => {
    saveApiKey(key, persist);
    setSavedKey(key.trim());
    setErr(null);
  };
  const onClear = () => {
    clearApiKey();
    setKey('');
    setSavedKey('');
  };

  const run = async () => {
    if (!activeDoc || !valid) return;
    setRunning(true);
    setErr(null);
    setOutput('');
    try {
      const text = await extractAllText(activeDoc.jsDoc);
      if (!text.trim()) {
        setErr('Não foi possível extrair texto deste PDF (poderá ser digitalizado — use o OCR primeiro).');
        return;
      }
      let res = '';
      if (fn === 'summary') res = await summarizeDocument(savedKey, text);
      else if (fn === 'ask') res = await askDocument(savedKey, text, question);
      else res = await extractData(savedKey, text, extractInstr);
      setOutput(res);
    } catch (e) {
      setErr(`Erro da API Gemini: ${(e as Error).message}`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="panel">
      <h3>Assistente de IA (Gemini)</h3>

      <div className="ai-key">
        <label>Chave da API Google Gemini</label>
        <div className="row">
          <input
            type={show ? 'text' : 'password'}
            placeholder="AIza…"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoComplete="off"
          />
          <button onClick={() => setShow((s) => !s)} title="Mostrar/ocultar">{show ? '🙈' : '👁'}</button>
        </div>
        <label className="check">
          <input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} />
          Guardar a chave neste dispositivo
        </label>
        <p className="muted small">
          {persist
            ? 'A chave fica guardada no navegador deste dispositivo (localStorage).'
            : 'A chave fica apenas em memória da sessão e é descartada ao fechar o separador (recomendado em PC público).'}
        </p>
        <div className="row">
          <button className="primary" onClick={onSave} disabled={!key.trim()}>Guardar chave</button>
          {savedKey && <button onClick={onClear}>Remover</button>}
        </div>
        {savedKey && !valid && <div className="banner warn">A chave guardada não tem o formato esperado (deve começar por “AIza”).</div>}
        {valid && <div className="banner ok">Chave válida — funções de IA ativas.</div>}
      </div>

      <fieldset className="ai-fns" disabled={!valid}>
        {!valid && <p className="muted">As funções de IA requerem uma chave Gemini válida. O resto da aplicação funciona sem chave.</p>}
        <div className="seg">
          <button className={fn === 'summary' ? 'on' : ''} onClick={() => setFn('summary')}>Resumo</button>
          <button className={fn === 'ask' ? 'on' : ''} onClick={() => setFn('ask')}>Perguntar</button>
          <button className={fn === 'extract' ? 'on' : ''} onClick={() => setFn('extract')}>Extrair dados</button>
        </div>

        {fn === 'ask' && (
          <input placeholder="A sua pergunta sobre o documento" value={question} onChange={(e) => setQuestion(e.target.value)} />
        )}
        {fn === 'extract' && (
          <input
            placeholder="O que extrair? (ex.: nomes, datas, valores em JSON)"
            value={extractInstr}
            onChange={(e) => setExtractInstr(e.target.value)}
          />
        )}

        <button
          className="primary"
          onClick={run}
          disabled={!activeDoc || running || (fn === 'ask' && !question.trim())}
        >
          {running ? 'A processar…' : 'Executar'}
        </button>
        {!activeDoc && <p className="muted">Abra um documento para usar a IA.</p>}
      </fieldset>

      {err && <div className="banner error">{err}</div>}
      {output && <textarea className="ai-out" readOnly value={output} rows={14} />}
    </div>
  );
}
