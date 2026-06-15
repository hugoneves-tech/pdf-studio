import { createContext, useContext } from 'react';
import type { PdfJsDocument } from '../lib/pdfjs';
import type { Annotation } from '../lib/annotations';

export interface PdfDoc {
  id: string;
  name: string;
  bytes: Uint8Array;
  jsDoc: PdfJsDocument;
  numPages: number;
  annotations: Annotation[];
}

export interface PdfContextValue {
  docs: PdfDoc[];
  activeId: string | null;
  activeDoc: PdfDoc | null;
  busy: string | null;
  error: string | null;
  openFiles: (files: FileList | File[]) => Promise<void>;
  closeDoc: (id: string) => void;
  setActive: (id: string) => void;
  /** Substitui os bytes (após uma operação) e recarrega o pdf.js. */
  updateBytes: (id: string, bytes: Uint8Array, keepAnnotations?: boolean) => Promise<void>;
  setAnnotations: (id: string, annotations: Annotation[]) => void;
  download: (id: string) => void;
  setBusy: (msg: string | null) => void;
  setError: (msg: string | null) => void;
  readFileBytes: (file: File) => Promise<Uint8Array>;
}

export const PdfCtx = createContext<PdfContextValue | null>(null);

export function usePdf(): PdfContextValue {
  const ctx = useContext(PdfCtx);
  if (!ctx) throw new Error('usePdf deve ser usado dentro de <PdfProvider>');
  return ctx;
}
