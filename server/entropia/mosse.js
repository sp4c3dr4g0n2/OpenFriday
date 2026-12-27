// Ciò che una prova può fare al cervello, detto in un elenco chiuso di mosse. Ognuna lascia traccia nella storia della mappa e si disfa al contrario.
import { Tr } from '../lingua.js';
import * as rete from '../rete.js'; import { cfg } from '../config.js'; import { piatto } from '../util.js'; import { chi as mio } from '../turno.js';
const S = d => ({ type: 'string', description: d });
/** I pezzi da mostrare a un modello: chi lavora e, fra gli strumenti, quelli che c'entrano di più. */
export function pezzi(testo, n = 14) { const l = rete.tutti(), vicini = new Set(testo ? rete.suggerisci(testo, n).map(x => x.id) : []); return l.filter(x => ['centro', 'parte', 'modulo'].includes(x.tipo) || vicini.has(x.id)); }
export const riga = x => { const m = x.tipo === 'modulo' && rete.modulo(x.id); return `- ${x.id} — ${x.nome}${m ? `: ${m.compito.slice(0, 160)}` : ''}`; };
/** I modelli scrivono i nomi più spesso dei codici. */
export function trova(nome) { const l = rete.tutti(), n = piatto(String(nome || '')).trim(); return (l.find(x => x.id === nome || x.id === 'strumento:' + nome || x.id === 'modulo:' + nome) || l.find(x => piatto(x.nome) === n))?.id || null; }
export const MOSSE = () => ({ type: 'array', items: { type: 'object', properties: { fa: { type: 'string', enum: ['collega', 'scollega', 'crea_modulo', 'istruzioni', 'proponi_codice'] }, a: S(Tr('Per collega e scollega: il primo pezzo. Per istruzioni: il modulo')), b: S(Tr('Per collega e scollega: il secondo pezzo')), nome: S(Tr('Per crea_modulo: una parola')), testo: S(Tr('Per crea_modulo: il compito, completo. Per istruzioni: le indicazioni da aggiungere. Per proponi_codice: che cosa fa adesso il programma, che cosa dovrebbe fare, un esempio')), con: { type: 'array', items: { type: 'string' }, description: Tr('Per crea_modulo: i pezzi a cui collegarlo') } }, required: ['fa'] } });
const ultima = () => rete.cambiamenti(1)[0]?.id || 0;
/** Fa le mosse una per una. Una sbagliata si salta: non rovina le altre. */
export async function esegui(l, io, perche) {
  const fatte = [], storia = [], toccati = new Set(), saltate = [], segna = (t, ...x) => { fatte.push(t); storia.push(ultima()); for (const y of x) if (y) toccati.add(y); io.passo(t, x.filter(Boolean)); };
  for (const m of (Array.isArray(l) ? l : []).slice(0, 6)) try {
    io.segnale.throwIfAborted(); const n = rete.nomeDi;
    if (m.fa === 'collega') { const a = trova(m.a), b = trova(m.b); if (!a || !b) throw new Error(Tr('non so quali pezzi')); const r = rete.collega(a, b, 'entropia', perche); if (!r.gia) segna(Tr`Collegati ${n(a)} e ${n(b)}`, a, b); }
    else if (m.fa === 'scollega') { const a = trova(m.a), b = trova(m.b); if (!a || !b) throw new Error(Tr('non so quali pezzi')); if (rete.scollega(a, b, 'entropia', perche)) segna(Tr`Staccati ${n(a)} e ${n(b)}`, a, b); }
    else if (m.fa === 'crea_modulo') { const con = [...new Set([rete.CENTRO, ...(m.con || []).map(trova).filter(Boolean)])], tutti = con.length > 1 ? con : rete.suggerisci(m.testo).map(x => x.id), x = rete.crea({ nome: m.nome, compito: m.testo, con: tutti }, 'entropia', perche); segna(Tr`Nato il modulo ${x.nome}`, x.id, ...tutti); }
    else if (m.fa === 'istruzioni') { const a = trova(m.a), { valida } = await import('../migliora.js'), v = valida({ istruzioni: m.testo }, rete.modulo(a)?.istruzioni || ''); if (!rete.modulo(a) || !v) throw new Error(Tr('indicazioni non valide')); rete.ritocca(a, { istruzioni: v.testo }, 'entropia', perche); segna(Tr`Nuove indicazioni per ${n(a)}`, a); }
    else if (m.fa === 'proponi_codice') { if (cfg.battito.evolvi === 'mai') throw new Error(Tr('le modifiche al codice sono spente')); if (String(m.testo || '').length < 40) throw new Error(Tr('proposta troppo corta')); const c = await import('../rinnovo/cantiere.js'); c.chiedi({ richiesta: m.testo, da: 'entropia', agente: mio() }); const t = Tr('Chiesta una modifica al proprio codice: la scrive e la prova il cantiere'); fatte.push(t); io.passo(t, []); }
  } catch (e) { if (io.segnale.aborted) { disfa({ storia }); throw e; } saltate.push(e.message); }
  return { fatte, saltate, pezzi: [...toccati], dato: storia.length ? { storia } : null };
}
/** Dall'ultima alla prima. Ciò che nel frattempo hai già annullato tu si salta. */
export function disfa(d) { for (const id of [...d?.storia || []].reverse()) try { rete.annulla(id); } catch {} }
export const daQui = async f => { const prima = ultima(), r = await f(); return { r, storia: rete.cambiamenti(20).filter(x => x.id > prima && x.chi === 'entropia').map(x => x.id).reverse() }; };
