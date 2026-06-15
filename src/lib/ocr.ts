import { createWorker } from 'tesseract.js';

/**
 * OCR de uma imagem (data URL) com português + inglês.
 * Sem qualquer chave. O worker descarrega os modelos de idioma da CDN do tesseract.js.
 */
export async function ocrImage(
  dataUrl: string,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const worker = await createWorker(['por', 'eng'], 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const { data } = await worker.recognize(dataUrl);
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}
