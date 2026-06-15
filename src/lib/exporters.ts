import { Document, Packer, Paragraph, HeadingLevel, PageBreak, TextRun } from 'docx';
import ExcelJS from 'exceljs';
import pptxgen from 'pptxgenjs';
import type { PdfJsDocument } from './pdfjs';
import { extractDocLines, headingPrefix, type PageLines } from './markdown';

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const baseName = (name: string) => name.replace(/\.pdf$/i, '') || 'documento';

/**
 * .docx — uma "página" por página do PDF (quebra de página entre elas), com
 * títulos detetados pelo tamanho de letra, listas e tamanho de corpo aproximado.
 */
export async function exportDocx(pages: PageLines[], name: string) {
  const children: Paragraph[] = [];
  pages.forEach((p, pi) => {
    if (pi > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_4,
        children: [new TextRun({ text: `Página ${p.page}`, color: '888888' })],
      }),
    );
    for (const l of p.lines) {
      const isBullet = l.text.startsWith('- ') || /^[•▪◦·‣]/.test(l.text);
      const prefix = headingPrefix(l.h, p.median, isBullet);
      if (prefix === '# ') children.push(new Paragraph({ text: l.text, heading: HeadingLevel.HEADING_1 }));
      else if (prefix === '## ') children.push(new Paragraph({ text: l.text, heading: HeadingLevel.HEADING_2 }));
      else if (prefix === '### ') children.push(new Paragraph({ text: l.text, heading: HeadingLevel.HEADING_3 }));
      else if (isBullet)
        children.push(new Paragraph({ text: l.text.replace(/^[-•▪◦·‣]\s*/, ''), bullet: { level: 0 } }));
      else {
        // tamanho do corpo aproximado a partir da altura da linha (half-points)
        const sizePt = Math.min(40, Math.max(8, Math.round(l.h)));
        children.push(new Paragraph({ children: [new TextRun({ text: l.text, size: sizePt * 2 })] }));
      }
    }
  });
  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `${baseName(name)}.docx`);
}

/** .xlsx — uma linha por linha de texto (colunas Página | Texto). */
export async function exportXlsx(pages: PageLines[], name: string) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Conteúdo');
  ws.columns = [
    { header: 'Página', key: 'p', width: 10 },
    { header: 'Texto', key: 't', width: 110 },
  ];
  ws.getRow(1).font = { bold: true };
  for (const p of pages) {
    for (const l of p.lines) ws.addRow({ p: p.page, t: l.text });
  }
  const buf = await wb.xlsx.writeBuffer();
  saveBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${baseName(name)}.xlsx`,
  );
}

/** .pptx — um slide por página (título + texto da página). */
export async function exportPptx(pages: PageLines[], name: string) {
  const pptx = new pptxgen();
  pptx.defineLayout({ name: 'A4', width: 11.7, height: 8.3 });
  pptx.layout = 'A4';
  for (const p of pages) {
    const slide = pptx.addSlide();
    slide.addText(`Página ${p.page}`, { x: 0.4, y: 0.3, fontSize: 20, bold: true, color: '0B5FFF' });
    const body = p.lines.map((l) => l.text).join('\n') || '(sem texto)';
    slide.addText(body, { x: 0.4, y: 1.0, w: 10.9, h: 7.0, fontSize: 12, valign: 'top', wrap: true });
  }
  await pptx.writeFile({ fileName: `${baseName(name)}.pptx` });
}

export function exportTxt(pages: PageLines[], name: string) {
  const text = pages
    .map((p) => `=== Página ${p.page} ===\n${p.lines.map((l) => l.text).join('\n')}`)
    .join('\n\n');
  saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${baseName(name)}.txt`);
}

export function exportHtml(pages: PageLines[], name: string) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = pages
    .map((p) => {
      const lines = p.lines
        .map((l) => {
          const prefix = headingPrefix(l.h, p.median, l.text.startsWith('- '));
          if (prefix === '# ') return `<h1>${esc(l.text)}</h1>`;
          if (prefix === '## ') return `<h2>${esc(l.text)}</h2>`;
          if (prefix === '### ') return `<h3>${esc(l.text)}</h3>`;
          return `<p>${esc(l.text)}</p>`;
        })
        .join('\n');
      return `<section><hr><small>Página ${p.page}</small>\n${lines}</section>`;
    })
    .join('\n');
  const html = `<!doctype html>\n<html lang="pt"><head><meta charset="utf-8"><title>${esc(
    baseName(name),
  )}</title></head>\n<body style="max-width:800px;margin:2rem auto;font-family:system-ui">\n${body}\n</body></html>`;
  saveBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${baseName(name)}.html`);
}

/** Carrega as linhas uma vez para reutilizar em vários formatos. */
export async function loadPages(
  doc: PdfJsDocument,
  onProgress?: (page: number, total: number) => void,
): Promise<PageLines[]> {
  return extractDocLines(doc, onProgress);
}
