// Il filo del discorso: una chat nuova non è una persona nuova. "Riprendi", "e l'hai finito?", "quello di prima" si riferiscono a ciò che vi siete detti poco fa, anche se era in un'altra chat, a voce o su Telegram.
import { Tr, LOC } from './lingua.js';
import { db, conv, radici } from './db.js';

const corto = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const ORA = 36e5, RECENTE = 3 * ORA, L = '(?<!\\p{L})', R = '(?!\\p{L})', re = (...x) => new RegExp(x.join('|'), 'iu');
const PREMESSA = `^\\P{L}*(?:(?:ok|okay|bene|benissimo|perfetto|va bene|ottimo|allora|senti|scusa|friday|jarvis|ultron|well|great|fine|listen|right|hey|ehi)${R}\\P{L}*)*`;
/** Comincia come chi sta continuando un discorso. */
const APRE = re(`${PREMESSA}(?:continua|riprendi|riprova|rifall[oaie]|prosegui|procedi|vai|e|ed|ma|però|quindi|invece|anche|poi|sì|no|esatto|ancora|continue|resume|go on|go ahead|keep (?:going|working)|carry on|and|but|so|then|also|instead|yes|yeah|yep|nope|again)${R}`, `${PREMESSA}(?:si|perch[éè]|come mai|why)(?:\\P{L}*$|\\P{L}+(?:vai|dai|grazie|certo|puoi|fall|va|ok|continua|procedi|non|hai|l'hai|did|didn't|not)${R})`);
/** Parla di una cosa senza dire quale: il nome sta nella chat di prima. */
const PRONOME = re(`${L}(?:fal|fam|dam|dim|finisci|completa|continua|riprendi|sistema|cambia|modifica|correggi|aggiorna|lancia|avvia|apri|chiudi|metti|togli|elimina|cancella|spiega|manda|salva|mostra|controlla|usa|prova|rifai|migliora|traduci|leggi)(?:l|mel|cel|tel|gliel)[oaie]${R}`, `${L}(?:finirl|farl|vederl|aprirl|usarl|provarl|cambiarl|lavorarc|pensarc)[oaiei]${R}`, `${L}(?:cosa|che cosa|come|a cosa) (?:fa|serve|funziona|significa|vuol dire)\\P{L}*$`, `${L}(?:quell[oaie]|quest[oaie])${R}(?! (?:sera|mattina|notte|pomeriggio|settimana|weekend|mese|anno|volta|estate|inverno|foto|immagine|file|pagina|testo|frase|codice|link))`, `^.{0,60}(?<!\\p{L}|\\b(?:is|does|will|was) )(?:it|this|that|those|these|them)${R}(?! (?:morning|evening|week|month|year|night|photo|image|file|page|text|code|link))`);
/** Chiede conto di un lavoro. */
const LAVORO = re(`${L}(?:di prima|poco fa|parlavamo|stavamo|stavi (?:facendo|lavorando|dicendo)|dicevi|dicevamo|hai (?:detto|finito|già|poi|settato|sistemato|completato|creato|preparato|messo|trovato|scritto)|l'hai|(?:il|quel|questo) lavoro|a che punto|come (?:procede|sta andando|è andata)|dove (?:lo|la|li|le) (?:vedo|trovo|apro)|dove vedo)${R}`, `${L}(?:earlier|just now|we were|you were (?:doing|saying|working)|you said|have you (?:finished|done|set)|did you (?:finish|set|do)|how(?:'s| is) it going|where (?:do|can) i (?:see|find) (?:it|the))${R}`);
const NUOVO = re(`${L}(?:cambi(?:o|ando|amo) (?:argomento|discorso)|altra cosa|argomento nuovo|nuovo argomento|lascia perdere|new topic|changing (?:the )?subject|something else)${R}`);
/** Rimanda a un discorso più vecchio: si cerca per parole, non per data. */
const RIMANDA = re(`${L}(?:di cui (?:parlavamo|abbiamo parlato|avevamo parlato|ti (?:parlavo|ho parlato|avevo parlato|ho detto))|(?:ne )?(?:abbiamo|avevamo) (?:parlato|discusso)|parlavamo (?:di|del|della|dell)|(?:dell|l)'altr[ao] (?:volta|giorno|sera)|ti ricordi|ricordi (?:quando|quell|quel|la|il|l)|quell[oaie] (?:cosa|idea|lista|storia|progetto) (?:di|del|dell|della|su|sul|sulla)|la cosa (?:di|del|dell|della))`, `${L}(?:we (?:talked|spoke|were talking) about|do you remember|remember (?:when|the|that|our)|the other (?:day|night)|last time|the thing about|that thing (?:about|with))`);
const VAGHE = /^(?:parl(?:a|av|ava|avam|at|ar|iam)?|discus\p{L}?|discors|ricord\p{L}?|dett|dicev\p{L}{0,2}|argoment|cos|volt|giorn|ser|prim|poc|talk(?:e|ed)?|spok|speak|remembe?r?|thin|thing|earlie|las|last|tim|time)$/u;

