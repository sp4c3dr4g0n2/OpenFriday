// Da pagina a PDF: la pagina la stampa il motore grafico dell'app (desktop/stampa.cjs). Il testo passa da un file, così non ci sono limiti di lunghezza.
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import path from 'node:path'; import crypto from 'node:crypto'; import { CASA } from './config.js'; const attese = new Map();
export function risposta({ id, errore }) { const a = attese.get(id); if (!a) return false; attese.delete(id); errore ? a.no(new Error(Tr('Il PDF non è riuscito: ') + String(errore).slice(0, 300))) : a.ok(); return true; }
export const stampante = verso => async html => {
  const id = crypto.randomBytes(6).toString('hex'), d = path.join(CASA, 'stampe'), file = path.join(d, id + '.html'), pdf = path.join(d, id + '.pdf'); await fs.mkdir(d, { recursive: true, mode: 0o700 }); await fs.writeFile(file, html, { mode: 0o600 }); let t;
  try { await new Promise((ok, no) => { attese.set(id, { ok, no }); t = setTimeout(() => { attese.delete(id); no(new Error(Tr('La stampa del PDF non risponde'))); }, 60e3); verso('stampa', { id, file, pdf }); }); return await fs.readFile(pdf); } finally { clearTimeout(t); await fs.rm(file, { force: true }); await fs.rm(pdf, { force: true }); }
};
