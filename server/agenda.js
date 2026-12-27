// Promemoria e compiti programmati: Friday agisce da sé all'ora stabilita.
import { Tr, LOC } from './lingua.js';
import { db } from './db.js';
import { cfg, pulisci } from './config.js';
import { conv } from './db.js';
import { emetti } from './bus.js';
import { corri } from './strumenti/file.js';
import { squilla } from './chiamate.js';

db.exec(`CREATE TABLE IF NOT EXISTS agenda(id INTEGER PRIMARY KEY, agente TEXT NOT NULL, tipo TEXT NOT NULL, titolo TEXT NOT NULL, compito TEXT, regola TEXT NOT NULL, telegram INTEGER DEFAULT 0, attiva INTEGER DEFAULT 1, prossima INTEGER, ultima INTEGER, esito TEXT)`);
try { db.exec('ALTER TABLE agenda ADD COLUMN chiama INTEGER DEFAULT 0'); } catch {}
const riga = r => r && { ...r, regola: JSON.parse(r.regola), telegram: !!r.telegram, chiama: !!r.chiama, attiva: !!r.attiva, inCorso: inCorso.has(r.id), descrizione: descrivi(JSON.parse(r.regola)) };
const inCorso = new Set(), MIN = 60_000, TARDI = 12 * 60 * MIN;
export const lista = () => db.prepare('SELECT * FROM agenda ORDER BY attiva DESC, prossima IS NULL, prossima').all().map(riga);
export const leggi = id => riga(db.prepare('SELECT * FROM agenda WHERE id=?').get(id));
const cambiata = () => { puntuale(); emetti('agenda', { agenda: lista() }); };

/** Prossima esecuzione dopo "da", oppure null. Usa l'ora locale, quindi "alle 8" resta alle 8 anche con l'ora legale. */
export function prossima(r, da = Date.now(), ultima = da) {
  if (r.tipo === 'una') return r.quando > da ? r.quando : null;
  if (r.tipo === 'ogni') { const p = r.minuti * MIN; return ultima + p > da ? ultima + p : da + p; }
  const [h, m] = r.ora.split(':').map(Number);
  for (let i = 0; i < 8; i++) { const d = new Date(da); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); if (d.getTime() > da && r.giorni.includes(d.getDay() || 7)) return d.getTime(); }
  return null;
}
function regola(r) {
  if (r?.tipo === 'una') { const q = typeof r.quando === 'number' ? r.quando : new Date(r.quando).getTime(); if (!Number.isFinite(q)) throw new Error(Tr('Data non valida')); if (q <= Date.now()) throw new Error(Tr('La data è già passata')); return { tipo: 'una', quando: q, ...(r.timer > 0 ? { timer: Math.round(r.timer) } : {}) }; }
  if (r?.tipo === 'ogni') { const m = Math.round(+r.minuti); if (!(m >= 5 && m <= 43200)) throw new Error(Tr('L\'intervallo va da 5 minuti a 30 giorni')); return { tipo: 'ogni', minuti: m }; }
  if (r?.tipo === 'giorni') { if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(r.ora || '')) throw new Error(Tr('L\'ora va scritta come 08:30')); const g = [...new Set((r.giorni?.length ? r.giorni : [1, 2, 3, 4, 5, 6, 7]).map(Number))].filter(x => x >= 1 && x <= 7).sort(); if (!g.length) throw new Error(Tr('Scegli almeno un giorno')); return { tipo: 'giorni', ora: r.ora.padStart(5, '0'), giorni: g }; }
  throw new Error(Tr('Indica quando: una data, dei giorni con un\'ora o un intervallo'));
}
export function salva({ id, agente, tipo, titolo, compito = '', regola: r, telegram = false, chiama = false, attiva = true }) {
  titolo = String(titolo || '').trim().slice(0, 120); compito = String(compito || '').trim().slice(0, 6000); if (!titolo) throw new Error(Tr('Manca il titolo'));
  if (!['promemoria', 'compito'].includes(tipo)) throw new Error(Tr('Tipo non valido')); if (tipo === 'compito' && !compito) throw new Error(Tr('Scrivi che cosa deve fare'));
  if (!id && lista().length >= 100) throw new Error(Tr('Troppe attività programmate: elimina quelle che non servono'));
  r = regola(r); const p = attiva ? prossima(r) : null, a = cfg.agenti.some(x => x.id === agente) ? agente : cfg.agente, v = [a, tipo, titolo, compito, JSON.stringify(r), telegram ? 1 : 0, chiama ? 1 : 0, attiva ? 1 : 0, p];
  if (id) db.prepare('UPDATE agenda SET agente=?,tipo=?,titolo=?,compito=?,regola=?,telegram=?,chiama=?,attiva=?,prossima=? WHERE id=?').run(...v, id);
  else id = Number(db.prepare('INSERT INTO agenda(agente,tipo,titolo,compito,regola,telegram,chiama,attiva,prossima) VALUES(?,?,?,?,?,?,?,?,?)').run(...v).lastInsertRowid);
  cambiata(); return leggi(id);
}
export function accendi(id, si) {
  const x = leggi(id); if (!x) throw new Error(Tr('Attività inesistente')); const p = si ? prossima(x.regola) : null; if (si && !p) throw new Error(Tr('La data è già passata: modificala'));
  db.prepare('UPDATE agenda SET attiva=?, prossima=? WHERE id=?').run(si ? 1 : 0, p, id); cambiata(); return true;
}
export function elimina(id) { const n = db.prepare('DELETE FROM agenda WHERE id=?').run(id).changes; cambiata(); return !!n; }

