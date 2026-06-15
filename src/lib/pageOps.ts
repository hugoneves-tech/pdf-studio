import { PDFDocument, degrees } from 'pdf-lib';

/** Load a pdf-lib document from bytes (kept private to each op). */
async function load(bytes: Uint8Array): Promise<PDFDocument> {
  return PDFDocument.load(bytes.slice(0));
}

async function save(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save();
}

/** Reorder pages. `order` is the new sequence of 0-based original indices. */
export async function reorderPages(bytes: Uint8Array, order: number[]): Promise<Uint8Array> {
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, order);
  copied.forEach((p) => out.addPage(p));
  return save(out);
}

/** Rotate a single page by a delta (degrees, multiple of 90). */
export async function rotatePage(bytes: Uint8Array, index: number, delta: number): Promise<Uint8Array> {
  const doc = await load(bytes);
  const page = doc.getPage(index);
  const current = page.getRotation().angle;
  page.setRotation(degrees((current + delta) % 360));
  return save(doc);
}

/** Delete pages by 0-based index. */
export async function deletePages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const doc = await load(bytes);
  const toRemove = [...new Set(indices)].sort((a, b) => b - a);
  for (const i of toRemove) doc.removePage(i);
  return save(doc);
}

/** Insert a blank page after `afterIndex` (-1 = at start). Uses size of neighbour. */
export async function insertBlankPage(bytes: Uint8Array, afterIndex: number): Promise<Uint8Array> {
  const doc = await load(bytes);
  const ref = doc.getPageCount() > 0 ? doc.getPage(Math.max(0, afterIndex)) : null;
  const size: [number, number] = ref ? [ref.getWidth(), ref.getHeight()] : [595.28, 841.89];
  doc.insertPage(afterIndex + 1, size);
  return save(doc);
}

/** Insert all pages of another PDF after `afterIndex`. */
export async function insertPdfAfter(
  bytes: Uint8Array,
  other: Uint8Array,
  afterIndex: number,
): Promise<Uint8Array> {
  const doc = await load(bytes);
  const src = await load(other);
  const indices = src.getPageIndices();
  const copied = await doc.copyPages(src, indices);
  copied.forEach((p, i) => doc.insertPage(afterIndex + 1 + i, p));
  return save(doc);
}

/** Append another PDF at the end (merge). */
export async function mergePdf(bytes: Uint8Array, other: Uint8Array): Promise<Uint8Array> {
  const doc = await load(bytes);
  const src = await load(other);
  const copied = await doc.copyPages(src, src.getPageIndices());
  copied.forEach((p) => doc.addPage(p));
  return save(doc);
}

/** Extract a range of pages (0-based, inclusive) into a new PDF (split). */
export async function extractRange(bytes: Uint8Array, from: number, to: number): Promise<Uint8Array> {
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const indices: number[] = [];
  for (let i = from; i <= to; i++) indices.push(i);
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return save(out);
}

/** Number of pages in a PDF. */
export async function pageCount(bytes: Uint8Array): Promise<number> {
  const doc = await load(bytes);
  return doc.getPageCount();
}
