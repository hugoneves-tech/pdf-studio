import type { PdfJsDocument } from './pdfjs';

/**
 * Render a single page of a pdf.js document onto a canvas at the given scale.
 * Returns the canvas (caller decides what to do with it).
 */
export async function renderPageToCanvas(
  doc: PdfJsDocument,
  pageNumber: number,
  scale: number,
  canvas?: HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const target = canvas ?? document.createElement('canvas');
  const ctx = target.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context indisponível');

  const ratio = window.devicePixelRatio || 1;
  target.width = Math.floor(viewport.width * ratio);
  target.height = Math.floor(viewport.height * ratio);
  target.style.width = `${Math.floor(viewport.width)}px`;
  target.style.height = `${Math.floor(viewport.height)}px`;

  await page.render({
    canvas: target,
    canvasContext: ctx,
    viewport,
    transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
  }).promise;

  return target;
}

/** Render a page to a PNG data URL (used for thumbnails and OCR input). */
export async function renderPageToDataUrl(
  doc: PdfJsDocument,
  pageNumber: number,
  scale: number,
): Promise<string> {
  const canvas = await renderPageToCanvas(doc, pageNumber, scale);
  return canvas.toDataURL('image/png');
}
