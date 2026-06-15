import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';

export type FontFamily = 'Helvetica' | 'Times' | 'Courier';

export const FONT_FAMILIES: FontFamily[] = ['Helvetica', 'Times', 'Courier'];

export function cssFontFamily(family?: FontFamily): string {
  if (family === 'Times') return '"Times New Roman", Times, serif';
  if (family === 'Courier') return '"Courier New", Courier, monospace';
  return 'Helvetica, Arial, sans-serif';
}

export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'whiteout'
  | 'note'
  | 'draw'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'text'
  | 'image';

export interface Point {
  x: number;
  y: number;
}

/**
 * Annotation. Todas as coordenadas estão em PONTOS PDF a partir do canto
 * superior esquerdo da página (não escalados). O viewer multiplica pela escala;
 * o burn-in converte y para o sistema do pdf-lib (origem em baixo).
 */
export interface Annotation {
  id: string;
  page: number; // 0-based
  type: AnnotationType;
  color: string; // hex "#rrggbb"
  // rect-based (highlight, rect, ellipse)
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  // line / arrow
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  // free draw
  points?: Point[];
  // note / text / texto realçado
  text?: string;
  fontSize?: number;
  fontFamily?: FontFamily;
  // image (assinatura)
  dataUrl?: string;
  strokeWidth?: number;
  // comentário associado (ex.: realce de texto comentado)
  comment?: string;
  // grupo (vários retângulos de realce da mesma seleção de texto)
  group?: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0, g: 0, b: 0 };
  const n = parseInt(m[1], 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/** Grava (burn-in) as anotações nos bytes do PDF, devolvendo novos bytes. */
export async function burnAnnotations(
  bytes: Uint8Array,
  annotations: Annotation[],
): Promise<Uint8Array> {
  if (annotations.length === 0) return bytes;
  const doc = await PDFDocument.load(bytes.slice(0));
  const pages = doc.getPages();

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (family?: FontFamily): Promise<PDFFont> => {
    const key = family ?? 'Helvetica';
    if (!fontCache.has(key)) {
      const std =
        key === 'Times' ? StandardFonts.TimesRoman : key === 'Courier' ? StandardFonts.Courier : StandardFonts.Helvetica;
      fontCache.set(key, await doc.embedFont(std));
    }
    return fontCache.get(key)!;
  };

  for (const a of annotations) {
    const page = pages[a.page];
    if (!page) continue;
    const ph = page.getHeight();
    const c = hexToRgb(a.color);
    const color = rgb(c.r, c.g, c.b);
    const sw = a.strokeWidth ?? 2;
    // converte y (top-left) -> pdf (bottom-left)
    const ty = (y: number) => ph - y;

    switch (a.type) {
      case 'highlight':
        page.drawRectangle({
          x: a.x ?? 0,
          y: ty((a.y ?? 0) + (a.h ?? 0)),
          width: a.w ?? 0,
          height: a.h ?? 0,
          color,
          opacity: 0.35,
        });
        // marcador de comentário no canto superior direito do realce
        if (a.comment) {
          page.drawCircle({
            x: (a.x ?? 0) + (a.w ?? 0),
            y: ty(a.y ?? 0),
            size: 3,
            color: rgb(0.85, 0.2, 0.2),
          });
        }
        break;
      case 'underline': {
        const yb = (a.y ?? 0) + (a.h ?? 0) - 1;
        page.drawLine({
          start: { x: a.x ?? 0, y: ty(yb) },
          end: { x: (a.x ?? 0) + (a.w ?? 0), y: ty(yb) },
          thickness: sw,
          color,
        });
        if (a.comment) page.drawCircle({ x: (a.x ?? 0) + (a.w ?? 0), y: ty(a.y ?? 0), size: 3, color: rgb(0.85, 0.2, 0.2) });
        break;
      }
      case 'strikethrough': {
        const ym = (a.y ?? 0) + (a.h ?? 0) * 0.55;
        page.drawLine({
          start: { x: a.x ?? 0, y: ty(ym) },
          end: { x: (a.x ?? 0) + (a.w ?? 0), y: ty(ym) },
          thickness: sw,
          color,
        });
        if (a.comment) page.drawCircle({ x: (a.x ?? 0) + (a.w ?? 0), y: ty(a.y ?? 0), size: 3, color: rgb(0.85, 0.2, 0.2) });
        break;
      }
      case 'whiteout':
        page.drawRectangle({
          x: a.x ?? 0,
          y: ty((a.y ?? 0) + (a.h ?? 0)),
          width: a.w ?? 0,
          height: a.h ?? 0,
          color,
        });
        break;
      case 'rect':
        page.drawRectangle({
          x: a.x ?? 0,
          y: ty((a.y ?? 0) + (a.h ?? 0)),
          width: a.w ?? 0,
          height: a.h ?? 0,
          borderColor: color,
          borderWidth: sw,
        });
        break;
      case 'ellipse':
        page.drawEllipse({
          x: (a.x ?? 0) + (a.w ?? 0) / 2,
          y: ty((a.y ?? 0) + (a.h ?? 0) / 2),
          xScale: Math.abs(a.w ?? 0) / 2,
          yScale: Math.abs(a.h ?? 0) / 2,
          borderColor: color,
          borderWidth: sw,
        });
        break;
      case 'line':
        page.drawLine({
          start: { x: a.x1 ?? 0, y: ty(a.y1 ?? 0) },
          end: { x: a.x2 ?? 0, y: ty(a.y2 ?? 0) },
          thickness: sw,
          color,
        });
        break;
      case 'arrow': {
        const x1 = a.x1 ?? 0;
        const y1 = a.y1 ?? 0;
        const x2 = a.x2 ?? 0;
        const y2 = a.y2 ?? 0;
        page.drawLine({ start: { x: x1, y: ty(y1) }, end: { x: x2, y: ty(y2) }, thickness: sw, color });
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const head = 10 + sw;
        for (const da of [Math.PI / 7, -Math.PI / 7]) {
          const hx = x2 - head * Math.cos(angle - da);
          const hy = y2 - head * Math.sin(angle - da);
          page.drawLine({ start: { x: x2, y: ty(y2) }, end: { x: hx, y: ty(hy) }, thickness: sw, color });
        }
        break;
      }
      case 'draw': {
        const pts = a.points ?? [];
        for (let i = 1; i < pts.length; i++) {
          page.drawLine({
            start: { x: pts[i - 1].x, y: ty(pts[i - 1].y) },
            end: { x: pts[i].x, y: ty(pts[i].y) },
            thickness: sw,
            color,
          });
        }
        break;
      }
      case 'text': {
        const size = a.fontSize ?? 14;
        const font = await getFont(a.fontFamily);
        page.drawText(a.text ?? '', { x: a.x ?? 0, y: ty((a.y ?? 0) + size), size, font, color });
        break;
      }
      case 'note': {
        const font = await getFont();
        const w = a.w ?? 160;
        const h = a.h ?? 60;
        page.drawRectangle({
          x: a.x ?? 0,
          y: ty((a.y ?? 0) + h),
          width: w,
          height: h,
          color: rgb(1, 0.92, 0.5),
          borderColor: rgb(0.8, 0.6, 0),
          borderWidth: 1,
        });
        page.drawText(a.text ?? '', {
          x: (a.x ?? 0) + 6,
          y: ty((a.y ?? 0) + 18),
          size: 10,
          font,
          color: rgb(0.1, 0.1, 0.1),
          maxWidth: w - 12,
          lineHeight: 12,
        });
        break;
      }
      case 'image': {
        if (!a.dataUrl) break;
        const png = await doc.embedPng(a.dataUrl);
        page.drawImage(png, {
          x: a.x ?? 0,
          y: ty((a.y ?? 0) + (a.h ?? 0)),
          width: a.w ?? png.width,
          height: a.h ?? png.height,
        });
        break;
      }
    }
  }

  return doc.save();
}
