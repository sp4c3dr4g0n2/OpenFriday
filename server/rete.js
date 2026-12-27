// La mappa neurale: ogni cosa che OpenFriday sa fare è un pezzo, e i fili dicono chi lavora con chi. Non è solo un disegno:
// un filo tra una parte e uno strumento le permette di usarlo, un filo tra due parti permette loro di farsi domande, un filo tolto lo impedisce.
// I fili si rinforzano quando due cose lavorano insieme e tornano indietro quando non servono. Quelli bloccati restano come li hai messi.
import crypto from 'node:crypto';
import { Tr } from './lingua.js';
import { REGIONI, cfg, agente } from './config.js'; import { db, lavori } from './db.js'; import { bus, emetti } from './bus.js'; import { azione } from './nomi.js'; import * as skill from './skill.js'; import { PRONTE } from './skill-base.js'; import { piatto } from './util.js';

db.exec(`CREATE TABLE IF NOT EXISTS rete_fili(a TEXT NOT NULL, b TEXT NOT NULL, forza REAL NOT NULL, bloccato INTEGER DEFAULT 0, tolto INTEGER DEFAULT 0, chi TEXT, quando INTEGER, visto INTEGER, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS rete_moduli(id TEXT PRIMARY KEY, nome TEXT NOT NULL, compito TEXT NOT NULL, modello TEXT, stile TEXT, chi TEXT, quando INTEGER, usi INTEGER DEFAULT 0, visto INTEGER);
CREATE TABLE IF NOT EXISTS rete_storia(id INTEGER PRIMARY KEY, chi TEXT, cosa TEXT NOT NULL, prima TEXT, perche TEXT, quando INTEGER, annullata INTEGER DEFAULT 0);`);
// `istruzioni`: ciò che il modulo ha imparato da solo su come lavorare. Il compito resta quello scritto da chi l'ha creato.
for (const c of ['istruzioni TEXT', 'bene INTEGER DEFAULT 0', 'male INTEGER DEFAULT 0']) try { db.exec(`ALTER TABLE rete_moduli ADD COLUMN ${c}`); } catch {}
const q = {}, p = s => q[s] ||= db.prepare(s);

/** Chi parla con te. Gli altri pezzi hanno il nome del loro genere davanti: "strumento:cerca_web", "skill:…", "modulo:…". */
export const CENTRO = 'coordinatore', PARTI = REGIONI.map(r => r.id).filter(r => r !== CENTRO);
const META = 21 * 864e5, SOTTILE = 0.06, CELATO = 0.05, NASCE = 0.3, PASSO = 0.07, MODULI = 24;
let tSkill = 0, lSkill = []; /** Leggere le skill vuol dire aprire dei file: qui basta saperlo ogni tanto. */ const leSkill = () => { if (Date.now() - tSkill > 3000) { lSkill = skill.lista(); tSkill = Date.now(); } return lSkill; };
let doti = {}, catalogo = () => []; /** Il cervello dice che cosa ha di suo ogni parte; gli strumenti dicono quali ci sono. */
export const parti = d => { doti = d; }, attrezzi = f => { catalogo = f; };

const ord = (a, b) => a < b ? [a, b] : [b, a], chiave = (a, b) => ord(a, b).join('|'), tipoDi = id => id.includes(':') ? id.slice(0, id.indexOf(':')) : id === CENTRO ? 'centro' : 'parte', nudo = id => id.slice(id.indexOf(':') + 1);

