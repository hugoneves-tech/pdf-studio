const { app, BrowserWindow, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let pendingPdf = null; // caminho a abrir quando o renderer estiver pronto

/** Encontra um caminho .pdf existente nos argumentos (associação de ficheiros). */
function findPdfArg(argv) {
  return (
    argv
      .slice(1)
      .find((a) => typeof a === 'string' && a.toLowerCase().endsWith('.pdf') && fs.existsSync(a)) || null
  );
}

function sendPdf(p) {
  if (!p || !mainWindow) return;
  try {
    const buf = fs.readFileSync(p);
    mainWindow.webContents.send('open-pdf', { name: path.basename(p), base64: buf.toString('base64') });
  } catch {
    /* ignora ficheiros ilegíveis */
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    backgroundColor: '#5a6072',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingPdf) {
      sendPdf(pendingPdf);
      pendingPdf = null;
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function buildMenu() {
  const menu = Menu.buildFromTemplate([
    {
      label: 'Ficheiro',
      submenu: [
        {
          label: 'Abrir PDF…',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const r = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile', 'multiSelections'],
              filters: [{ name: 'PDF', extensions: ['pdf'] }],
            });
            if (!r.canceled) r.filePaths.forEach(sendPdf);
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Sair' },
      ],
    },
    {
      label: 'Ver',
      submenu: [
        { role: 'reload', label: 'Recarregar' },
        { role: 'toggleDevTools', label: 'Ferramentas de programador' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom 100%' },
        { role: 'zoomIn', label: 'Aumentar' },
        { role: 'zoomOut', label: 'Diminuir' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Ecrã inteiro' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  // Segunda instância (ex.: abrir outro PDF com a app já aberta).
  app.on('second-instance', (_e, argv) => {
    const p = findPdfArg(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    if (p) sendPdf(p);
  });

  // macOS: abertura por associação de ficheiros.
  app.on('open-file', (e, p) => {
    e.preventDefault();
    if (mainWindow) sendPdf(p);
    else pendingPdf = p;
  });

  app.whenReady().then(() => {
    pendingPdf = findPdfArg(process.argv);
    buildMenu();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
