import type { PdfJsDocument } from './pdfjs';

/** Extract the text of a single page via pdf.js. */
export async function extractPageText(doc: PdfJsDocument, pageNumber: number): Promise<string> {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  return content.items
    .map((it) => ('str' in it ? it.str : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract the full document text (page by page). */
export async function extractAllText(doc: PdfJsDocument): Promise<string> {
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const t = await extractPageText(doc, i);
    parts.push(`--- Página ${i} ---\n${t}`);
  }
  return parts.join('\n\n');
}
