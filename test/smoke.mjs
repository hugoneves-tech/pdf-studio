// Smoke test (headless) das funções de pdf-lib: page ops, formulários, anotações.
// Corre com: node --experimental-strip-types test/smoke.mjs
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  pageCount,
  reorderPages,
  rotatePage,
  deletePages,
  insertBlankPage,
  mergePdf,
  extractRange,
  insertPdfAfter,
} from '../src/lib/pageOps.ts';
import { readFormFields, fillFormFields } from '../src/lib/forms.ts';
import { burnAnnotations } from '../src/lib/annotations.ts';

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}`);
  }
}

async function makeTestPdf(pages = 3, withForm = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`Pagina de teste ${i + 1}`, { x: 60, y: 760, size: 24, font, color: rgb(0, 0, 0) });
    p.drawText('Conteudo de exemplo para OCR e extracao de texto.', { x: 60, y: 720, size: 12, font });
  }
  if (withForm) {
    const form = doc.getForm();
    const tf = form.createTextField('nome');
    tf.addToPage(doc.getPage(0), { x: 60, y: 650, width: 200, height: 24 });
    const cb = form.createCheckBox('aceito');
    cb.addToPage(doc.getPage(0), { x: 60, y: 610, width: 16, height: 16 });
  }
  return doc.save();
}

async function main() {
  console.log('== Page operations ==');
  const base = await makeTestPdf(3);
  check('pageCount = 3', (await pageCount(base)) === 3);

  const reordered = await reorderPages(base, [2, 0, 1]);
  check('reorder mantém 3 páginas', (await pageCount(reordered)) === 3);

  const rotated = await rotatePage(base, 0, 90);
  const rdoc = await PDFDocument.load(rotated);
  check('rotate aplica 90°', rdoc.getPage(0).getRotation().angle === 90);

  const deleted = await deletePages(base, [1]);
  check('delete remove 1 página (3->2)', (await pageCount(deleted)) === 2);

  const inserted = await insertBlankPage(base, 0);
  check('insertBlankPage adiciona 1 (3->4)', (await pageCount(inserted)) === 4);

  const other = await makeTestPdf(2);
  const merged = await mergePdf(base, other);
  check('merge junta (3+2=5)', (await pageCount(merged)) === 5);

  const insAfter = await insertPdfAfter(base, other, 0);
  check('insertPdfAfter junta (3+2=5)', (await pageCount(insAfter)) === 5);

  const range = await extractRange(base, 0, 1);
  check('extractRange 0-1 = 2 páginas', (await pageCount(range)) === 2);

  console.log('== Formulários ==');
  const formPdf = await makeTestPdf(1, true);
  const fields = await readFormFields(formPdf);
  check('lê 2 campos (texto + checkbox)', fields.length === 2);
  check('deteta campo de texto "nome"', fields.some((f) => f.name === 'nome' && f.kind === 'text'));
  const filled = await fillFormFields(
    formPdf,
    [
      { name: 'nome', value: 'João Teste' },
      { name: 'aceito', value: '', checked: true },
    ],
    false,
  );
  const after = await readFormFields(filled);
  check('preenche campo de texto', after.find((f) => f.name === 'nome')?.value === 'João Teste');
  check('marca checkbox', after.find((f) => f.name === 'aceito')?.checked === true);
  const flattened = await fillFormFields(formPdf, [{ name: 'nome', value: 'Fixo' }], true);
  check('flatten remove campos editáveis', (await readFormFields(flattened)).length === 0);

  console.log('== Anotações (burn-in) ==');
  const annos = [
    { id: 'a1', page: 0, type: 'highlight', color: '#ffeb3b', x: 50, y: 50, w: 200, h: 30 },
    { id: 'a2', page: 0, type: 'rect', color: '#ff0000', x: 50, y: 100, w: 100, h: 60, strokeWidth: 2 },
    { id: 'a3', page: 0, type: 'arrow', color: '#0000ff', x1: 60, y1: 200, x2: 200, y2: 260, strokeWidth: 3 },
    { id: 'a4', page: 0, type: 'draw', color: '#00aa00', strokeWidth: 2, points: [{ x: 60, y: 300 }, { x: 120, y: 320 }, { x: 180, y: 300 }] },
    { id: 'a5', page: 0, type: 'text', color: '#000000', x: 60, y: 360, text: 'Texto sobreposto', fontSize: 16 },
    { id: 'a6', page: 0, type: 'note', color: '#000000', x: 60, y: 400, w: 160, h: 70, text: 'Nota de teste' },
  ];
  const burned = await burnAnnotations(base, annos);
  check('burn-in devolve PDF válido', burned.length > base.length);
  const bdoc = await PDFDocument.load(burned);
  check('burn-in mantém nº de páginas', bdoc.getPageCount() === 3);

  // assinatura como imagem PNG
  const sigDoc = await PDFDocument.create();
  sigDoc.addPage([200, 80]);
  const sigPng = await makePngDataUrl();
  const withSig = await burnAnnotations(base, [
    { id: 's1', page: 0, type: 'image', color: '#000', x: 60, y: 500, w: 120, h: 40, dataUrl: sigPng },
  ]);
  check('burn-in de assinatura (imagem) ok', withSig.length > base.length);

  console.log(`\nResultado: ${pass} passou, ${fail} falhou`);
  process.exit(fail === 0 ? 0 : 1);
}

// PNG 1x1 transparente -> data URL (suficiente para embedPng)
async function makePngDataUrl() {
  // PNG mínimo 2x2 vermelho (base64)
  return (
    'data:image/png;base64,' +
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEYBxVSAAAH9YEAxN2BqkAAAAASUVORK5CYII='
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