const breve = t => t.replace(/```[\s\S]*?```/g, '').replace(/[#*_`>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 220);
async function avvisa(x, testo, ritardo = 0) {
  // L'ora l'ha scelta l'utente, quindi la chiamata vale anche nelle ore di silenzio. Se non può squillare resta l'avviso normale.
  // Una chiamata arrivata tardi, magari appena acceso il PC, spaventa e basta: oltre un quarto d'ora diventa un avviso.
  if (x.chiama && ritardo < 15 * MIN) { const c = await squilla({ agente: x.agente, motivo: x.titolo, testo: testo.trim(), conv: x.tipo === 'compito' ? 'agenda:' + x.id : null, chiesta: true }); if (c.ok) { if (x.telegram) await suTelegram(x, testo); return; } testo = Tr`${testo} (non ti ho chiamato: ${c.perche})`.trim(); }
  emetti('agenda.avviso', { id: x.id, titolo: x.titolo, testo: breve(testo), conv: x.tipo === 'compito' ? 'agenda:' + x.id : null, tipoAttivita: x.tipo, ...(x.regola.timer ? { timer: true } : {}) });
  if (!process.env.OPENFRIDAY_MUTO) corri('notify-send', ['-a', 'OpenFriday', '-i', 'openfriday-desktop', ...(x.tipo === 'promemoria' ? ['-u', 'critical'] : []), '--', x.titolo, breve(testo) || Tr('È il momento')]);
  if (x.telegram) await suTelegram(x, testo);
  // Un promemoria che scatta mentre sei via non lo vedrebbe nessuno.
  if (x.tipo === 'promemoria' && !x.chiama && !x.regola.timer && ritardo < 15 * MIN) import('./iniziativa.js').then(m => m.chiamaDaSola({ perche: 'impegno', agente: x.agente, motivo: x.titolo, testo: testo.trim() })).catch(() => {});
}
const suTelegram = async (x, testo) => (await import('./bot.js')).recapita(`${x.titolo}\n\n${testo}`.trim()).catch(e => emetti('avviso', { testo: 'Telegram: ' + pulisci(e.message) }));
export async function esegui(id, ritardo = 0) {
  const x = leggi(id); if (!x) throw new Error(Tr('Attività inesistente')); if (inCorso.has(id)) throw new Error(Tr('È già in corso'));
  inCorso.add(id); cambiata(); let esito = 'riuscita';
  try {
    if (x.tipo === 'promemoria') await avvisa(x, (x.compito || '') + (ritardo > 5 * MIN ? Tr(' (il PC era spento all\'ora prevista)') : ''), ritardo);
    else {
      const { parla } = await import('./agente.js'), c = 'agenda:' + id; if (!conv.leggi(c)) conv.nuova(x.agente, 'agenda', c, x.titolo);
      const t = await parla({ conv: c, testo: x.compito, origine: 'agenda', senzaStoria: true, nota: Tr`\n\nQuesto è il compito programmato "${x.titolo}". L'utente potrebbe non essere al PC: non fare domande, porta a termine ciò che puoi e apri la risposta con il risultato.` });
      await avvisa(x, t || Tr('Nessun risultato'), ritardo);
    }
  } catch (e) { esito = Tr('non riuscita: ') + pulisci(e.message).slice(0, 200); await avvisa(x, Tr('Qualcosa è andato storto: ') + pulisci(e.message)); }
  finally { inCorso.delete(id); db.prepare('UPDATE agenda SET ultima=?, esito=? WHERE id=?').run(Date.now(), esito, id); cambiata(); }
  return esito;
}
/** Controlla l'orologio invece di fidarsi di un timer lungo: dopo una sospensione del PC non perde nulla. */
export function controlla(ora = Date.now()) {
  for (const x of db.prepare('SELECT * FROM agenda WHERE attiva=1 AND prossima<=?').all(ora).map(riga)) {
    if (inCorso.has(x.id)) continue; const r = ora - x.prossima, dopo = prossima(x.regola, ora, x.prossima);
    db.prepare('UPDATE agenda SET prossima=?, attiva=? WHERE id=?').run(dopo, dopo ? 1 : 0, x.id);
    // Un compito vecchio di mezza giornata non serve più; un promemoria mancato invece va detto comunque.
    if (r > TARDI && x.tipo === 'compito') { db.prepare('UPDATE agenda SET esito=? WHERE id=?').run(Tr('saltata: PC spento'), x.id); cambiata(); continue; }
    // Quando è tutto fermo i promemoria suonano lo stesso; i compiti, che agiscono, saltano il turno.
    if (cfg.fermo && x.tipo === 'compito') { db.prepare('UPDATE agenda SET esito=? WHERE id=?').run(Tr('saltata: era tutto fermo'), x.id); cambiata(); continue; }
    esegui(x.id, r).catch(() => {});
  }
}
let t, presto; export const avvia = () => { controlla(); t = setInterval(controlla, +process.env.OPENFRIDAY_BATTITO || 10_000); puntuale(); }; export const ferma = () => { clearInterval(t); clearTimeout(presto); t = null; };
/** Il giro ogni dieci secondi basta per una riunione, non per le uova: ciò che scade entro un'ora ha la sua sveglia esatta. */
function puntuale() { if (!t) return; clearTimeout(presto); const p = db.prepare('SELECT MIN(prossima) p FROM agenda WHERE attiva=1').get().p, d = p - Date.now(); if (p && d < 36e5) { presto = setTimeout(() => { controlla(); puntuale(); }, Math.max(d, 0) + 15); presto.unref?.(); } }
export const timer = (ora = Date.now()) => lista().filter(x => x.attiva && x.regola.timer && x.prossima > ora).sort((a, b) => a.prossima - b.prossima);
export function allunga(id, secondi) { const x = leggi(id); if (!x?.regola.timer || !x.attiva) throw new Error(Tr('Questo timer è già finito')); return salva({ ...x, regola: { tipo: 'una', quando: Math.max(x.prossima, Date.now()) + secondi * 1000, timer: x.regola.timer + secondi } }); }
const G = ['', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
export const descrivi = r => r.tipo === 'una' ? new Date(r.quando).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' }) : r.tipo === 'ogni' ? (r.minuti % 60 ? Tr`ogni ${r.minuti} minuti` : r.minuti === 60 ? Tr('ogni ora') : Tr`ogni ${r.minuti / 60} ore`) : Tr`${r.giorni.length === 7 ? Tr('ogni giorno') : r.giorni.map(g => G[g]).join(', ')} alle ${r.ora}`;
