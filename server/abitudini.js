// Le abitudini: una cosa che chiedi da solo quasi ogni giorno alla stessa ora si può fare da sola. Lo capisce il programma contando, senza modelli, e non fa niente finché non dici di sì.
import { VUOTE_EN } from './inglese.js';
import { Tr } from './lingua.js';
import { db } from './db.js'; import { cfg } from './config.js'; import * as agenda from './agenda.js'; import { piatto } from './util.js';
db.exec('CREATE TABLE IF NOT EXISTS abitudini(chiave TEXT PRIMARY KEY, esito TEXT NOT NULL, quando INTEGER)');
const G = 864e5, SETTIMANE = 4, VUOTE = new Set((VUOTE_EN + ' ' + 'il lo la i gli le l un uno una di a da in con su per tra fra e o che mi ti si del della dei delle al alla ai alle nel nella sul sulla per favore piacere grazie ok allora ciao ehi hey buongiorno buonasera adesso ora subito').split(' '));
/* Una domanda legata a quel momento, a una cosa allegata o a un giorno preciso non si può ripetere da sola. */
const LEGATA = /(?<!\p{L})(questo|questa|questi|queste|quello|quella|sopra|prima|ricordami|avvisami|chiamami|passami|passa|annulla|spostal[oa]|toglil[oa]|perché|perche|allegat[oi]|selezionat[oi]|anzi|sì|no)(?!\p{L})/iu;
const parole = t => piatto(t).replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w && !VUOTE.has(w) && !cfg.agenti.some(a => piatto(a.nome) === w));
const simili = (a, b) => { const n = a.filter(x => b.includes(x)).length; return n / (a.length + b.length - n) >= 0.75; };
const giorno = t => new Date(t).toDateString(), minuti = t => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); }, ora = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const NOMI = ['', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'], sett = t => new Date(t).getDay() || 7;
/** Le ore girano: le 23:50 e le 00:10 sono vicine. Restituisce il centro e quanto se ne discosta la più lontana. */
export function centro(l) { const g = l.map(m => m / 1440 * 2 * Math.PI), a = Math.atan2(g.reduce((s, x) => s + Math.sin(x), 0), g.reduce((s, x) => s + Math.cos(x), 0)), c = Math.round((a < 0 ? a + 2 * Math.PI : a) / (2 * Math.PI) * 1440) % 1440; return { c, largo: Math.max(...l.map(m => Math.min(Math.abs(m - c), 1440 - Math.abs(m - c)))) }; }
export function trova(ora_ = Date.now()) {
  const da = ora_ - SETTIMANE * 7 * G, detti = new Map(db.prepare('SELECT chiave, esito FROM abitudini').all().map(x => [x.chiave, x.esito])), gruppi = [];
  for (const m of db.prepare("SELECT m.testo, m.extra, m.quando, c.agente FROM messaggi m JOIN conversazioni c ON c.id=m.conv WHERE m.ruolo='user' AND m.quando>? AND c.origine IN ('app','telegram','discord') AND length(m.testo) BETWEEN 8 AND 160 ORDER BY m.quando").all(da)) {
    if (LEGATA.test(m.testo) || /"(?:documenti|immagini|images|allegati|su)"/.test(m.extra || '')) continue; const p = parole(m.testo); if (p.length < 2 && !/protocollo/i.test(m.testo) || !p.length) continue;
    const g = gruppi.find(x => x.agente === m.agente && simili(x.p, p)); if (g) { g.volte.push(m.quando); g.testo = m.testo; } else gruppi.push({ p, agente: m.agente, testo: m.testo, volte: [m.quando] });
  }
  const gia = agenda.lista().filter(x => x.attiva).map(x => parole(x.compito || x.titolo)), r = [];
  for (const g of gruppi) {
    const primi = [...new Map(g.volte.map(t => [giorno(t), t]).reverse()).values()], chiave = [...g.p].sort().join(' '); if (primi.length < 3 || detti.has(chiave) || gia.some(x => simili(x, g.p))) continue;
    const { c, largo } = centro(primi.map(minuti)); if (largo > 75) continue; const ultima = Math.max(...primi), arco = Math.round((ultima - Math.min(...primi)) / G) + 1, dd = [...new Set(primi.map(sett))]; if (ora_ - ultima > 8 * G) continue;
    // Sempre lo stesso giorno della settimana, solo nei feriali, oppure quasi tutti i giorni: altrimenti non è un'abitudine.
    const giorni = dd.length === 1 && arco >= 14 ? dd : primi.length / arco >= 0.5 ? dd.every(d => d <= 5) && primi.length >= 5 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7] : dd.every(d => d <= 5) && primi.length / (arco * 5 / 7) >= 0.5 ? [1, 2, 3, 4, 5] : null; if (!giorni) continue;
    const q = Math.round(c / 5) * 5 % 1440; r.push({ id: chiave, agente: g.agente, testo: g.testo.trim(), volte: primi.length, ora: ora(q), giorni, quando: Tr`${giorni.length === 1 ? Tr`ogni ${NOMI[giorni[0]]}` : giorni.length === 5 ? Tr('dal lunedì al venerdì') : Tr('ogni giorno')} alle ${ora(q)}` });
  }
  return r.sort((a, b) => b.volte - a.volte).slice(0, 3);
}
export function racconto(l = trova()) { return Tr`Il programma conta le richieste ripetute nelle ultime ${SETTIMANE} settimane: servono almeno tre giorni diversi, verso la stessa ora. ${l.length ? Tr`Ha trovato: ${l.map(x => Tr`"${x.testo}", ${x.volte} volte, si può fare da sola ${x.quando}`).join('; ')}. Se l'utente dice di sì la metti in agenda come compito con quell'ora; può anche accettarla dalla pagina di una chat nuova` : Tr('Per ora non ha trovato niente di ripetuto: non proporre abitudini inventate. Appena ne trova una la propone da solo nella pagina di una chat nuova. Intanto l\'utente può dirti lui una cosa da fare ogni giorno a una certa ora')}.`; }
export function decidi({ id, si, ora: o }) {
  const x = trova().find(x => x.id === id); if (!x) throw new Error(Tr('Questa proposta non c\'è più')); const nuova = si ? agenda.salva({ agente: x.agente, tipo: 'compito', titolo: x.testo.slice(0, 80), compito: x.testo, regola: { tipo: 'giorni', giorni: x.giorni, ora: /^\d\d:\d\d$/.test(o || '') ? o : x.ora }, telegram: !!(cfg.bot.telegram.attivo && cfg.briefing.telegram) }) : null;
  db.prepare('INSERT OR REPLACE INTO abitudini(chiave,esito,quando) VALUES(?,?,?)').run(id, si ? 'si' : 'no', Date.now()); return nuova || true;
}
