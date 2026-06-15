import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { loadPdfJs } from '../lib/pdfjs';
import type { Annotation } from '../lib/annotations';
import { PdfCtx, type PdfContextValue, type PdfDoc } from './pdfContextValue';

let counter = 0;
const nextId = () => `doc-${Date.now()}-${counter++}`;

async function readFileBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

export function PdfProvider({ children }: { children: ReactNode }) {
  const [docs, setDocs] = useState<PdfDoc[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    if (list.length === 0) {
      setError('Selecione um ou mais ficheiros PDF.');
      return;
    }
    setBusy('A abrir documento(s)…');
    setError(null);
    try {
      const opened: PdfDoc[] = [];
      for (const file of list) {
        const bytes = await readFileBytes(file);
        const jsDoc = await loadPdfJs(bytes);
        opened.push({
          id: nextId(),
          name: file.name,
          bytes,
          jsDoc,
          numPages: jsDoc.numPages,
          annotations: [],
        });
      }
      setDocs((prev) => [...prev, ...opened]);
      setActiveId(opened[opened.length - 1].id);
    } catch (e) {
      setError(`Falha ao abrir PDF: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }, []);

  const closeDoc = useCallback((id: string) => {
    setDocs((prev) => {
      const next = prev.filter((d) => d.id !== id);
      setActiveId((cur) => (cur === id ? next[next.length - 1]?.id ?? null : cur));
      return next;
    });
  }, []);

  const setActive = useCallback((id: string) => setActiveId(id), []);

  const updateBytes = useCallback(
    async (id: string, bytes: Uint8Array, keepAnnotations = false) => {
      setBusy('A processar…');
      setError(null);
      try {
        const jsDoc = await loadPdfJs(bytes);
        setDocs((prev) =>
          prev.map((d) =>
            d.id === id
              ? {
                  ...d,
                  bytes,
                  jsDoc,
                  numPages: jsDoc.numPages,
                  annotations: keepAnnotations ? d.annotations : [],
                }
              : d,
          ),
        );
      } catch (e) {
        setError(`Falha na operação: ${(e as Error).message}`);
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  const setAnnotations = useCallback((id: string, annotations: Annotation[]) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, annotations } : d)));
  }, []);

  const download = useCallback(
    (id: string) => {
      setDocs((prev) => {
        const doc = prev.find((d) => d.id === id);
        if (doc) {
          const blob = new Blob([doc.bytes.slice(0) as BlobPart], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = doc.name.toLowerCase().endsWith('.pdf') ? doc.name : `${doc.name}.pdf`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        return prev;
      });
    },
    [],
  );

  const activeDoc = useMemo(() => docs.find((d) => d.id === activeId) ?? null, [docs, activeId]);

  const value = useMemo<PdfContextValue>(
    () => ({
      docs,
      activeId,
      activeDoc,
      busy,
      error,
      openFiles,
      closeDoc,
      setActive,
      updateBytes,
      setAnnotations,
      download,
      setBusy,
      setError,
      readFileBytes,
    }),
    [docs, activeId, activeDoc, busy, error, openFiles, closeDoc, setActive, updateBytes, setAnnotations, download],
  );

  return <PdfCtx.Provider value={value}>{children}</PdfCtx.Provider>;
}