export const seguito = t => { t = String(t || '').trim(); return t.length > 0 && t.length < 240 && !NUOVO.test(t) && (APRE.test(t) || PRONOME.test(t) || LAVORO.test(t)); };
export const rimanda = t => String(t || '').length < 400 && RIMANDA.test(t);

/** Le chat in cui l'utente ha parlato davvero, dalla più recente. I gruppi e Discord restano fuori: lì scrivono anche altri. */
const MIE = `c.origine IN ('app','telegram','v1') AND c.id NOT LIKE 'telegram:-%'`;
/** L'ultima chat diversa da questa; dentro un progetto si guarda solo quel progetto. */
const ultima = id => { const q = conv.leggi(id)?.progetto || ''; return db.prepare(`SELECT c.id,c.titolo,c.agente,MAX(m.quando) quando,MAX(m.id) msg FROM conversazioni c JOIN messaggi m ON m.conv=c.id WHERE ${MIE} AND c.id<>? AND (?='' OR c.progetto=?) AND m.ruolo='user' GROUP BY c.id ORDER BY quando DESC LIMIT 1`).get(id || '', q, q); };
const fineDi = id => db.prepare('SELECT MAX(id) n FROM messaggi WHERE conv=?').get(id)?.n;

const liscio = t => ' ' + String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ');
/** Cerca nelle chat passate per parole che contano: vince la chat che ne ha di più, e di più rare. */
export function cerca(testo, { escludi = '', n = 3, giorni = 120 } = {}) {
  const r = radici(testo).filter(w => !VAGHE.test(w)); if (!r.length) return [];
  const l = db.prepare(`SELECT m.id,m.conv,m.ruolo,m.testo,m.quando,c.titolo FROM messaggi m JOIN conversazioni c ON c.id=m.conv WHERE (${MIE} OR c.origine IN ('agenda','obiettivo')) AND c.id<>? AND m.quando>? AND m.ruolo IN ('user','assistant') ORDER BY m.id DESC LIMIT 8000`).all(escludi, Date.now() - giorni * 864e5).map(m => { const x = liscio(m.testo.slice(0, 6000)); return { ...m, t: r.filter(w => x.includes(' ' + w)) }; });
  const peso = new Map(r.map(w => [w, Math.log(1 + l.length / (1 + l.filter(m => m.t.includes(w)).length))])), tot = [...peso.values()].reduce((a, b) => a + b, 0), g = new Map();
  for (const m of l) if (m.t.length) { const x = g.get(m.conv) || { conv: m.conv, titolo: m.titolo, quando: m.quando, tutte: new Set(), meglio: null, forza: 0 }; m.t.forEach(w => x.tutte.add(w)); const f = m.t.reduce((s, w) => s + peso.get(w), 0) * (m.ruolo === 'user' ? 1.15 : 1); if (f > x.forza) { x.forza = f; x.meglio = m; } g.set(m.conv, x); }
  return [...g.values()].map(x => ({ ...x, punti: [...x.tutte].reduce((s, w) => s + peso.get(w), 0) / tot })).filter(x => x.punti >= (r.length > 2 ? 0.5 : 0.99) && x.forza > 0).sort((a, b) => b.punti - a.punti || b.quando - a.quando).slice(0, n);
}
export const racconta = l => l.map(x => { const vicini = db.prepare("SELECT ruolo,testo FROM messaggi WHERE conv=? AND id>=? AND ruolo IN ('user','assistant') ORDER BY id LIMIT 3").all(x.conv, x.meglio.id); return Tr`[${new Date(x.meglio.quando).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' })}, chat «${x.titolo || Tr('senza titolo')}»]` + '\n' + vicini.map(m => `${m.ruolo === 'user' ? Tr('Utente') : Tr('Tu')}: ${corto(m.testo, 500)}`).join('\n'); }).join('\n\n');

