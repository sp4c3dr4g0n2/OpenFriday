// Le pagine di un documento come appaiono stampate: PDF, Word, Excel e PowerPoint diventano immagini da guardare nel pannello.
import { pathToFileURL } from 'node:url';
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import path from 'node:path'; import crypto from 'node:crypto'; import { CASA } from './config.js'; import { reale, sensibile } from './regole.js'; import { corri } from './strumenti/file.js';
export const IMPAGINATI = /\.(pdf|docx?|odt|rtf|pptx?|odp|xlsx?|xlsm|ods)$/i; const D = path.join(CASA, 'anteprime'), PASSO = 6; let fila = Promise.resolve(); const vivi = new Map();
/** Un documento alla volta per LibreOffice: due insieme si disturbano. */
const inFila = f => { const p = fila.then(f); fila = p.catch(() => {}); return p; };
async function prepara(f) {
  const s = await fs.stat(f).catch(() => null); if (!s?.isFile()) throw new Error(Tr('File inesistente')); if (s.size > 60e6) throw new Error(Tr('File troppo grande per l\'anteprima')); const d = path.join(D, crypto.createHash('sha1').update(`${f}|${s.mtimeMs}|${s.size}`).digest('hex').slice(0, 20)), pdf = /\.pdf$/i.test(f) ? f : path.join(d, 'd.pdf');
  if (vivi.has(d)) return vivi.get(d); const p = (async () => {
    await fs.mkdir(d, { recursive: true, mode: 0o700 }); if (pdf !== f && !await fs.stat(pdf).catch(() => null)) await inFila(async () => {
      const copia = path.join(d, 'd' + path.extname(f).toLowerCase()); await fs.copyFile(f, copia); const r = await corri('soffice', ['-env:UserInstallation=' + pathToFileURL(path.join(D, 'profilo')).href, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', d, copia], { timeout: 90000, env: { ...process.env, LC_ALL: 'it_IT.UTF-8', LANG: 'it_IT.UTF-8' } }); await fs.rm(copia, { force: true });
      if (!await fs.stat(pdf).catch(() => null)) throw new Error(/ENOENT/.test(r.err) ? Tr('Per vedere le pagine serve LibreOffice') : Tr('Non riesco a impaginare questo documento'));
    }); const i = await corri('pdfinfo', [pdf]), n = +i.out.match(/^Pages:\s+(\d+)/m)?.[1]; if (!n) throw new Error(/ENOENT/.test(i.err) ? Tr('Per vedere le pagine serve il pacchetto poppler-utils') : Tr('PDF illeggibile o protetto')); return { d, pdf, n };
  })(); vivi.set(d, p); p.then(() => vivi.delete(d), () => vivi.delete(d)); return p;
}
export async function pagine(f, da = 1) {
  f = reale(f); if (sensibile(f)) throw new Error(Tr('Questo file contiene dati riservati')); if (!IMPAGINATI.test(f)) throw new Error(Tr('Questo file non ha pagine')); const { d, pdf, n } = await prepara(f); da = Math.max(1, Math.min(n, Math.round(+da) || 1)); const a = Math.min(n, da + PASSO - 1), nome = k => path.join(d, `p-${String(k).padStart(String(n).length, '0')}.jpg`), manca = await Promise.all(Array.from({ length: a - da + 1 }, (_, i) => fs.stat(nome(da + i)).then(() => false, () => true)));
  if (manca.some(Boolean)) { const r = await corri('pdftoppm', ['-jpeg', '-jpegopt', 'quality=82', '-scale-to-x', '1000', '-scale-to-y', '-1', '-f', String(da), '-l', String(a), pdf, path.join(d, 'p')], { timeout: 60000 }); if (!r.ok) throw new Error(Tr('Le pagine non si leggono')); }
  const l = await Promise.all(Array.from({ length: a - da + 1 }, async (_, i) => ({ n: da + i, img: (await fs.readFile(nome(da + i))).toString('base64') }))); sfoltisci().catch(() => {}); return { pagine: l, tutte: n, resta: a < n ? a + 1 : null };
}
/** Restano le ultime trenta: sono copie, si rifanno quando servono. */
async function sfoltisci() { const l = await Promise.all((await fs.readdir(D)).filter(x => /^[0-9a-f]{20}$/.test(x)).map(async x => ({ x, t: (await fs.stat(path.join(D, x))).mtimeMs }))); for (const { x } of l.sort((a, b) => b.t - a.t).slice(30)) if (!vivi.has(path.join(D, x))) await fs.rm(path.join(D, x), { recursive: true, force: true }); }
