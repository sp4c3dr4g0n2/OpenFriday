import { VUOTE_EN } from './inglese.js';
import { Tr } from './lingua.js';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { CASA } from './config.js'; import { dati } from './passaggio.js'; import { chi } from './turno.js';

export const db = new DatabaseSync(path.join(CASA, 'friday.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS conversazioni(id TEXT PRIMARY KEY, agente TEXT NOT NULL, titolo TEXT, origine TEXT DEFAULT 'app', creata INTEGER, aggiornata INTEGER);
CREATE TABLE IF NOT EXISTS messaggi(id INTEGER PRIMARY KEY, conv TEXT NOT NULL REFERENCES conversazioni(id) ON DELETE CASCADE, ruolo TEXT, testo TEXT, extra TEXT, quando INTEGER);
CREATE TABLE IF NOT EXISTS copie(id INTEGER PRIMARY KEY, percorso TEXT NOT NULL, copia TEXT, quando INTEGER, conv TEXT, annullata INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS im ON messaggi(conv,id);
CREATE TABLE IF NOT EXISTS piani(msg INTEGER PRIMARY KEY REFERENCES messaggi(id) ON DELETE CASCADE, dati TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lezioni(id INTEGER PRIMARY KEY, regione TEXT NOT NULL, compito TEXT, problema TEXT, prima TEXT, dopo TEXT, quando INTEGER, usata INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS migliorie(id INTEGER PRIMARY KEY, regione TEXT NOT NULL, testo TEXT, prima TEXT, perche TEXT, prove TEXT, esito TEXT, quando INTEGER);
CREATE TABLE IF NOT EXISTS lavori(id INTEGER PRIMARY KEY, agente TEXT, conv TEXT, richiesta TEXT, passi TEXT, quando INTEGER, skill TEXT);
CREATE TABLE IF NOT EXISTS memorie(id INTEGER PRIMARY KEY, agente TEXT, testo TEXT NOT NULL, fissa INTEGER DEFAULT 0, origine TEXT, quando INTEGER);
CREATE VIRTUAL TABLE IF NOT EXISTS memorie_f USING fts5(testo, content='memorie', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER IF NOT EXISTS mi AFTER INSERT ON memorie BEGIN INSERT INTO memorie_f(rowid,testo) VALUES(new.id,new.testo); END;
CREATE TRIGGER IF NOT EXISTS md AFTER DELETE ON memorie BEGIN INSERT INTO memorie_f(memorie_f,rowid,testo) VALUES('delete',old.id,old.testo); END;
CREATE TRIGGER IF NOT EXISTS mu AFTER UPDATE OF testo ON memorie BEGIN INSERT INTO memorie_f(memorie_f,rowid,testo) VALUES('delete',old.id,old.testo); INSERT INTO memorie_f(rowid,testo) VALUES(new.id,new.testo); END;`);
dati(db);

try { db.exec('ALTER TABLE conversazioni ADD COLUMN fissata INTEGER DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE conversazioni ADD COLUMN progetto INTEGER'); } catch {}
for (const t of ['lezioni', 'migliorie']) try { db.exec(`ALTER TABLE ${t} ADD COLUMN agente TEXT`); } catch {} // ognuno impara dai suoi errori
for (const c of ['parole TEXT', 'tipo TEXT', 'conv TEXT', 'msg INTEGER', 'stato TEXT', 'usata INTEGER', 'volte INTEGER DEFAULT 0']) try { db.exec('ALTER TABLE memorie ADD COLUMN ' + c); } catch {}
// L'indice nuovo comprende le parole vicine; quello di prima resta, così una versione precedente può riaprire gli stessi dati.
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='memorie_p'").get()) db.exec(`CREATE VIRTUAL TABLE memorie_p USING fts5(testo, parole, content='memorie', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER mpi AFTER INSERT ON memorie BEGIN INSERT INTO memorie_p(rowid,testo,parole) VALUES(new.id,new.testo,new.parole); END;
CREATE TRIGGER mpd AFTER DELETE ON memorie BEGIN INSERT INTO memorie_p(memorie_p,rowid,testo,parole) VALUES('delete',old.id,old.testo,old.parole); END;
CREATE TRIGGER mpu AFTER UPDATE OF testo, parole ON memorie BEGIN INSERT INTO memorie_p(memorie_p,rowid,testo,parole) VALUES('delete',old.id,old.testo,old.parole); INSERT INTO memorie_p(rowid,testo,parole) VALUES(new.id,new.testo,new.parole); END;
INSERT INTO memorie_p(memorie_p) VALUES('rebuild');`);
const q = {}; const p = s => q[s] ||= db.prepare(s);
const riga = r => r && { ...r, extra: r.extra ? JSON.parse(r.extra) : {} };

export const conv = {
  nuova(agente, origine = 'app', id = crypto.randomUUID(), titolo = '') { const t = Date.now(); p('INSERT INTO conversazioni(id,agente,titolo,origine,creata,aggiornata) VALUES(?,?,?,?,?,?)').run(id, agente, titolo, origine, t, t); return conv.leggi(id); },
  leggi: id => p('SELECT * FROM conversazioni WHERE id=?').get(id),
  lista: (agente, progetto) => progetto ? p('SELECT * FROM conversazioni WHERE progetto=? ORDER BY fissata DESC, aggiornata DESC LIMIT 200').all(progetto) : p('SELECT * FROM conversazioni WHERE agente=? AND origine NOT IN (\'battito\',\'briefing\',\'obiettivo\') ORDER BY fissata DESC, aggiornata DESC LIMIT 200').all(agente),
  cerca: testo => p(`SELECT DISTINCT c.* FROM conversazioni c JOIN messaggi m ON m.conv=c.id WHERE c.origine NOT IN ('battito','briefing') AND m.testo LIKE ? ESCAPE '\\' ORDER BY c.aggiornata DESC LIMIT 50`).all('%' + testo.replace(/[\\%_]/g, '\\$&') + '%'),
  titola: (id, t) => p('UPDATE conversazioni SET titolo=? WHERE id=?').run(t.slice(0, 80), id),
  fissa: (id, si) => p('UPDATE conversazioni SET fissata=? WHERE id=?').run(si ? 1 : 0, id),
  assegna: (id, progetto) => p('UPDATE conversazioni SET progetto=? WHERE id=?').run(progetto || null, id),
  tronca: (id, da) => p('DELETE FROM messaggi WHERE conv=? AND id>=?').run(id, da).changes,
  elimina: id => p('DELETE FROM conversazioni WHERE id=?').run(id),
  messaggi: id => p('SELECT * FROM messaggi WHERE conv=? ORDER BY id').all(id).map(riga),
  messaggio: id => { const r = p('SELECT * FROM messaggi WHERE id=?').get(id); return r && riga(r); },
  modifica: (id, testo, extra) => p('UPDATE messaggi SET testo=?, extra=? WHERE id=?').run(testo, extra ? JSON.stringify(extra) : null, id),
  aggiungi(id, ruolo, testo, extra) {
    const t = Date.now(), r = p('INSERT INTO messaggi(conv,ruolo,testo,extra,quando) VALUES(?,?,?,?,?)').run(id, ruolo, testo, extra ? JSON.stringify(extra) : null, t);
    p('UPDATE conversazioni SET aggiornata=? WHERE id=?').run(t, id);
    return { id: Number(r.lastInsertRowid), conv: id, ruolo, testo, extra: extra || {}, quando: t };
  },
};

const parole = s => [...new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []))].slice(0, 24);
// Parole che non dicono di che cosa si parla.
const VUOTE = new Set((VUOTE_EN + ' ' + 'che chi con per non una uno del dello della dei degli delle dal dallo dalla dai dalle nel nello nella nei nelle sul sullo sulla sui sulle gli alla allo alle agli tra fra come cosa cose quale quali quando quanto quanta quanti quante dove perche piu meno molto poco tutto tutti tutta tutte questo questa questi queste quello quella quelli quelle mio mia miei mie tuo tua tuoi tue suo sua suoi sue sono sei era eri siamo stato stata essere ho hai abbiamo avere fare fai fatto fammi dimmi dammi puoi posso vorrei voglio vuoi devo devi deve grazie ciao per favore anche ancora adesso ora oggi ieri domani sempre mai solo bene male poi gia cosi utente utenti detto dice dire sapere sai mostra trova cerca scrivi leggi apri the and for you with what that this are').split(' '));
/** Le radici delle parole che contano: "vacanze" trova "vacanza". */
export const radici = s => [...new Set((s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !VUOTE.has(w)).map(w => w.length > 5 ? w.slice(0, -1 - (w.length > 8)) : w.length > 4 ? w.slice(0, -1) : w))].slice(0, 30);
/** I ricordi che c'entrano davvero: due parole in comune, oppure una sola se è rara. */
export function affini(l, testo, n = 6) { const r = radici(testo), quanti = new Map(r.map(w => [w, 0])), v = l.map(m => { const x = ` ${`${m.testo} ${m.parole || ''}`.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ')}`, t = r.filter(w => x.includes(' ' + w)); for (const w of t) quanti.set(w, quanti.get(w) + 1); return { m, t }; }), rara = w => w.length > 3 && quanti.get(w) <= Math.max(2, l.length * 0.12); return v.filter(x => x.t.length > 1 || x.t.some(rara)).map(x => ({ m: x.m, v: x.t.reduce((a, w) => a + Math.log(1 + l.length / quanti.get(w)), 0) + Math.min(0.5, (x.m.volte || 0) * 0.05) })).sort((a, b) => b.v - a.v).slice(0, n).map(x => x.m); }
const VIVE = "(agente=? OR agente='tutti') AND stato IS NULL";
export const mem = {
  lista: agente => p(`SELECT * FROM memorie WHERE ${VIVE} ORDER BY fissa DESC, quando DESC`).all(agente),
  aggiungi(agente, testo, origine = 'utente', fissa = 0) {
    testo = testo.trim().slice(0, 2000); if (!testo) throw new Error(Tr('Memoria vuota'));
    const gia = p(`SELECT id FROM memorie WHERE ${VIVE} AND testo=?`).get(agente, testo); if (gia) return gia.id;
    return Number(p('INSERT INTO memorie(agente,testo,fissa,origine,quando) VALUES(?,?,?,?,?)').run(agente, testo, fissa ? 1 : 0, origine, Date.now()).lastInsertRowid);
  },
  modifica: (id, testo, fissa) => p('UPDATE memorie SET testo=?, fissa=? WHERE id=?').run(testo, fissa ? 1 : 0, id),
  elimina: (agente, id) => p("DELETE FROM memorie WHERE id=? AND (agente=? OR agente='tutti')").run(id, agente).changes,
  cerca(agente, testo, n = 6) {
    const w = parole(testo); if (!w.length) return [];
    return p("SELECT m.* FROM memorie_p f JOIN memorie m ON m.id=f.rowid WHERE memorie_p MATCH ? AND (m.agente=? OR m.agente='tutti') AND m.stato IS NULL ORDER BY bm25(memorie_p) LIMIT ?").all([...new Set([...w, ...radici(testo)])].map(x => `"${x}"*`).join(' OR '), agente, n);
  },
  // Fisse sempre, le altre solo se pertinenti: il contesto resta piccolo.
  perTurno(agente, testo) {
    const l = mem.lista(agente), f = l.filter(x => x.fissa).slice(0, 20), a = affini(l.filter(x => !x.fissa), testo); for (const x of a) p('UPDATE memorie SET volte=COALESCE(volte,0)+1, usata=? WHERE id=?').run(Date.now(), x.id);
    return [...f, ...a];
  },
};
/** Che cosa ha fatto ogni parte del cervello per una risposta: serve a riaprirla e a rifarne una sola. */
export const piani = {
  /** Con un agente, solo i suoi. */
  recenti: (n, agente) => (agente ? p("SELECT dati FROM piani WHERE json_extract(dati,'$.agente')=? ORDER BY msg DESC LIMIT ?").all(agente, n) : p('SELECT dati FROM piani ORDER BY msg DESC LIMIT ?').all(n)).map(r => JSON.parse(r.dati)),
  salva: (msg, d) => p('INSERT INTO piani(msg,dati) VALUES(?,?) ON CONFLICT(msg) DO UPDATE SET dati=excluded.dati').run(msg, JSON.stringify(d)),
  leggi: msg => { const r = p('SELECT dati FROM piani WHERE msg=?').get(msg); return r && JSON.parse(r.dati); },
};
/** Ciò che è andato storto e come si è risolto: da qui il cervello impara, ogni agente dai suoi errori. */
export const lezioni = {
  aggiungi: (regione, { compito, problema, prima = '', dopo = '' }) => p('INSERT INTO lezioni(agente,regione,compito,problema,prima,dopo,quando) VALUES(?,?,?,?,?,?,?)').run(chi(), regione, compito.slice(0, 6000), problema.slice(0, 600), prima.slice(0, 2500), dopo.slice(0, 2500), Date.now()),
  nuove: regione => p('SELECT * FROM lezioni WHERE agente=? AND regione=? AND usata=0 ORDER BY id DESC LIMIT 12').all(chi(), regione), conta: () => Object.fromEntries(p('SELECT regione, COUNT(*) n FROM lezioni WHERE agente=? AND usata=0 GROUP BY regione').all(chi()).map(r => [r.regione, r.n])),
  usa: ids => { for (const i of ids) p('UPDATE lezioni SET usata=1 WHERE id=?').run(i); }, sfoltisci: () => p('DELETE FROM lezioni WHERE quando<?').run(Date.now() - 90 * 864e5),
};
export const migliorie = {
  aggiungi: ({ regione, testo = '', prima = '', perche = '', prove = [], esito }) => p('INSERT INTO migliorie(agente,regione,testo,prima,perche,prove,esito,quando) VALUES(?,?,?,?,?,?,?,?)').run(chi(), regione, testo, prima, perche, JSON.stringify(prove), esito, Date.now()),
  ultime: n => p('SELECT * FROM migliorie WHERE agente=? ORDER BY id DESC LIMIT ?').all(chi(), n).map(r => ({ ...r, prove: JSON.parse(r.prove) })), ultima: r => p('SELECT * FROM migliorie WHERE agente=? AND regione=? ORDER BY id DESC LIMIT 1').get(chi(), r),
  adottata: (r, testo) => p("SELECT * FROM migliorie WHERE agente=? AND regione=? AND testo=? AND esito='adottata' ORDER BY id DESC LIMIT 1").get(chi(), r, testo), segna: (id, esito) => p('UPDATE migliorie SET esito=? WHERE id=?').run(esito, id),
};
export const lavori = {
  aggiungi: (agente, c, richiesta, passi, skill) => p('INSERT INTO lavori(agente,conv,richiesta,passi,quando,skill) VALUES(?,?,?,?,?,?)').run(agente, c, richiesta.slice(0, 2000), JSON.stringify(passi), Date.now(), skill || null),
  /** Quante volte è servita ogni skill. */
  usoSkill: (agente, da = 0) => { const r = {}; for (const x of agente ? p('SELECT skill FROM lavori WHERE skill IS NOT NULL AND agente=? AND quando>=?').all(agente, da) : p('SELECT skill FROM lavori WHERE skill IS NOT NULL').all()) for (const i of x.skill.split(',')) r[i] = (r[i] || 0) + 1; return r; },
  recenti: (agente, n = 120) => p('SELECT * FROM lavori WHERE agente=? ORDER BY id DESC LIMIT ?').all(agente, n).map(r => ({ ...r, passi: JSON.parse(r.passi) })), sfoltisci: () => p('DELETE FROM lavori WHERE quando<?').run(Date.now() - 180 * 864e5),
};
export const copie = {
  aggiungi: (percorso, copia, conv) => p('INSERT INTO copie(percorso,copia,quando,conv) VALUES(?,?,?,?)').run(percorso, copia, Date.now(), conv || null).lastInsertRowid,
  lista: (n = 60) => p('SELECT * FROM copie ORDER BY id DESC LIMIT ?').all(n), leggi: id => p('SELECT * FROM copie WHERE id=?').get(id), ultima: () => p('SELECT * FROM copie WHERE annullata=0 ORDER BY id DESC LIMIT 1').get(), segna: id => p('UPDATE copie SET annullata=1 WHERE id=?').run(id), elimina: id => p('DELETE FROM copie WHERE id=?').run(id),
};
export const chiudi = () => db.close();
