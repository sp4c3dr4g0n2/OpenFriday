import { WIN } from '../casa.js'; import * as win from '../windows/comandi.js';
import { Tr, LOC } from '../lingua.js';
import fs from 'node:fs/promises';
import path from 'node:path'; import os from 'node:os';
import { spawn, execFile } from 'node:child_process';
import { cfg, CASA } from '../config.js';
import { espandi, reale, dentro, coperti } from '../regole.js'; import fss from 'node:fs';
import { copie } from '../db.js';

const S = (d, extra) => ({ type: 'string', description: d, ...extra }), ogg = (p, r = Object.keys(p)) => ({ type: 'object', properties: p, required: r });
export const corri = (cmd, args, o = {}) => WIN ? win.corri(cmd, args, o) : new Promise(ok => { const c = execFile(cmd, args, { timeout: 15000, maxBuffer: 16 << 20, ...o }, (e, out, err) => ok({ ok: !e, out, err: String(err || e?.message || ''), codice: e?.code ?? 0 })); if (o.ingresso !== undefined) c.stdin.end(o.ingresso); });
const taglia = (t, n = 24000) => t.length > n ? t.slice(0, n) + Tr`\n[... tagliato: ${t.length} caratteri in tutto]` : t;

/** Prima di toccare un file se ne conserva la versione attuale. Se il file non c'era, annullare vuol dire cestinarlo. */
export async function conserva(f, conv) { let c = null; try { const st = await fs.stat(f); if (st.isFile()) { const d = path.join(CASA, 'copie'); await fs.mkdir(d, { recursive: true }); c = path.join(d, Date.now() + '-' + path.basename(f)); await fs.copyFile(f, c); } } catch (e) { if (e.code !== 'ENOENT') throw e; } return { copia: c, id: Number(copie.aggiungi(f, c, conv)) }; }
export async function annulla(id) {
  const r = id ? copie.leggi(id) : copie.ultima(); if (!r) throw new Error(Tr('Nessuna modifica da annullare')); if (r.annullata) throw new Error(Tr('Questa modifica è già stata annullata'));
  if (r.copia) { const prima = await fs.readFile(r.copia); await conserva(r.percorso, r.conv); copie.segna(copie.ultima().id); await fs.writeFile(r.percorso, prima); } else { const x = await corri('gio', ['trash', '--', r.percorso]); if (!x.ok) throw new Error(x.err); }
  copie.segna(r.id); return r.copia ? Tr`Ripristinato ${r.percorso} com'era il ${new Date(r.quando).toLocaleString(LOC)}` : Tr`Annullato: ho tolto ${r.percorso}, che prima di quella modifica non esisteva. Ora è nel cestino`;
}
/** Le versioni conservate non crescono all'infinito: valgono 90 giorni e occupano al massimo 2 GB. */
export async function sfoltisci(giorni = 90, massimo = 2e9) { let byte = 0, via = 0; for (const r of copie.lista(1e6)) { const s = r.copia && await fs.stat(r.copia).catch(() => null); byte += s?.size || 0; if (r.quando > Date.now() - giorni * 864e5 && byte <= massimo) continue; if (r.copia) await fs.rm(r.copia, { force: true }); copie.elimina(r.id); via++; } return via; }
let _bwrap; export const isolabile = async () => _bwrap ??= (await corri('bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', 'true'])).ok;

