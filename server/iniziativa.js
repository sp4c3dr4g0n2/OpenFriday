// Quando Friday ti telefona senza che tu glielo abbia chiesto. Poche ragioni, un tetto al giorno che si può togliere, mai nelle ore di silenzio e mai se sei davanti al PC.
// Decide il programma, non il modello: chi parla sa solo perché chiama.
import { Tr } from './lingua.js';
import { db } from './db.js'; import { cfg, salva, agente as trova } from './config.js'; import { bus } from './bus.js';
import { squilla, silenzio } from './chiamate.js';
db.exec('CREATE TABLE IF NOT EXISTS chiamate_sue(id INTEGER PRIMARY KEY, quando INTEGER NOT NULL, perche TEXT NOT NULL, motivo TEXT, esito TEXT)');
const p = q => db.prepare(q), G = 864e5;
export const MOTIVI = { decisione: { nome: Tr('Mi serve una tua decisione'), che: Tr('Un obiettivo è fermo finché non rispondi') }, guasto: { nome: Tr('Qualcosa non va sul PC'), che: Tr('Disco quasi finito, scheda video troppo calda, una funzione rotta dopo un aggiornamento') }, impegno: { nome: Tr('Un impegno, e non sei al PC'), che: Tr('Un promemoria scatta mentre sei via') }, finito: { nome: Tr('Ho finito un lavoro lungo'), che: Tr('Un obiettivo raggiunto, o una risposta che ha richiesto più di dieci minuti') } };
const oggi = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
export const fatteOggi = () => p('SELECT count(*) n FROM chiamate_sue WHERE quando>=?').get(oggi()).n, ultima = () => p('SELECT * FROM chiamate_sue ORDER BY id DESC LIMIT 1').get();
export const stato = () => ({ ...cfg.chiamate.sola, oggi: fatteOggi(), ragioni: Object.entries(MOTIVI).map(([id, m]) => ({ id, ...m, accesa: cfg.chiamate.sola.motivi[id] !== false })), storia: p('SELECT quando, perche, motivo FROM chiamate_sue ORDER BY id DESC LIMIT 8').all() });
export function imposta({ attiva, max, motivi }) { const s = cfg.chiamate.sola; if (typeof attiva === 'boolean') s.attiva = attiva; if (max !== undefined) { const n = Math.round(+max); if (!(n >= 0 && n <= 10)) throw new Error(Tr('Da 1 a 10 chiamate al giorno, oppure 0 per nessun limite')); s.max = n; } for (const k in MOTIVI) if (typeof motivi?.[k] === 'boolean') s.motivi[k] = motivi[k]; salva(); return stato(); }
/** true: è davanti al PC. null: non si può sapere. */
const alPc = async () => { try { return (await import('./presenza.js')).alPc(); } catch { return null; } };
/** Restituisce { ok } oppure il perché no: chi la usa ha già dato l'avviso normale, quindi non si perde niente. */
export async function chiamaDaSola({ perche, agente, motivo, testo = '', conv = null }) {
  const s = cfg.chiamate.sola, no = x => ({ ok: false, perche: x }); if (!MOTIVI[perche] || !s.attiva || s.motivi[perche] === false) return no(Tr('per questo non chiama')); if (silenzio(cfg.chiamate)) return no(Tr('sono ore di silenzio')); if (s.max && fatteOggi() >= s.max) return no(Tr`ha già chiamato ${s.max} volte oggi`);
  const qui = await alPc(); if (qui || qui === null && ['impegno', 'finito'].includes(perche)) return no(Tr('l\'utente è al PC')); const r = await squilla({ agente: trova(agente)?.id || cfg.agente, motivo, testo, conv, sua: perche });
  if (r.ok) p('INSERT INTO chiamate_sue(quando,perche,motivo) VALUES(?,?,?)').run(Date.now(), perche, String(motivo).slice(0, 160)); return r;
}
/** "Per questo non chiamarmi": vale da adesso, per quel tipo di motivo. */
export function basta(perche = ultima()?.perche) { if (!MOTIVI[perche]) throw new Error(Tr('Non so a quale chiamata ti riferisci')); imposta({ motivi: { [perche]: false } }); return Tr`Va bene: "${MOTIVI[perche].nome}" non è più un motivo per chiamarti. Ti scrivo e basta.`; }
const QUESTO = /^(?:friday,? |jarvis,? |ultron,? )?(?:per (?:questo|queste cose|cose (?:così|del genere|come questa)) non (?:mi )?(?:chiamarmi|chiamare|telefonarmi|telefonare)(?: più)?|non (?:mi )?(?:chiamarmi|chiamare|telefonarmi|telefonare)(?: più)? per (?:questo|queste cose|cose (?:così|del genere|come questa))|(?:don'?t|do not|never) call me (?:again )?(?:for|about) (?:this|that|things like (?:this|that)|this kind of thing))[.! ]*$/iu;
export const capisci = t => { const u = QUESTO.test(String(t || '').trim()) && ultima(); return u && Date.now() - u.quando < 2 * G ? u.perche : null; };

/* ---------- da dove nascono ---------- */
const inizi = new Map(), LUNGO = +process.env.OPENFRIDAY_LUNGO || 10 * 60e3;
bus.on('evento', e => {
  if (e.tipo !== 'stato' || !e.conv || e.padre || /^(agenda|automazione|obiettivo|battito|briefing):/.test(e.conv)) return; if (!['fatto', 'errore', 'fermato'].includes(e.stato)) { if (!inizi.has(e.conv)) inizi.set(e.conv, Date.now()); return; }
  const da = inizi.get(e.conv); inizi.delete(e.conv); if (e.stato === 'fatto' && da && Date.now() - da > LUNGO) import('./db.js').then(({ conv }) => { const c = conv.leggi(e.conv); if (c && ['app', 'telegram', 'discord'].includes(c.origine)) return chiamaDaSola({ perche: 'finito', agente: e.agente, motivo: Tr`Ho finito: ${(c.titolo || Tr('il lavoro che mi avevi dato')).slice(0, 90)}`, testo: conv.messaggi(e.conv).at(-1)?.testo?.slice(0, 1500) || '', conv: e.conv }); }).catch(() => {});
});
let giro, caldo = 0; const detti = new Map(), una = async (k, motivo, testo) => { if (Date.now() - (detti.get(k) || 0) < G) return; const r = await chiamaDaSola({ perche: 'guasto', motivo, testo }); if (r.ok) detti.set(k, Date.now()); };
export async function controlla(leggi = async () => (await import('./sistema.js')).sistema()) {
  const s = await leggi(), gb = n => (n / 1e9).toFixed(1).replace('.', ','); if (s.disco && s.discoLibero < 3e9) await una('disco', Tr('Il disco è quasi pieno'), Tr`Restano ${gb(s.discoLibero)} GB liberi su ${gb(s.disco)}. Sotto questa soglia i programmi possono non riuscire a salvare.`);
  caldo = s.gpu?.gradi >= 90 ? caldo + 1 : 0; if (caldo >= 3) await una('gpu', Tr('La scheda video è troppo calda'), Tr`È a ${Math.round(s.gpu.gradi)} gradi da alcuni minuti.`);
}
export const rotto = testo => una('collaudo', Tr('Dopo l\'aggiornamento qualcosa non funziona'), testo).catch(() => {});
export function avvia() { ferma(); giro = setInterval(() => controlla().catch(() => {}), 2 * 60e3); giro.unref(); }
export const ferma = () => clearInterval(giro);
