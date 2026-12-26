// Le liste: spesa, valigia, regali. Restano finché servono, e si toccano da PC, telefono, voce e Telegram.
import { Tr, IT } from './lingua.js';
import { db } from './db.js'; import { emetti } from './bus.js'; import { piatto } from './util.js';
db.exec(`CREATE TABLE IF NOT EXISTS liste(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, toccata INTEGER);
CREATE TABLE IF NOT EXISTS liste_voci(id INTEGER PRIMARY KEY, lista INTEGER NOT NULL REFERENCES liste(id) ON DELETE CASCADE, testo TEXT NOT NULL, fatta INTEGER DEFAULT 0, quando INTEGER)`);
const p = s => db.prepare(s), ARTICOLI = /^(?:(?:anche|pure|poi|e)\s+|(?:the|some|il|lo|la|i|gli|le|un|uno|una|del|dello|della|dei|degli|delle)\s+|(?:l|un|dell)['’]\s*)+/iu;
export const pulisciNome = n => String(n || '').normalize('NFC').toLowerCase().replace(/^\s*(?:la |una |mia )*lista\s*/, '').replace(/^(?:della|dello|dell'|del|dei|degli|delle|di|per|la|il|i|le)(?:\s+|(?<='))/g, '').replace(/^(?:la|il|i|le)\s+/, '').replace(/["“”«».?!]/g, '').trim().slice(0, 40).replace(/^(?:shopping|groceries|grocery|)$/, IT ? 'spesa' : 'shopping').replace(/^spesa$/, IT ? 'spesa' : 'shopping');
export const separa = t => [...new Set((Array.isArray(t) ? t : String(t || '').split(/\s*[,;\n]\s*|\s+(?:e|and)\s+(?!mezz)/iu)).map(x => String(x).trim().replace(ARTICOLI, '').replace(/[.!]+$/, '').trim().slice(0, 120)).filter(Boolean))].slice(0, 60);
export const lista = () => { const v = p('SELECT id, lista, testo, fatta FROM liste_voci ORDER BY fatta, id').all(); return p('SELECT id, nome FROM liste ORDER BY toccata DESC').all().map(l => ({ ...l, voci: v.filter(x => x.lista === l.id).map(({ id, testo, fatta }) => ({ id, testo, fatta: !!fatta })) })); };
export const trova = nome => { const n = pulisciNome(nome); const m = piatto(n), l = lista(); return l.find(l => piatto(l.nome) === m) || ['spesa', 'shopping'].includes(m) && l.find(l => ['spesa', 'shopping'].includes(l.nome)) || l.find(l => piatto(l.nome).startsWith(m + ' ') || m.startsWith(piatto(l.nome) + ' ')); };
const tocca = id => { p('UPDATE liste SET toccata=? WHERE id=?').run(Date.now(), id); emetti('liste', { liste: lista() }); return lista().find(l => l.id === id); };
export function crea(nome) { const n = pulisciNome(nome), c = lista().find(l => uguale(l.nome, n)); if (c) return c; if (lista().length >= 40) throw new Error(Tr('Troppe liste: togline qualcuna')); return tocca(Number(p('INSERT INTO liste(nome,toccata) VALUES(?,?)').run(n, Date.now()).lastInsertRowid)); }
const uguale = (a, b) => piatto(a) === piatto(b);
export function aggiungi(nome, voci) {
  const l = trova(nome) || crea(nome), nuove = [], gia = []; if (l.voci.length > 300) throw new Error(Tr('Questa lista è già lunghissima')); for (const t of separa(voci)) { const c = l.voci.find(v => uguale(v.testo, t)); if (c && !c.fatta) gia.push(t); else { if (c) p('UPDATE liste_voci SET fatta=0 WHERE id=?').run(c.id); else p('INSERT INTO liste_voci(lista,testo,quando) VALUES(?,?,?)').run(l.id, t, Date.now()); nuove.push(t); } }
  return { lista: tocca(l.id), nuove, gia };
}
/** Le voci che corrispondono a ciò che l'utente ha detto: "latte" trova anche "latte intero". */
export const cerca = (l, cose) => separa(cose).map(c => ({ c, v: l.voci.find(v => uguale(v.testo, c)) || l.voci.find(v => piatto(v.testo).split(/\s+/).includes(piatto(c)) || piatto(v.testo).startsWith(piatto(c))) }));
export function spunta(id, si = true) { const v = p('SELECT lista FROM liste_voci WHERE id=?').get(id); if (!v) throw new Error(Tr('Questa voce non c\'è più')); p('UPDATE liste_voci SET fatta=? WHERE id=?').run(si ? 1 : 0, id); return tocca(v.lista); }
export function via(id) { const v = p('SELECT lista FROM liste_voci WHERE id=?').get(id); if (!v) return true; p('DELETE FROM liste_voci WHERE id=?').run(id); return tocca(v.lista); }
export function svuota(id, soloFatte) { p(`DELETE FROM liste_voci WHERE lista=?${soloFatte ? ' AND fatta=1' : ''}`).run(id); return tocca(id); }
export function elimina(id) { p('DELETE FROM liste_voci WHERE lista=?').run(id); p('DELETE FROM liste WHERE id=?').run(id); emetti('liste', { liste: lista() }); return true; }
const chiama = l => ['spesa', 'shopping'].includes(l.nome) ? Tr('lista della spesa') : Tr`lista "${l.nome}"`, cose = n => n === 1 ? Tr('una cosa') : Tr`${n} cose`;
/** Lo stesso gesto da un ordine diretto e da uno strumento: la frase che torna dice solo ciò che è successo. */
export function fai(che, nome, voci) {
  if (che === 'aggiungi') { const r = aggiungi(nome, voci), n = r.lista.voci.filter(v => !v.fatta).length; if (!r.nuove.length && !r.gia.length) throw new Error(Tr('Che cosa aggiungo?')); return r.nuove.length ? Tr`Nella ${chiama(r.lista)}: ${r.nuove.join(', ')}.${r.gia.length ? Tr` C'era già: ${r.gia.join(', ')}.` : ''}${n > r.nuove.length ? Tr` Adesso sono ${cose(n)}.` : ''}` : Tr`C'era già: ${r.gia.join(', ')}.`; }
  const l = trova(nome); if (!l) return lista().length ? Tr`Non c'è una lista "${pulisciNome(nome)}". Ci sono: ${lista().map(x => x.nome).join(', ')}.` : Tr('Non c\'è ancora nessuna lista.');
  if (che === 'leggi') { const d = l.voci.filter(v => !v.fatta), f = l.voci.filter(v => v.fatta); return d.length ? `${chiama(l)[0].toUpperCase() + chiama(l).slice(1)}, ${cose(d.length)}:\n${d.map(v => `- ${v.testo}`).join('\n')}${f.length ? Tr`\n\nGià fatto: ${f.map(v => v.testo).join(', ')}.` : ''}` : Tr`La ${chiama(l)} è vuota${f.length ? Tr`: hai già spuntato tutto (${f.map(v => v.testo).join(', ')})` : ''}.`; }
  if (che === 'svuota') { const c = l.voci.map(v => v.testo); svuota(l.id); return c.length ? Tr`Svuotata la ${chiama(l)}. C'erano: ${c.join(', ')}.` : Tr`La ${chiama(l)} era già vuota.`; }
  const r = cerca(l, voci), si = r.filter(x => x.v), no = r.filter(x => !x.v); for (const x of si) che === 'togli' ? via(x.v.id) : spunta(x.v.id); const n = lista().find(x => x.id === l.id).voci.filter(v => !v.fatta).length; if (!si.length) return Tr`Nella ${chiama(l)} non c'è: ${no.map(x => x.c).join(', ')}.`;
  return `${che === 'togli' ? Tr('Tolto') : Tr('Spuntato')}: ${si.map(x => x.v.testo).join(', ')}.${no.length ? Tr` Non c'era: ${no.map(x => x.c).join(', ')}.` : ''} ${n ? Tr`Restano ${cose(n).replace(Tr('una cosa'), Tr('una cosa sola'))}.` : Tr('Non manca più niente.')}`.replace(Tr('Restano una'), Tr('Resta una'));
}
export const aperte = () => lista().map(l => ({ ...l, voci: l.voci.filter(v => !v.fatta) })).filter(l => l.voci.length);
/** "Aggiungi latte e uova alla lista della spesa", "ho preso il latte", "cosa c'è nella lista della spesa?". */
export function capisci(t, prima) {
  const QUALE = "(?: (?:della|dello|dell'|del|dei|degli|delle|di|per la|per il|per i|per le|per) ?([\\p{L}\\d' ]{2,30}?))?", ultima = prima?.extra?.lista, dove = n => n || ultima || (/(?<!\p{L})lista(?!\p{L})/iu.test(t) && !prima && lista().length === 1 ? lista()[0].nome : ''); let m;
  if ((m = t.match(new RegExp(`^(?:cosa|che cosa|che|quanto|quante cose) (?:c'è|ce|ci sono|ho|abbiamo|manca|resta) (?:scritto |segnato |ancora )?(?:nella|sulla|in|della) (?:mia )?lista${QUALE}$`, 'iu')) || t.match(new RegExp(`^(?:leggi|leggimi|mostra|mostrami|dimmi|fammi vedere|dammi|apri) la (?:mia )?lista${QUALE}$`, 'iu'))) && dove(m[1])) return { fa: 'lista', che: 'leggi', nome: dove(m[1]) };
  if (/^(?:che |che cosa |cosa )(?:devo|dobbiamo|c'è da) (?:comprare|prendere)(?: al supermercato| di spesa| oggi)?$/iu.test(t) && trova('spesa')?.voci.some(v => !v.fatta)) return { fa: 'lista', che: 'leggi', nome: 'spesa' };
  if ((m = t.match(new RegExp(`^(?:svuota|azzera|pulisci|cancella|elimina) (?:tutta )?la (?:mia )?lista${QUALE}$`, 'iu'))) && dove(m[1]) && trova(dove(m[1]))) return { fa: 'lista', che: 'svuota', nome: dove(m[1]) };
  if ((m = t.match(new RegExp(`^(?:aggiungi|aggiungici|metti|mettici|segna|segnati|scrivi|inserisci) (.{2,160}?) (?:alla|nella|sulla|in) (?:mia )?lista${QUALE}$`, 'iu')) || t.match(/^(?:aggiungi|metti|segna) (.{2,160}?) (?:alla|nella) (spesa)$/iu)) && dove(m[2]) && !/(?<!\p{L})(?:colonna|riga|tabella|file|documento)(?!\p{L})/iu.test(m[1])) return { fa: 'lista', che: 'aggiungi', nome: dove(m[2]), voci: m[1] };
  if ((m = t.match(/^(?:aggiungi|metti|segna|scrivi) (?:alla|nella|sulla) (?:mia )?lista (?:della|dei|delle|del|per la|per il) (\p{L}+)[:,]? (.{2,160})$/iu))) return { fa: 'lista', che: 'aggiungi', nome: m[1], voci: m[2] };
  if ((m = t.match(new RegExp(`^(togli|leva|rimuovi|cancella|elimina|spunta|depenna) (.{2,160}?) dalla (?:mia )?lista${QUALE}$`, 'iu'))) && dove(m[3])) return { fa: 'lista', che: /spunta|depenna/i.test(m[1]) ? 'spunta' : 'togli', nome: dove(m[3]), voci: m[2] };
  if ((m = t.match(/^(?:ho|abbiamo) (?:già )?(?:preso|comprato) (.{2,120})$/iu))) { const l = trova('spesa'); if (l && cerca(l, m[1]).every(x => x.v && !x.v.fatta)) return { fa: 'lista', che: 'spunta', nome: 'spesa', voci: m[1] }; }
  if (ultima && (m = t.match(/^(?:aggiungi|aggiungici|mettici|anche) (?:anche |pure )?([\p{L}\d' ,]{2,80})$/iu)) && !/minut|promemoria|impegn|agenda|appuntament|file|riga|colonna/i.test(m[1]) && separa(m[1]).every(x => x.split(' ').length <= 4)) return { fa: 'lista', che: 'aggiungi', nome: ultima, voci: m[1] };
  return null;
}