// /run contiene le porte dei servizi del PC: con quelle, da un comando isolato si potrebbe chiedere a un altro programma di uscire al posto suo.
/** In vetrina si guarda e non si tocca: tutto il disco in sola lettura, credenziali coperte, niente rete. Si scrive solo in /tmp, che sparisce, e nel banco di chi rilegge. */
const banchi = () => { try { return fss.readdirSync(cfg.cartella).filter(x => x.startsWith('.rilettura-')).map(x => path.join(reale(cfg.cartella), x)); } catch { return []; } };
const vetrina = cartella => ['bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp', '--tmpfs', '/run', '--tmpfs', CASA, ...coperti().flatMap(f => { try { return fss.statSync(f).isDirectory() ? ['--tmpfs', f] : ['--ro-bind', '/dev/null', f]; } catch { return []; } }), ...banchi().flatMap(d => ['--bind', d, d]), '--unshare-net', '--unshare-pid', '--die-with-parent', '--chdir', cartella]];
export function esegui(comando, { cartella, segnale, isolato, secondi = 120 }) {
  return new Promise(ok => {
    const C = reale(cfg.cartella);
    const a = isolato === 'vetrina' ? (([p, l]) => [p, [...l, 'bash', '-c', comando]])(vetrina(cartella)) : isolato ? ['bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp', '--tmpfs', '/run', ...(process.env.OPENFRIDAY_FERMO ? ['--tmpfs', os.homedir()] : []), '--tmpfs', CASA, '--bind', C, C, '--unshare-net', '--unshare-pid', '--die-with-parent', '--chdir', cartella, 'bash', '-c', comando]] : WIN ? win.shell(comando) : ['bash', ['-c', comando]];
    const amb = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/KEY|TOKEN|SECRET|PASSWORD|ELECTRON_RUN/i.test(k)));
    const p = spawn(...a, { cwd: cartella, env: amb, detached: !WIN, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let o = '', tolto = false, finito = false; const add = d => { if (o.length < 400_000) o += d; }; p.stdout.on('data', add); p.stderr.on('data', add);
    const ferma = () => { if (WIN) return win.chiudiAlbero(p.pid); try { process.kill(-p.pid, 'SIGTERM'); setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, 2000).unref(); } catch {} };
    const t = setTimeout(() => { tolto = true; ferma(); }, Math.min(secondi, 900) * 1000); segnale?.addEventListener('abort', ferma, { once: true });
    const fine = c => { if (finito) return; finito = true; clearTimeout(t); segnale?.removeEventListener('abort', ferma); ok(Tr`${tolto ? Tr`[interrotto dopo ${secondi} s]\n` : ''}${taglia(o.length > 24000 ? o.slice(0, 6000) + '\n[...]\n' + o.slice(-16000) : o)}\n[codice di uscita ${c}]`); };
    p.on('error', e => { o += e.message; fine(-1); }); p.on('close', fine);
    // Un server o un programma lasciato in sottofondo con & tiene aperta l'uscita: non si aspetta che finisca e non lo si chiude.
    p.on('exit', c => setTimeout(() => { if (finito) return; o += Tr('\n[qualcosa continua in sottofondo]'); for (const s of [p.stdout, p.stderr]) { s.off('data', add); s.resume(); s.unref?.(); } p.unref(); fine(c); }, 700).unref());
  });
}