/** I fili di fabbrica: quelli che ci sono prima che qualcuno impari o cambi qualcosa. */
let tDiBase, vecchia = 0; function diBase() {
  if (tDiBase && Date.now() - vecchia < 4000) return tDiBase; const m = new Map(), f = (a, b, x) => { const k = chiave(a, b); m.set(k, Math.max(m.get(k) || 0, x)); }, presi = new Set(), c = catalogo();
  for (const r of PARTI) { f(CENTRO, r, 0.5); for (const n of doti[r]?.strumenti || []) { f(r, 'strumento:' + n, 0.32); presi.add(n); } for (const x of doti[r]?.chiede || []) f(r, x, 0.28); }
  // Friday può usare tutto: verso ciò che è già di una parte il filo c'è ma non si vede, finché non lo usa davvero.
  for (const t of c) f(CENTRO, 'strumento:' + t.name, presi.has(t.name) ? CELATO : 0.16);
  for (const s of leSkill()) if (!s.spenta) { const r = PRONTE.find(x => x.id === s.id)?.regioni || []; for (const x of r) f(x, 'skill:' + s.id, 0.2); f(CENTRO, 'skill:' + s.id, r.length ? CELATO : 0.2); }
  tDiBase = m; vecchia = Date.now(); return m;
}
const righe = () => p('SELECT * FROM rete_fili').all(), leggi = (a, b) => p('SELECT * FROM rete_fili WHERE a=? AND b=?').get(...ord(a, b));
/** Quanto è forte adesso: ciò che si è imparato svanisce piano, a metà ogni tre settimane, e resta la base. Un filo tirato da te si assottiglia ma non sparisce da solo. */
const viva = (r, base, ora = Date.now()) => { if (r.tolto) return 0; if (r.bloccato) return r.forza; const b = r.chi === 'utente' ? Math.max(base, NASCE) : base; return b + (r.forza - b) * 2 ** (-Math.max(0, ora - (r.visto || r.quando)) / META); };
/** Tutti i fili che ci sono, con la loro forza. */
export function fili() {
  const m = diBase(), ora = Date.now(), l = new Map(); for (const [k, f] of m) { const [a, b] = k.split('|'); l.set(k, { a, b, f, base: true }); }
  for (const r of righe()) { const k = `${r.a}|${r.b}`, base = m.get(k) || 0, f = viva(r, base, ora); if (r.tolto || f < SOTTILE && !base) { l.delete(k); continue; } l.set(k, { a: r.a, b: r.b, f, ...(base ? { base: true } : {}), ...(r.bloccato ? { bloccato: true } : {}), ...(r.chi ? { chi: r.chi } : {}) }); }
  const ci = new Set([CENTRO, ...PARTI, ...moduli().map(x => x.id)]), c = new Set(catalogo().map(t => t.name)), sk = new Set(leSkill().filter(s => !s.spenta).map(s => s.id)), esiste = id => ci.has(id) || tipoDi(id) === 'strumento' && c.has(nudo(id)) || tipoDi(id) === 'skill' && sk.has(nudo(id));
  return [...l.values()].filter(x => esiste(x.a) && esiste(x.b)).map(x => ({ ...x, f: Math.round(x.f * 1000) / 1000 }));
}
const vicini = id => fili().filter(x => x.a === id || x.b === id).map(x => ({ id: x.a === id ? x.b : x.a, f: x.f })).sort((a, b) => b.f - a.f);

