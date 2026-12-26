// Fino alla 3.22 l'agente e il programma avevano il nome scritto con la y. Qui i dati salvati allora, anche dentro una vecchia copia di sicurezza, prendono il nome giusto. Rifarlo non cambia più nulla.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { CASA, PRIMA } from './casa.js';
const V = 'fryday', N = 'friday', testo = s => s.replaceAll('Fryday', 'Friday'), H = os.homedir(), LAVORO = [path.join(H, 'Fryday'), path.join(H, 'Friday')], c = fs.existsSync;
/** Le cartelle che hanno cambiato posto: quella dei dati e quella di lavoro proposta dal programma. */
const spostate = () => [...(PRIMA && !c(PRIMA) ? [[PRIMA, CASA]] : []), ...(c(LAVORO[1]) && !c(LAVORO[0]) ? [LAVORO] : [])];
const percorso = s => { for (const [a, b] of spostate()) if (s === a || s.startsWith(a + path.sep)) return b + s.slice(a.length); return s; };
/** Un tuo agente poteva già chiamarsi Friday: cambia solo la sua sigla interna. */
const sigla = s => s === N ? N + '-2' : s === V ? N : s === 'agente-' + V ? 'agente-' + N : s === 'agente-' + N ? `agente-${N}-2` : s;
const gira = (x, f) => Array.isArray(x) ? x.map(v => gira(v, f)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [f(k), gira(v, f)])) : typeof x === 'string' ? f(x) : x;
const vecchio = c => c?.agente === V || Array.isArray(c?.agenti) && c.agenti.some(a => a?.id === V);

export function impostazioni(l) {
  if (!vecchio(l)) return l;
  if (l.cartella === LAVORO[0]) { try { if (c(LAVORO[0]) && !c(LAVORO[1])) fs.renameSync(...LAVORO); } catch {} if (!c(LAVORO[0])) l.cartella = LAVORO[1]; }
  const r = gira(l, s => percorso(sigla(s))), scritti = (o, ...k) => { for (const x of k) if (typeof o?.[x] === 'string') o[x] = testo(o[x]); };
  for (const a of Array.isArray(r.agenti) ? r.agenti : []) scritti(a, 'nome', 'carattere', 'tono', 'chiama'); for (const x of r.ascolto?.comandi || []) scritti(x, 'nome', 'parole', 'testo'); for (const x of Array.isArray(r.frasi) ? r.frasi : []) scritti(x, 'nome', 'testo'); return r;
}

/** L'archivio si apre con il nome nuovo. Prima i file di appoggio e poi quello principale: se si ferma a metà, alla prossima partenza riprende. */
export function archivio(dove) { const f = path.join(dove, 'fryday.db'), n = path.join(dove, 'friday.db'); if (c(f) && !c(n)) for (const x of ['-wal', '-shm', '']) if (c(f + x)) fs.renameSync(f + x, n + x); }

const SIGLE = ['agente', 'id', 'conv'], STRUTTURE = ['azione', 'evento', 'passi', 'args', 'extra', 'dati', 'regola', 'stato', 'annulla'], PERCORSI = ['percorso', 'copia', 'cartella', 'file', 'annulla'], SCRITTI = { memorie: ['testo'], indole: ['testo'], protocolli: ['nome', 'alias', 'passi'], automazioni: ['nome'], obiettivi: ['titolo', 'testo', 'criterio'] };
/** Le conversazioni restano come sono state scritte; cambiano le sigle, i percorsi e ciò che gli agenti rileggono. */
export function dati(db) {
  if (db.prepare('PRAGMA user_version').get().user_version >= 1) return;
  const tavole = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND sql NOT LIKE 'CREATE VIRTUAL%' AND name NOT GLOB '*_f_*' AND name NOT GLOB '*_p_*' AND name NOT LIKE 'sqlite%'").all().map(r => r.name), json = s => JSON.stringify(s).slice(1, -1);
  db.exec('BEGIN; PRAGMA defer_foreign_keys=ON'); try {
    for (const t of tavole) for (const { name: k, type } of db.prepare(`PRAGMA table_info("${t}")`).all()) {
      if (!/TEXT|^$/i.test(type)) continue; const q = (s, ...a) => db.prepare(`UPDATE "${t}" SET "${k}"=${s}`).run(...a);
      for (const [a, b] of [[N, N + '-2'], [V, N]]) {
        if (SIGLE.includes(k)) { q(`? WHERE "${k}"=?`, b, a); q(`substr("${k}",1,length("${k}")-?)||? WHERE "${k}" LIKE ?`, a.length, b, '%:' + a); }
        if (STRUTTURE.includes(k)) q(`replace("${k}",?,?) WHERE instr("${k}",?)`, `"${a}"`, `"${b}"`, `"${a}"`);
      }
      if (PERCORSI.includes(k)) for (const [a, b] of spostate()) for (const f of new Set([String, json])) q(`replace("${k}",?,?) WHERE instr("${k}",?)`, f(a + path.sep), f(b + path.sep), f(a + path.sep));
      if (SCRITTI[t]?.includes(k)) q(`replace("${k}",'Fryday','Friday') WHERE instr("${k}",'Fryday')`);
    }
    db.exec('PRAGMA user_version=1; COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
