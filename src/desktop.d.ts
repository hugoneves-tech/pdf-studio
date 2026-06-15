export {};

declare global {
  interface Window {
    /** Exposto pelo preload do Electron (indefinido no browser). */
    desktop?: {
      isDesktop: boolean;
      onOpenPdf: (cb: (payload: { name: string; base64: string }) => void) => void;
    };
  }
}
