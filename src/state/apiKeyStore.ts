/**
 * Gemini API key storage.
 *
 * - "Guardar neste dispositivo" ON  -> localStorage (persiste entre sessões)
 * - "Guardar neste dispositivo" OFF -> sessionStorage (descartada ao fechar o separador)
 *
 * A chave NUNCA está em código. Default: OFF (seguro em PC público).
 */

const KEY = 'pdf-studio:gemini-key';
const PERSIST_FLAG = 'pdf-studio:gemini-persist';

export interface ApiKeyState {
  key: string;
  persist: boolean;
}

export function loadApiKey(): ApiKeyState {
  // localStorage tem prioridade (utilizador escolheu persistir).
  const local = localStorage.getItem(KEY);
  if (local) return { key: local, persist: true };
  const session = sessionStorage.getItem(KEY);
  if (session) return { key: session, persist: false };
  return { key: '', persist: localStorage.getItem(PERSIST_FLAG) === '1' };
}

export function saveApiKey(key: string, persist: boolean): void {
  // Limpa ambos antes de escrever no destino correto.
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.setItem(PERSIST_FLAG, persist ? '1' : '0');
    return;
  }
  if (persist) {
    localStorage.setItem(KEY, trimmed);
    localStorage.setItem(PERSIST_FLAG, '1');
  } else {
    sessionStorage.setItem(KEY, trimmed);
    localStorage.setItem(PERSIST_FLAG, '0');
  }
}

export function clearApiKey(): void {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}

/** Validação de formato (não chama a rede). As chaves Gemini começam por "AIza". */
export function looksLikeValidKey(key: string): boolean {
  const k = key.trim();
  return k.length >= 30 && /^AIza[0-9A-Za-z_-]+$/.test(k);
}
