const { contextBridge, ipcRenderer } = require('electron');

let handler = null;
ipcRenderer.on('open-pdf', (_e, payload) => {
  if (handler) handler(payload);
});

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  /** Regista o callback que recebe { name, base64 } quando um PDF é aberto. */
  onOpenPdf: (cb) => {
    handler = typeof cb === 'function' ? cb : null;
  },
});
