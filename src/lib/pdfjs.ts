import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfJsDocument = Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;

/**
 * Load a pdf.js document from raw bytes. pdf.js detaches (neuters) the
 * underlying ArrayBuffer, so we always hand it a private copy and keep the
 * source bytes intact for pdf-lib operations.
 */
export async function loadPdfJs(bytes: Uint8Array): Promise<PdfJsDocument> {
  const copy = bytes.slice(0);
  const task = pdfjsLib.getDocument({ data: copy });
  return task.promise;
}

export { pdfjsLib };