/* ---------- i moduli: parti nuove, con un compito e un modello loro */
export const moduli = () => p('SELECT * FROM rete_moduli ORDER BY quando').all(), modulo = id => p('SELECT * FROM rete_moduli WHERE id=?').get(id);
/** Quelli collegati a qualcosa lavorano; gli altri galleggiano finché qualcuno decide. */
export const sciolto = id => !vicini(id).length;
/** Che cosa sa fare un pezzo che lavora: per le parti di sempre è la dote più i fili, per un modulo sono solo i fili. `nuda`: senza ciò che ha imparato, per confrontare due istruzioni alla pari. */
export function dote(id, nuda) {
  const m = tipoDi(id) === 'modulo' ? modulo(id) : null, d = m ? { stile: m.stile || 'veloce', strumenti: [], chiede: [], prompt: m.compito + (m.istruzioni && !nuda ? ' ' + m.istruzioni : ''), modulo: true } : doti[id]; if (!d) return null;
  const v = vicini(id), s = v.filter(x => tipoDi(x.id) === 'strumento').map(x => nudo(x.id)), base = diBase(), c = v.map(x => x.id).filter(x => ['parte', 'modulo'].includes(tipoDi(x)) && (!base.has(chiave(id, x)) || doti[id]?.chiede?.includes(x)));
  return { ...d, strumenti: s, ...(d.chiede || c.length ? { chiede: c } : {}) };
}
/** Chi può chiamare chi compone la risposta: le parti a cui non hai tolto il filo e i moduli collegati a lui o a una di loro. */
export const chiamabili = () => { const v = new Set(vicini(CENTRO).map(x => x.id)); return [...REGIONI.filter(r => r.id !== CENTRO && v.has(r.id)), ...moduli().filter(m => v.has(m.id)).map(m => ({ id: m.id, nome: m.nome, compito: m.compito.split(/[.\n]/)[0].slice(0, 160), modulo: true }))]; };
export const nomeDi = id => { const t = tipoDi(id); return t === 'modulo' ? modulo(id)?.nome || Tr('Modulo') : t === 'strumento' ? azione(nudo(id)) : t === 'skill' ? leSkill().find(s => s.id === nudo(id))?.nome || nudo(id) : id === CENTRO ? agente(cfg.agente)?.nome || 'Friday' : REGIONI.find(r => r.id === id)?.nome || id; };
export const ruolo = id => tipoDi(id) === 'modulo' ? modulo(id)?.modello || 'auto' : cfg.cervello.ruoli[id];
/** Le skill legate a mano a una parte: valgono anche quando le parole del compito non bastano a sceglierle. */
/** Gli strumenti che hai staccato da chi compone la risposta: non li usa più da solo, anche se una parte può ancora farlo. */
export const staccati = () => new Set(p("SELECT a, b FROM rete_fili WHERE tolto=1 AND (a=? OR b=?)").all(CENTRO, CENTRO).map(r => r.a === CENTRO ? r.b : r.a).filter(x => tipoDi(x) === 'strumento').map(nudo));
/** Un filo tolto tra una parte e una skill: quella parte non la segue più, anche se le parole combaciano. */
export const senzaSkill = (parte, s) => !!leggi(parte, 'skill:' + s)?.tolto;
/** Tutto ciò che esiste, anche se nella mappa disegnata non compare perché non si usa mai. */
export const tutti = () => [...REGIONI.map(r => ({ id: r.id, nome: r.nome, tipo: tipoDi(r.id) })), ...moduli().map(m => ({ id: m.id, nome: m.nome, tipo: 'modulo' })), ...catalogo().map(t => ({ id: 'strumento:' + t.name, nome: azione(t.name), tipo: 'strumento' })), ...leSkill().filter(s => !s.spenta).map(s => ({ id: 'skill:' + s.id, nome: s.nome, tipo: 'skill' }))];
export const legati = (a, b) => fili().some(x => x.a === ord(a, b)[0] && x.b === ord(a, b)[1]);
export const skillDi = id => { const m = diBase(); return fili().filter(x => (x.a === id || x.b === id) && !m.has(`${x.a}|${x.b}`)).map(x => x.a === id ? x.b : x.a).filter(x => tipoDi(x) === 'skill').map(nudo); };