/** A quale discorso si riaggancia questo messaggio, se si riaggancia a qualcosa. Chi scrive in una chat già avviata parla di quella; Telegram fa eccezione, perché ne ha una sola per sempre. */
export function riprende(id, testo, ora = Date.now()) {
  const mio = db.prepare("SELECT MAX(quando) q FROM messaggi WHERE conv=? AND ruolo='user'").get(id)?.q || 0, u = ultima(id);
  if (mio && (!String(id).startsWith('telegram:') || ora - mio < ORA / 2 || !u || u.quando < mio)) return null; // il discorso è già questo
  if (rimanda(testo)) { const [x] = cerca(testo, { escludi: id, n: 1 }); if (x && x.meglio.id) { const fino = db.prepare('SELECT id FROM messaggi WHERE conv=? AND id>=? ORDER BY id LIMIT 4').all(x.conv, x.meglio.id).at(-1).id; return { conv: x.conv, msg: fino, titolo: x.titolo || '', quando: x.meglio.quando }; } }
  if (!u || ora - u.quando > RECENTE || !seguito(testo)) return null; return { conv: u.id, msg: fineDi(u.id), titolo: u.titolo || '', quando: u.quando };
}
/** Una riga su ciò di cui si parlava un attimo fa: chi risponde al telefono sa già com'era finita la chat. */
export function pocoFa(id, ora = Date.now()) {
  const u = ultima(id); if (!u || ora - u.quando > ORA) return ''; const l = conv.messaggi(u.id).filter(m => m.ruolo === 'user' || m.ruolo === 'assistant'), io = l.findLast(m => m.ruolo === 'user'), lei = l.findLast(m => m.ruolo === 'assistant'); if (!io) return '';
  return Tr`${ora - u.quando < 12e4 ? Tr('Un momento fa') : Tr`${Math.round((ora - u.quando) / 6e4)} minuti fa`}, in un'altra chat, l'utente ha scritto: "${corto(io.testo, 220)}"${lei && lei.id > io.id ? Tr`, e tu hai risposto: "${corto(lei.testo, 320)}"` : ''}`;
}
/** I messaggi che stanno prima di un filo, con i fili dei fili: tre chat di fila sono un discorso solo. */
export function pezzo(f, giro = 0) {
  if (!f?.conv || giro > 4) return []; const l = conv.messaggi(f.conv).filter(m => m.id <= f.msg && (m.ruolo === 'user' || m.ruolo === 'assistant')); let n = 0, r = [];
  for (const m of l.flatMap(m => m.extra?.filo ? [...pezzo(m.extra.filo, giro + 1), m] : [m]).slice(-8).reverse()) { n += (m.testo || '').length; if (n > 12000 && r.length > 1) break; r.unshift(m); } return r;
}
export const srotola = l => l.flatMap(m => m.extra?.filo ? [...pezzo(m.extra.filo), m] : [m]);
