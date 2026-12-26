// Tutto ciò che Fryday ha fatto davvero, con il modo per tornare indietro quando esiste.
import { Tr } from './lingua.js';
import fs from 'node:fs/promises'; import path from 'node:path';
import { db } from './db.js'; import { bus, emetti } from './bus.js'; import { pulisci } from './config.js';
db.exec('CREATE TABLE IF NOT EXISTS azioni(id INTEGER PRIMARY KEY, quando INTEGER NOT NULL, conv TEXT, agente TEXT, nome TEXT NOT NULL, args TEXT, esito TEXT, ok INTEGER, annulla TEXT, annullata INTEGER DEFAULT 0); CREATE INDEX IF NOT EXISTS az_q ON azioni(quando)');
export function registra({ conv = null, agente = null, nome, args = '', esito = '', ok = true, annulla = null }) {
  const id = Number(db.prepare('INSERT INTO azioni(quando,conv,agente,nome,args,esito,ok,annulla) VALUES(?,?,?,?,?,?,?,?)').run(Date.now(), conv, agente, nome, pulisci(args).slice(0, 600), pulisci(esito).slice(0, 600), ok ? 1 : 0, annulla ? JSON.stringify(annulla) : null).lastInsertRowid);
  if (id % 200 === 0) db.prepare('DELETE FROM azioni WHERE quando<?').run(Date.now() - 90 * 864e5); emetti('azione.fatta', { id, ore: perOra() }); return id;
}
const NASCOSTI = new Set(['digita']); // ciò che scrive sulla tastiera può essere privato: si registra che è successo, non il testo
bus.on('evento', e => { if (e.tipo === 'strumento.fine' && e.classe && e.classe !== 'lettura') try { registra({ ...e, args: NASCOSTI.has(e.nome) ? '' : e.args, annulla: e.annulla }); } catch (x) { console.error('cronologia:', x.message); } });
export const lista = ({ prima = Number.MAX_SAFE_INTEGER, cerca = '' } = {}) => db.prepare("SELECT * FROM azioni WHERE id<? AND (?='' OR nome||' '||coalesce(args,'')||' '||coalesce(esito,'') LIKE ? ESCAPE '\\') ORDER BY id DESC LIMIT 80").all(prima, cerca, `%${cerca.replace(/[\\%_]/g, '\\$&')}%`).map(a => ({ ...a, ok: !!a.ok, annulla: !!a.annulla && !a.annullata && !!a.ok }));
/** Quante azioni in ognuna delle 24 ore di oggi: è la corona di barre sul ponte. */
export function perOra(g = new Date()) { const a = new Date(g).setHours(0, 0, 0, 0), r = Array(24).fill(0); for (const x of db.prepare('SELECT quando FROM azioni WHERE quando>=? AND quando<?').all(a, a + 25 * 36e5)) { const d = new Date(x.quando); if (d.getDate() === new Date(a).getDate()) r[d.getHours()]++; } return r; }
export async function annulla(id) {
  const a = db.prepare('SELECT * FROM azioni WHERE id=?').get(id); if (!a?.annulla) throw new Error(Tr('Questa azione non si può annullare')); if (a.annullata) throw new Error(Tr('Già annullata')); const k = JSON.parse(a.annulla); let r;
  if (k.tipo === 'copia') r = await (await import('./strumenti/file.js')).annulla(k.id);
  else if (k.tipo === 'cestino') r = await dalCestino(k.percorso);
  else if (k.tipo === 'sposta') { if (await fs.stat(k.da).catch(() => null)) throw new Error(Tr`In ${path.dirname(k.da)} c'è già un file con questo nome`); await sposta(k.a, k.da); r = Tr('Riportato in ') + k.da; }
  else if (k.tipo === 'finestre') r = await (await import('./schermi.js')).rimetti(k.prima);
  else throw new Error(Tr('Non so come annullarla'));
  db.prepare('UPDATE azioni SET annullata=1 WHERE id=?').run(id); emetti('azione.fatta', { id, ore: perOra() }); return r;
}
export async function sposta(da, a) { try { await fs.rename(da, a); } catch (e) { if (e.code !== 'EXDEV') throw e; await fs.copyFile(da, a, fs.constants.COPYFILE_EXCL); await fs.unlink(da); } }
async function dalCestino(percorso) {
  const { corri } = await import('./strumenti/file.js'); const l = (await corri('gio', ['trash', '--list'])).out.split('\n').map(r => r.split('\t')).filter(r => r[1] === percorso); if (!l.length) throw new Error(Tr('Non è più nel cestino')); if (await fs.stat(percorso).catch(() => null)) throw new Error(Tr('Nella posizione originale c\'è già un file con questo nome'));
  const r = await corri('gio', ['trash', '--restore', l.at(-1)[0]]); if (!r.ok) throw new Error(r.err); return Tr('Recuperato dal cestino: ') + percorso;
}
