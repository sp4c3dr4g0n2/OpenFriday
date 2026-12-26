// Stampa in PDF una pagina scritta da OpenFryday: niente programmi nella pagina, niente rete, niente finestra visibile.
const { BrowserWindow, session } = require('electron'), fs = require('node:fs/promises'), { pathToFileURL } = require('node:url'); let ses, fila = Promise.resolve(), lecito = '';
function sessione() { if (ses) return ses; ses = session.fromPartition('stampa'); ses.webRequest.onBeforeRequest((d, f) => f({ cancel: !(d.url === lecito || d.url.startsWith('data:')) })); ses.setPermissionRequestHandler((_, __, f) => f(false)); return ses; }
const una = async ({ file, pdf }) => {
  lecito = pathToFileURL(file).href; const w = new BrowserWindow({ show: false, width: 800, height: 1100, webPreferences: { session: sessione(), sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false } }), c = w.webContents; c.setWindowOpenHandler(() => ({ action: 'deny' }));
  try { await w.loadFile(file); const b = await c.printToPDF({ printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;text-align:center;font:8px sans-serif;color:#7a858f"><span class="pageNumber"></span></div>', margins: { top: 0.8, bottom: 0.8, left: 0.85, right: 0.85 }, generateTaggedPDF: true, generateDocumentOutline: true }); await fs.writeFile(pdf, b, { mode: 0o600 }); } finally { if (!w.isDestroyed()) w.destroy(); }
};
exports.stampa = d => { const p = fila.then(() => una(d)); fila = p.catch(() => {}); return p; };