/* ---------- cambiare */
const storia = (chi, cosa, prima, perche) => { const id = Number(p('INSERT INTO rete_storia(chi,cosa,prima,perche,quando) VALUES(?,?,?,?,?)').run(chi, JSON.stringify(cosa), prima ? JSON.stringify(prima) : null, perche || null, Date.now()).lastInsertRowid); p('DELETE FROM rete_storia WHERE id<=?').run(id - 400); tDiBase = null; emetti('rete', { chi, cosa: { ...cosa, ...(cosa.a ? { nomi: [nomeDi(cosa.a), nomeDi(cosa.b)] } : {}) }, id, perche }); return id; };
const metti = r => p('INSERT INTO rete_fili(a,b,forza,bloccato,tolto,chi,quando,visto) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET forza=excluded.forza,bloccato=excluded.bloccato,tolto=excluded.tolto,chi=excluded.chi,quando=excluded.quando,visto=excluded.visto').run(r.a, r.b, r.forza, r.bloccato ? 1 : 0, r.tolto ? 1 : 0, r.chi || null, r.quando || Date.now(), r.visto || Date.now());
const vero = id => { if (typeof id === 'string' && esiste(id)) return id; throw new Error(Tr('Nella mappa non c\'è: ') + id); };
/** Che cosa cambia se due pezzi si collegano, detto in una riga. Nessun filo è finto: se non farebbe nulla, non si può tirare. */
export function effetto(a, b) {
  const chi = x => ['centro', 'parte', 'modulo'].includes(tipoDi(x)); if (!chi(a)) [a, b] = [b, a]; const A = nomeDi(a), B = nomeDi(b); if (!chi(a)) return tipoDi(a) === 'strumento' && tipoDi(b) === 'strumento' ? Tr`Quando si usa "${A}" si prova anche "${B}"` : null;
  if (chi(b)) return a === CENTRO || b === CENTRO ? Tr`${nomeDi(CENTRO)} può far lavorare "${a === CENTRO ? B : A}"` : Tr`"${A}" e "${B}" possono farsi domande`;
  return tipoDi(b) === 'strumento' ? Tr`"${A}" può usare "${B}"` : Tr`"${A}" segue la skill "${B}"`;
}
export function collega(a, b, chi = 'utente', perche) {
  vero(a); vero(b); if (a === b) throw new Error(Tr('Un pezzo non si collega a sé stesso')); if (!effetto(a, b)) throw new Error(Tr('Questi due non hanno modo di aiutarsi: collega un pezzo che lavora, per esempio una parte, a uno strumento o a una skill'));
  const r = leggi(a, b), base = diBase().get(chiave(a, b)) || 0; if (r?.bloccato && chi !== 'utente') throw new Error(Tr('Questo filo l\'ha bloccato l\'utente')); if (r?.tolto && r.chi === 'utente' && chi !== 'utente') throw new Error(Tr('Questo filo l\'ha tolto l\'utente: non rimetterlo'));
  const f = r ? viva(r, base) : base; if (f >= SOTTILE && !r?.tolto && (chi !== 'utente' || f >= NASCE)) return { f, gia: true }; const [x, y] = ord(a, b); metti({ a: x, b: y, forza: Math.max(NASCE, f), chi }); storia(chi, { fa: 'collega', a, b }, { filo: r || { a: x, b: y, manca: true } }, perche); return { f: Math.max(NASCE, f), effetto: effetto(a, b) };
}
export function scollega(a, b, chi = 'utente', perche) {
  const r = leggi(a, b), base = diBase().get(chiave(a, b)) || 0; if (!r && !base || r?.tolto) return false; if (r?.bloccato && chi !== 'utente') throw new Error(Tr('Questo filo l\'ha bloccato l\'utente')); const [x, y] = ord(a, b); if (chi !== 'utente' && [x, y].includes(CENTRO) && PARTI.some(z => z === x || z === y)) throw new Error(Tr('Le parti di base restano collegate al centro: può staccarle solo l\'utente'));
  if (base) metti({ a: x, b: y, forza: 0, tolto: 1, chi }); else p('DELETE FROM rete_fili WHERE a=? AND b=?').run(x, y); storia(chi, { fa: 'scollega', a, b }, { filo: r || { a: x, b: y, manca: true } }, perche); return true;
}
export function blocca(a, b, si = true) { const [x, y] = ord(a, b), r = leggi(a, b), base = diBase().get(chiave(a, b)) || 0, f = r ? viva(r, base) : base; if (!f) throw new Error(Tr('Questo filo non c\'è più')); metti({ a: x, b: y, forza: f, bloccato: si, chi: 'utente' }); storia('utente', { fa: si ? 'blocca' : 'sblocca', a, b }, { filo: r || { a: x, b: y, manca: true } }); return { bloccato: !!si, f }; }
/** Un modulo nuovo. Senza `con` nasce sciolto: sta nella mappa ma non lavora finché qualcuno non lo collega. */
export function crea({ nome, compito, modello, stile, con = [] }, chi = 'utente', perche) {
  nome = String(nome || '').replace(/[\s|]+/g, ' ').trim().slice(0, 28); compito = String(compito || '').trim().slice(0, 1600); if (!nome || !compito) throw new Error(Tr('Servono un nome e che cosa deve fare')); const m = moduli(); if (m.length >= MODULI) throw new Error(Tr('I moduli sono già tanti: prima toglie uno che non serve')); if (m.some(x => x.nome.toLowerCase() === nome.toLowerCase()) || REGIONI.some(r => r.nome.toLowerCase() === nome.toLowerCase())) throw new Error(Tr`"${nome}" c'è già`);
  for (const x of con) vero(x); let id = 'modulo:' + (piatto(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || crypto.randomBytes(3).toString('hex')); if (modulo(id)) id += '-' + crypto.randomBytes(2).toString('hex'); p('INSERT INTO rete_moduli(id,nome,compito,modello,stile,chi,quando,visto) VALUES(?,?,?,?,?,?,?,?)').run(id, nome, compito, modello || 'auto', stile || 'veloce', chi, Date.now(), Date.now());
  for (const x of con) if (effetto(id, x)) { const [a, b] = ord(id, x); metti({ a, b, forza: 0.4, chi }); } storia(chi, { fa: 'crea', id, nome, con: con.map(nomeDi) }, { modulo: id }, perche); return modulo(id);
}
export function togli(id, chi = 'utente', perche) {
  const m = modulo(id); if (!m) throw new Error(Tr('Si possono togliere solo i moduli aggiunti: le parti di base si staccano')); const f = righe().filter(r => r.a === id || r.b === id); if (chi !== 'utente' && (m.chi === 'utente' || f.some(r => r.bloccato))) throw new Error(Tr('Questo modulo è dell\'utente: può toglierlo solo lui'));
  p('DELETE FROM rete_fili WHERE a=? OR b=?').run(id, id); p('DELETE FROM rete_moduli WHERE id=?').run(id); storia(chi, { fa: 'togli', id, nome: m.nome }, { era: m, fili: f }, perche); return true;
}
/** Friday e l'entropia possono migliorare il modo di lavorare di un modulo; nome, compito e modello di quelli fatti da te li cambi solo tu. */
export function ritocca(id, { nome, compito, modello, stile, istruzioni }, chi = 'utente', perche) {
  const m = modulo(id); if (!m) throw new Error(Tr('Questo modulo non c\'è più')); if (chi !== 'utente' && m.chi === 'utente' && [nome, compito, modello].some(x => x !== undefined)) throw new Error(Tr('Questo modulo è dell\'utente: può cambiarlo solo lui'));
  const n = { nome: String(nome ?? m.nome).replace(/[\s|]+/g, ' ').trim().slice(0, 28) || m.nome, compito: String(compito ?? m.compito).trim().slice(0, 1600) || m.compito, modello: modello ?? m.modello, stile: stile ?? m.stile, istruzioni: istruzioni === undefined ? m.istruzioni : String(istruzioni || '').trim().slice(0, 1200) || null };
  if (Object.keys(n).every(k => n[k] === m[k])) return m; p('UPDATE rete_moduli SET nome=?, compito=?, modello=?, stile=?, istruzioni=? WHERE id=?').run(n.nome, n.compito, n.modello, n.stile, n.istruzioni, id); storia(chi, { fa: 'ritocca', id, nome: n.nome }, { era: m }, perche); return modulo(id);
}
export const cambiamenti = (n = 30) => p('SELECT * FROM rete_storia ORDER BY id DESC LIMIT ?').all(n).map(r => { const c = JSON.parse(r.cosa); return { id: r.id, chi: r.chi, perche: r.perche, quando: r.quando, annullata: !!r.annullata, cosa: { ...c, ...(c.a ? { nomi: [nomeDi(c.a), nomeDi(c.b)] } : {}) } }; });
/** Rimette com'era prima di quel cambiamento. */
export function annulla(id) {
  const r = p('SELECT * FROM rete_storia WHERE id=? AND annullata=0').get(id); if (!r) throw new Error(Tr('Questo cambiamento è già stato annullato')); const x = r.prima ? JSON.parse(r.prima) : {};
  if (x.filo) x.filo.manca ? p('DELETE FROM rete_fili WHERE a=? AND b=?').run(x.filo.a, x.filo.b) : metti(x.filo); if (x.modulo) { p('DELETE FROM rete_fili WHERE a=? OR b=?').run(x.modulo, x.modulo); p('DELETE FROM rete_moduli WHERE id=?').run(x.modulo); }
  if (x.era) { const m = x.era; const ora = modulo(m.id) || {}; p('INSERT OR REPLACE INTO rete_moduli(id,nome,compito,modello,stile,chi,quando,usi,visto,istruzioni,bene,male) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(m.id, m.nome, m.compito, m.modello, m.stile, m.chi, m.quando, Math.max(m.usi || 0, ora.usi || 0), ora.visto || m.visto, m.istruzioni || null, ora.bene ?? m.bene ?? 0, ora.male ?? m.male ?? 0); for (const f of x.fili || []) metti(f); }
  p('UPDATE rete_storia SET annullata=1 WHERE id=?').run(id); tDiBase = null; emetti('rete', { chi: 'utente', cosa: { fa: 'annulla' }, id }); return true;
}

/* ---------- imparare dall'uso */
/** Due cose hanno appena lavorato insieme: il loro filo si rinforza, e se non c'era ne nasce uno. */
export function insieme(a, b, quanto = PASSO) {
  if (!a || !b || a === b || !esiste(a) || !esiste(b) || !effetto(a, b)) return; const [x, y] = ord(a, b), r = leggi(x, y); if (r && (r.bloccato || r.tolto)) return; const base = diBase().get(`${x}|${y}`) || 0, f = r ? viva(r, base) : base, ora = Date.now();
  p('INSERT INTO rete_fili(a,b,forza,quando,visto) VALUES(?,?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET forza=excluded.forza, visto=excluded.visto').run(x, y, Math.min(1, f + (1 - f) * quanto), ora, ora);
}
const esiste = id => { const t = tipoDi(id); return id === CENTRO || PARTI.includes(id) || t === 'modulo' && !!modulo(id) || t === 'strumento' && catalogo().some(x => x.name === nudo(id)) || t === 'skill' && leSkill().some(s => s.id === nudo(id)); };
const giri = new Map(); let ascolta = false;
/** Impara da ciò che passa sul canale degli eventi: chi usa che cosa, che cosa si usa di seguito, chi fa domande a chi. I lavori di prova non ci passano. */
export function avvia() {
  if (ascolta) return; ascolta = true; try { semina(); } catch {}
  bus.on('evento', e => { try {
    if (e.tipo === 'strumento.fine' && e.ok) { const s = 'strumento:' + e.nome, chi = e.nodo && !e.nodo.startsWith('sub:') ? e.nodo : CENTRO, prima = giri.get(e.giro); insieme(chi, s); if (prima && prima !== s) insieme(prima, s, PASSO * 0.6); giri.set(e.giro, s); if (giri.size > 200) giri.delete(giri.keys().next().value); }
    else if (e.tipo === 'segnale' && e.ok !== false && !e.ok) { insieme(e.da, e.a); }
  } catch {} });
  const pulisci = () => { const m = diBase(); for (const r of righe()) if (!r.tolto && !r.bloccato) { const base = m.get(`${r.a}|${r.b}`) || 0; if (!base && viva(r, 0) < SOTTILE) p('DELETE FROM rete_fili WHERE a=? AND b=?').run(r.a, r.b); } }; setTimeout(pulisci, 60e3).unref(); setInterval(pulisci, 6 * 36e5).unref();
}
/** Com'è andato un lavoro affidato a un modulo: da qui si capisce quali servono davvero. */
export const esito = (id, ok) => { if (tipoDi(id) === 'modulo') p(`UPDATE rete_moduli SET usi=usi+1, ${ok ? 'bene=bene+1' : 'male=male+1'}, visto=? WHERE id=?`).run(Date.now(), id); };
const PAROLE = t => new Set((piatto(String(t)).toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter(w => !VUOTE.has(w)).map(w => w.slice(0, 6))), VUOTE = new Set('questo questa quello quella quando dove come della delle degli dello nella nelle negli sulla sulle dalla dalle anche ancora solo sempre ogni tutto tutti tutte altra altro altri fare fatto sono essere hanno avere puoi devi deve dopo prima senza sotto sopra molto poco bene meglio with from this that these those your have what when where which will would should into them they then than about after before'.split(' '));
/** Quali moduli l'utente ha chiamato per nome: "chiedilo a Meteo", "usa Meteo". */
export const nominati = t => moduli().filter(m => !sciolto(m.id) && new RegExp(`(^|[^\\p{L}\\p{N}])${m.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(t) && (m.nome.includes(' ') || new RegExp(`(?<!\\p{L})(?:modulo|chied\\p{L}*|us[aio]\\p{L}*|con|fai|fallo|affida\\p{L}*|passa\\p{L}*|module|ask|use|using|with|let|have|give)(?!\\p{L})[^.!?\\n]{0,24}${m.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu').test(t)));
/** I moduli il cui compito somiglia a ciò che si chiede: due parole in comune che contano, meglio se finora hanno lavorato bene. */
export function adatti(t, n = 3) { const w = PAROLE(t); return moduli().filter(m => !sciolto(m.id)).map(m => { const x = PAROLE(m.nome + ' ' + m.compito), c = [...w].filter(k => x.has(k)).length; return { m, c, v: c + ((m.bene || 0) - (m.male || 0) * 2) / 20 }; }).filter(x => x.c >= 2 && !((x.m.male || 0) >= 4 && x.m.male > x.m.bene)).sort((a, b) => b.v - a.v).slice(0, n).map(x => x.m); }
/** Con che cosa ha senso collegare un modulo che deve fare questo: ciò che ne parla, più ciò che di solito gli lavora accanto. */
export function suggerisci(testo, n = 4) {
  const w = PAROLE(testo); if (!w.size) return []; const f = fili(), base = [...REGIONI.filter(r => r.id !== CENTRO).map(r => ({ id: r.id, t: `${r.nome} ${r.compito} ${doti[r.id]?.prompt || ''}`, nome: r.nome })), ...catalogo().map(t => ({ id: 'strumento:' + t.name, t: `${azione(t.name)} ${t.name.replace(/_/g, ' ')} ${t.description || ''}`, nome: azione(t.name) })), ...leSkill().filter(s => !s.spenta).map(s => ({ id: 'skill:' + s.id, t: `${s.nome} ${s.descrizione || ''}`, nome: s.nome }))];
  const forza = new Map(); for (const x of f) for (const id of [x.a, x.b]) forza.set(id, Math.max(forza.get(id) || 0, x.f)); const l = base.map(x => { const p1 = PAROLE(x.nome), p2 = PAROLE(x.t); let v = 0; for (const k of w) v += p1.has(k) ? 3 : p2.has(k) ? 1 : 0; return { id: x.id, nome: x.nome, v: v / Math.sqrt(4 + p2.size) + (v ? (forza.get(x.id) || 0) * 0.15 : 0) }; }).filter(x => x.v > 0.3).sort((a, b) => b.v - a.v);
  return [{ id: CENTRO, nome: nomeDi(CENTRO) }, ...l.slice(0, n).map(({ id, nome }) => ({ id, nome }))];
}
/** La prima volta la mappa parte da ciò che è già successo: gli strumenti usati finora e quelli usati uno dopo l'altro. */
function semina() {
  if (righe().length) return; const ora = Date.now(); for (const x of p('SELECT passi, quando FROM lavori ORDER BY id DESC LIMIT 600').all().reverse()) try {
    let prima = null; const peso = 2 ** (-(ora - x.quando) / META); for (const s of JSON.parse(x.passi || '[]')) { if (!s.n || s.ok === false) continue; const id = 'strumento:' + s.n; insieme(CENTRO, id, PASSO * peso); if (prima && prima !== id) insieme(prima, id, PASSO * 0.6 * peso); prima = id; } } catch {}
}
/** Le accoppiate di strumenti decise da te o da Friday, o nate dall'uso: si suggeriscono a chi li ha tutti e due. */
export function abitudini(nomi) { const ha = new Set(nomi); return fili().filter(x => tipoDi(x.a) === 'strumento' && tipoDi(x.b) === 'strumento' && (x.chi || x.f >= 0.45) && ha.has(nudo(x.a)) && ha.has(nudo(x.b))).sort((a, b) => b.f - a.f).slice(0, 4).map(x => [nudo(x.a), nudo(x.b)]); }
export const inserto = nomi => { const l = abitudini(nomi); return l.length ? Tr`\nStrumenti che qui funzionano bene insieme: ${l.map(x => x.join(' + ')).join('; ')}.` : ''; };

/** Un pezzo da vicino: che cos'è, con chi è collegato e che cosa comporta ogni filo. */
export function dettagli(id) {
  if (!esiste(id)) throw new Error(Tr('Nella mappa non c\'è: ') + id); const t = tipoDi(id), m = t === 'modulo' ? modulo(id) : null, f = fili().filter(x => (x.a === id || x.b === id) && (x.f >= SOTTILE || x.bloccato)).sort((a, b) => b.f - a.f), n = nudo(id);
  const che = m ? m.compito : t === 'strumento' ? catalogo().find(x => x.name === n)?.description : t === 'skill' ? leSkill().find(s => s.id === n)?.descrizione : REGIONI.find(r => r.id === id)?.compito;
  return { id, tipo: t, nome: nomeDi(id), che: String(che || '').slice(0, 600), ...(m ? { modello: m.modello, chi: m.chi, quando: m.quando, usi: m.usi, bene: m.bene || 0, male: m.male || 0, istruzioni: m.istruzioni || '' } : {}), ruolo: ['parte', 'centro'].includes(t) ? ruolo(id) : undefined, fili: f.map(x => { const v = x.a === id ? x.b : x.a; return { id: v, nome: nomeDi(v), tipo: tipoDi(v), f: x.f, bloccato: !!x.bloccato, chi: x.chi, effetto: effetto(id, v) }; }), senza: righe().filter(r => r.tolto && (r.a === id || r.b === id)).map(r => { const v = r.a === id ? r.b : r.a; return { id: v, nome: nomeDi(v), tipo: tipoDi(v) }; }).filter(x => esiste(x.id)) };
}

/* ---------- la mappa da disegnare */
/** Una cosa, una stella. Le parti e i moduli ci sono sempre; degli strumenti e delle skill, quelli usati o legati da qualcuno, i più vivi per primi. */
export function mappa(tetto = 44) {
  const f = fili().filter(x => x.f >= SOTTILE || x.bloccato), usi = {}, sk = lavori.usoSkill(); for (const x of p('SELECT passi FROM lavori ORDER BY id DESC LIMIT 2000').all()) try { for (const s of JSON.parse(x.passi || '[]')) if (s.n && s.ok !== false) usi[s.n] = (usi[s.n] || 0) + 1; } catch {}
  const pezzi = [{ id: CENTRO, tipo: 'centro', nome: nomeDi(CENTRO) }, ...REGIONI.filter(r => r.id !== CENTRO).map(r => ({ id: r.id, tipo: 'parte', nome: r.nome, che: r.compito })), ...moduli().map(m => ({ id: m.id, tipo: 'modulo', nome: m.nome, che: m.compito, chi: m.chi, modello: m.modello, usi: m.usi }))], ci = new Set(pezzi.map(x => x.id));
  const conta = new Map(); for (const x of f) for (const id of [x.a, x.b]) { const c = conta.get(id) || { f: 0, mano: 0 }; c.f += Math.max(0, x.f - 0.16); if (x.chi || x.bloccato) c.mano = 1; conta.set(id, c); }
  const parti = [...conta].filter(([id]) => !ci.has(id)).map(([id, c]) => { const t = tipoDi(id), n = nudo(id), u = t === 'strumento' ? usi[n] || 0 : sk[n] || 0; return { id, tipo: t, nome: nomeDi(id), usi: u, v: Math.log2(1 + u) + c.f * 2 + c.mano * 20 }; }).filter(x => x.usi || x.v >= 0.3).sort((a, b) => b.v - a.v).slice(0, Math.max(0, tetto - pezzi.length));
  for (const { v, ...x } of parti) { pezzi.push(x); ci.add(x.id); } return { pezzi, fili: f.filter(x => ci.has(x.a) && ci.has(x.b)), tutti: f.length };
}
Object.assign(skill.legami, { di: skillDi, senza: senzaSkill });