/** Un modello che prova a installare librerie per fare un documento va rimesso sulla strada corta. */
const suggerisci = t => /No module named ['"]?(openpyxl|docx|pptx|xlsxwriter|reportlab|fpdf|weasyprint)|(pandoc|wkhtmltopdf): (command )?not found/i.test(t) ? t + Tr('\n[Non installare niente: per Word, PDF, Excel e PowerPoint c\'è lo strumento crea_documento]') : /(?:xdotool|ydotool|wmctrl|scrot|gnome-screenshot|xte|pyautogui)\b.{0,40}(?:not found|No module named|non trovato)|No module named ['"]?(?:pyautogui|pynput|mss)|(?:DISPLAY|XTest|Xlib).{0,40}(?:error|not set)/i.test(t) ? t + Tr('\n[Non serve installare niente: mouse, tastiera, finestre e schermate li usi con i tuoi strumenti clicca, trascina, scorri, digita, premi_tasti, disponi_finestre e guarda_schermo. Usali adesso.]') : t;
/** I file di una cartella con quel nome, o con quel testo dentro. */
export async function trova(f, nome, testo) {
  await fs.stat(f); const salta = ['node_modules', '.git', '.cache', '.ssh', '.gnupg'];
  const r = testo ? await corri('grep', ['-rIlF', '-m1', ...salta.map(s => '--exclude-dir=' + s), ...(nome ? ['--include=' + nome] : []), '--', testo, f], { timeout: 40000 })
    : await corri('find', [f, '-maxdepth', '9', ...salta.flatMap(s => ['-name', s, '-prune', '-o']), '-iname', nome || '*', '-print'], { timeout: 40000 });
  return r.out.split('\n').filter(Boolean);
}
export default [
  { name: 'leggi_file', classe: 'lettura', description: Tr('Legge un file di testo, un documento (PDF, Word, Excel, presentazioni), un audio breve (lo trascrive) o un\'immagine. Percorsi relativi = cartella di lavoro.'), parameters: ogg({ percorso: S(Tr('Percorso')), da_riga: { type: 'integer' }, righe: { type: 'integer' } }, ['percorso']),
    async esegui({ percorso, da_riga = 1, righe = 800 }) {
      da_riga = Math.max(1, Math.round(+da_riga) || 1); righe = Math.max(1, Math.round(+righe) || 800);
      const f = espandi(percorso), est = path.extname(f).toLowerCase(), mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[est];
      const st = await fs.stat(f); if (st.isDirectory()) throw new Error(Tr('È una cartella: usa elenca_cartella')); if (st.size > 40e6) throw new Error(Tr('File troppo grande (oltre 40 MB)')); const doc = await import('../documenti.js');
      const b = doc.IMPACCHETTATI.test(f) || doc.SONORI.test(f) ? null : await fs.readFile(f); if (mime) return { testo: Tr('Immagine ') + f, images: [{ mime, data: b.toString('base64') }] };
      if (b?.subarray(0, 8000).includes(0)) throw new Error(Tr('È un file binario')); const r = (b ? b.toString('utf8') : (await doc.testoDi(f)).replace(/\f/g, '\n\n')).split('\n');
      return taglia(r.slice(da_riga - 1, da_riga - 1 + righe).join('\n')) + (r.length > da_riga - 1 + righe ? Tr`\n[righe totali: ${r.length}]` : '');
    } },
  { name: 'elenca_cartella', classe: 'lettura', description: Tr('Elenca il contenuto di una cartella.'), parameters: ogg({ percorso: S(Tr('Percorso')) }),
    async esegui({ percorso }) { const f = espandi(percorso), l = await fs.readdir(f, { withFileTypes: true }); return f + '\n' + (l.map(d => (d.isDirectory() ? d.name + '/' : d.name)).sort((a, b) => a.localeCompare(b, LOC)).slice(0, 400).join('\n') || Tr('(vuota)')) + (l.length > 400 ? Tr`\n[altri ${l.length - 400}]` : ''); } },
  { name: 'cerca_file', classe: 'lettura', description: Tr('Cerca file per nome (es. *.pdf) oppure per testo contenuto.'), parameters: ogg({ cartella: S(Tr('Dove cercare')), nome: S(Tr('Schema del nome')), testo: S(Tr('Testo contenuto nei file')) }, ['cartella']), percorso: a => a.cartella,
    async esegui({ cartella, nome, testo }) {
      const f = espandi(cartella), l = await trova(f, nome, testo); if (l.length || dentro(reale(f), reale(cfg.cartella))) return l.length ? l.slice(0, 150).join('\n') + (l.length > 150 ? Tr`\n[altri ${l.length - 150}]` : '') : Tr('Nessun risultato');
      const qui = await trova(espandi('.'), nome, testo).catch(() => []); return qui.length ? Tr`Lì niente, ma nella cartella di lavoro sì:\n${qui.slice(0, 150).join('\n')}` : Tr('Nessun risultato');
    } },
  { name: 'scrivi_file', classe: 'scrittura', description: Tr('Crea o sovrascrive un file di testo, creando anche le cartelle che mancano; con in_fondo aggiunge soltanto, senza toccare ciò che c\'è già.'), parameters: ogg({ percorso: S(Tr('Percorso')), contenuto: S(Tr('Contenuto completo, oppure con in_fondo solo la parte da aggiungere')), in_fondo: { type: 'boolean', description: Tr('Vero per aggiungere in fondo a un file che esiste') } }, ['percorso', 'contenuto']),
    async esegui({ percorso, contenuto, in_fondo }, g) {
      const f = espandi(percorso); if (in_fondo) { const c = await fs.readFile(f, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; }); if (c) contenuto = c + (c.endsWith('\n') ? '' : '\n') + contenuto; } await fs.mkdir(path.dirname(f), { recursive: true }); const v = await conserva(f, g?.conv), nota = v.copia ? Tr(' (la versione precedente si recupera con annulla_modifica)') : '';
      await fs.writeFile(f, contenuto); return { testo: Tr`Scritto ${f}, ${Buffer.byteLength(contenuto)} byte${nota}`, annulla: { tipo: 'copia', id: v.id }, file: f };
    } },
  { name: 'modifica_file', classe: 'scrittura', description: Tr('Sostituisce un pezzo esatto e unico di un file di testo.'), parameters: ogg({ percorso: S(Tr('Percorso')), vecchio: S(Tr('Testo esatto da sostituire')), nuovo: S(Tr('Testo nuovo')) }),
    async esegui({ percorso, vecchio, nuovo }, g) {
      const f = espandi(percorso), t = await fs.readFile(f, 'utf8'), n = vecchio ? t.split(vecchio).length - 1 : 0; if (n !== 1) throw new Error(n ? Tr`Il testo compare ${n} volte: includi più contesto` : Tr('Testo non trovato'));
      const v = await conserva(f, g?.conv); await fs.writeFile(f, t.replace(vecchio, () => nuovo)); return { testo: Tr('Modificato ') + f, annulla: { tipo: 'copia', id: v.id }, file: f };
    } },
  { name: 'annulla_modifica', classe: 'scrittura', description: Tr('Annulla l\'ultima modifica fatta a un file con scrivi_file o modifica_file.'), parameters: ogg({}), percorso: () => copie.ultima()?.percorso, esegui: () => annulla() },
  { name: 'cestina', classe: 'scrittura', description: Tr('Sposta un file o una cartella nel cestino (recuperabile). Usalo al posto di rm.'), parameters: ogg({ percorso: S(Tr('Percorso')) }),
    async esegui({ percorso }) { const f = espandi(percorso); await fs.lstat(f); const r = await corri('gio', ['trash', '--', f]); if (!r.ok) throw new Error(r.err); return { testo: Tr('Spostato nel cestino: ') + f, annulla: { tipo: 'cestino', percorso: f } }; } },
  { name: 'esegui_comando', classe: 'comando', description: WIN ? Tr('Esegue un comando PowerShell nella cartella di lavoro e restituisce l\'uscita.') : Tr('Esegue un comando bash nella cartella di lavoro e restituisce l\'uscita.'), parameters: ogg({ comando: S(Tr('Comando')), cartella: S(Tr('Cartella (facoltativa)')), secondi: { type: 'integer', description: Tr('Tempo massimo, predefinito 120') } }, ['comando']), percorso: () => null, comando: a => a.comando,
    // In modalità "cartella" il comando gira isolato: vede il disco in sola lettura, scrive solo lì e non ha rete.
    isolato: async (a, prova) => (cfg.autonomia === 'cartella' || prova) && await isolabile() && reale(a.cartella || '.').startsWith(reale(cfg.cartella)),
    esegui: async ({ comando, cartella, secondi }, g, isolato) => suggerisci(await esegui(comando, { cartella: cartella ? (await fs.stat(espandi(cartella)), espandi(cartella)) : espandi('.'), segnale: g.segnale, secondi, isolato })) },
];
