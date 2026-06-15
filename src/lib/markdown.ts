import type { PdfJsDocument } from './pdfjs';

interface LineAgg {
  y: number;
  h: number;
  x: number;
  parts: string[];
}

export interface DocLine {
  text: string;
  h: number;
}
export interface PageLines {
  page: number; // 1-based
  lines: DocLine[];
  median: number; // altura mediana do corpo (para detetar títulos)
}

/**
 * Extrai o texto do PDF reconstruído por linhas (posição vertical), com a
 * altura de cada linha. Base partilhada por Markdown e pelas exportações.
 */
export async function extractDocLines(
  doc: PdfJsDocument,
  onProgress?: (page: number, total: number) => void,
): Promise<PageLines[]> {
  const out: PageLines[] = [];
  const total = doc.numPages;

  for (let i = 1; i <= total; i++) {
    onProgress?.(i, total);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();

    const textItems = content.items.filter((it) => 'str' in it) as Array<{
      str: string;
      transform: number[];
      height: number;
    }>;
    const mapped = textItems.map((it) => {
      const t = it.transform;
      const h = it.height || Math.hypot(t[1], t[3]) || 12;
      return { str: it.str, x: t[4], y: t[5], h };
    });
    mapped.sort((a, b) => b.y - a.y || a.x - b.x);

    const lines: LineAgg[] = [];
    let cur: LineAgg | null = null;
    for (const m of mapped) {
      const tol = Math.max(3, (cur?.h ?? m.h) * 0.5);
      if (!cur || Math.abs(cur.y - m.y) > tol) {
        cur = { y: m.y, h: m.h, x: m.x, parts: [] };
        lines.push(cur);
      }
      cur.parts.push(m.str);
      cur.h = Math.max(cur.h, m.h);
    }

    const docLines = lines
      .map((l) => ({ text: l.parts.join('').replace(/\s+/g, ' ').trim(), h: l.h }))
      .filter((l) => l.text.length > 0);
    const heights = docLines.map((l) => l.h).sort((a, b) => a - b);
    const median = heights[Math.floor(heights.length / 2)] || 12;

    out.push({ page: i, lines: docLines, median });
  }
  return out;
}

/** Nível de título Markdown (#/##/###) ou '' para corpo, a partir da altura relativa. */
export function headingPrefix(h: number, median: number, isBullet: boolean): string {
  if (isBullet) return '';
  if (h >= median * 1.7) return '# ';
  if (h >= median * 1.35) return '## ';
  if (h >= median * 1.15) return '### ';
  return '';
}

/** Conversão PDF -> Markdown 100% no browser. */
export async function pdfToMarkdown(
  doc: PdfJsDocument,
  onProgress?: (page: number, total: number) => void,
): Promise<string> {
  const pages = await extractDocLines(doc, onProgress);
  const out: string[] = [];

  for (const p of pages) {
    if (p.lines.length === 0) {
      out.push(`<!-- Página ${p.page} (sem texto extraível) -->`);
      continue;
    }
    const md: string[] = [`<!-- Página ${p.page} -->`, ''];
    for (const l of p.lines) {
      const text = l.text.replace(/^[•▪◦·‣]\s*/, '- ');
      const isBullet = text.startsWith('- ');
      md.push(headingPrefix(l.h, p.median, isBullet) + text);
    }
    out.push(md.join('\n'));
  }
  return out.join('\n\n---\n\n').replace(/\n{3,}/g, '\n\n').trim();
}
