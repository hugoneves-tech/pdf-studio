import { GoogleGenerativeAI } from '@google/generative-ai';

const MODEL = 'gemini-2.0-flash';

function client(apiKey: string) {
  return new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: MODEL });
}

/** Trunca para não exceder limites de contexto em documentos enormes. */
function clip(text: string, max = 120_000): string {
  return text.length > max ? `${text.slice(0, max)}\n\n[...documento truncado...]` : text;
}

export async function summarizeDocument(apiKey: string, text: string): Promise<string> {
  const model = client(apiKey);
  const prompt = `És um assistente que resume documentos em português de Portugal.
Resume o documento seguinte em pontos claros: tema principal, secções e conclusões.

DOCUMENTO:
${clip(text)}`;
  const res = await model.generateContent(prompt);
  return res.response.text();
}

export async function askDocument(apiKey: string, text: string, question: string): Promise<string> {
  const model = client(apiKey);
  const prompt = `Responde à pergunta usando apenas o conteúdo do documento. Se a resposta não estiver no documento, diz isso claramente. Responde em português.

DOCUMENTO:
${clip(text)}

PERGUNTA: ${question}`;
  const res = await model.generateContent(prompt);
  return res.response.text();
}

export async function extractData(apiKey: string, text: string, instruction: string): Promise<string> {
  const model = client(apiKey);
  const prompt = `Extrai dados estruturados do documento conforme pedido. Devolve JSON válido quando fizer sentido.

PEDIDO DE EXTRAÇÃO: ${instruction || 'Extrai os campos-chave (nomes, datas, valores, entidades) em JSON.'}

DOCUMENTO:
${clip(text)}`;
  const res = await model.generateContent(prompt);
  return res.response.text();
}
