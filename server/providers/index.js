import { Tr } from '../lingua.js';
import { cfg, pulisci, salva } from '../config.js'; import { chi as chiLavora } from '../turno.js';
import { emetti } from '../bus.js';
import { execFile } from 'node:child_process';
import * as ollama from './ollama.js';
import * as openai from './openai.js';
import * as gemini from './gemini-live.js';

const TIPI = { ollama, openai, 'gemini-live': gemini };
export const divide = r => { const i = r.indexOf(':'); return [r.slice(0, i), r.slice(i + 1)]; };
export const lascia = gemini.lascia;
export const elenco = id => { const p = cfg.provider[id]; if (!p) throw new Error(Tr('Provider sconosciuto')); return TIPI[p.tipo].elenco(p); };

/** Una domanda a un modello preciso, senza riserve: se non risponde lui, è un errore. */
export const diretto = (id, modello, o) => TIPI[cfg.provider[id].tipo].chat(cfg.provider[id], modello, o);
let vram; const memoriaVideo = () => vram !== undefined ? vram : new Promise(r => execFile('nvidia-smi', ['--query-gpu=memory.total', '--format=csv,noheader,nounits'], { timeout: 3000 }, (e, o) => r(vram = e ? 0 : parseInt(o) * 1048576)));

let cache = { t: 0 };
export async function locali() {
  if (Date.now() - cache.t < 30_000) return cache.l;
  let l = []; try { l = (await ollama.elenco(cfg.provider.ollama)).filter(m => !m.solo); } catch {}
  cache = { t: Date.now(), l }; return l;
}
export const dimenticaModelli = () => cache.t = 0;

// Misurati il 25/12/2026: rispondono in circa mezzo secondo e chiamano bene gli strumenti. Quello grande vede anche le immagini.
export const NVIDIA = { grande: 'nvidia/nemotron-3.5-super-vl-120b-a12b', veloce: 'nvidia/nemotron-3.5-lightning-30b-a3b' };
export const nomeModello = m => String(m).split('/').at(-1).replace(/^gemini-([\d.]+)-live.*/, 'Gemini $1 Live');
/** Il nome con cui una persona riconosce chi ha risposto. */
export const chi = id => id === 'ollama' ? Tr('il PC') : id === 'gemini' ? 'Gemini' : id === 'nvidia' ? 'NVIDIA' : cfg.provider[id]?.nome || id;

// Per ogni tipo di lavoro, in che ordine provare. Le immagini partono dal PC; i lavori impegnativi dai servizi online, più capaci.
// Nelle ricerche Gemini è circa sei volte più rapido di NVIDIA ma sbaglia un po' di più (cinque prove, 25/12/2026): cerca lui, e un altro modello ricontrolla dopo la risposta.
const ORDINI = {
  coordina: ['gemini', 'nvidia/grande', 'gemini/altro', 'ollama'], grande: ['nvidia/grande', 'gemini', 'gemini/altro', 'ollama'], cerca: ['gemini', 'nvidia/veloce', 'nvidia/grande', 'gemini/altro', 'ollama'],
  veloce: ['ollama', 'nvidia/veloce', 'gemini'], visione: ['ollama', 'gemini', 'nvidia/grande'],
};
// Un servizio che non risponde si lascia in pace per un minuto, se c'è qualcun altro che può parlare al posto suo.
const pausa = new Map(), ferma = id => pausa.get(id) > Date.now(); export const riprovaServizi = () => pausa.clear();

// Delle sessioni che Google concede insieme le parti del cervello ne usano 4: restano libere la chat e la voce. Il posto dura quanto la sessione della parte.
const POSTI = 4; let occupati = 0; const attesaPosto = [];
const prendiPosto = (segnale, massimo) => new Promise((ok, no) => {
  const orologio = massimo && setTimeout(() => { const i = attesaPosto.indexOf(entra); if (i >= 0) { attesaPosto.splice(i, 1); entra(); } }, massimo);
  const entra = () => { clearTimeout(orologio); segnale?.removeEventListener('abort', via); occupati++; let reso = false; ok(() => { if (reso) return; reso = true; occupati--; if (occupati < POSTI) attesaPosto.shift()?.(); }); }, via = () => { clearTimeout(orologio); const i = attesaPosto.indexOf(entra); if (i >= 0) attesaPosto.splice(i, 1); no(segnale.reason); };
  if (segnale?.aborted) return no(segnale.reason); if (occupati < POSTI) return entra(); segnale?.addEventListener('abort', via, { once: true }); attesaPosto.push(entra);
});

/** L'altro modello di Gemini, se il suo minuto è libero: Google li conta separati. */
const gemello = m => { const g = cfg.provider.gemini; return [g?.scritto, g?.modello].find(x => x && x !== m && !gemini.affollato(x)); };

async function sulPC(stile, serve) {
  const v = await memoriaVideo(), tutti = await locali(); let l = tutti.filter(m => m.strumenti && (!serve.visione || m.visione)); if (!l.length && !serve.visione) l = tutti; if (!l.length) return null;
  l = [...l].sort((a, b) => b.byte - a.byte);
  // Se un modello adatto è già in memoria lo riusiamo: ricaricarne uno costa decine di secondi.
  const pronti = new Set((await ollama.caricati(cfg.provider.ollama)).map(m => m.name)), caldo = l.find(m => pronti.has(m.nome));
  return (caldo || (stile === 'grande' ? l[0] : l.find(m => m.byte < (v || 8e9) * 0.75) || l.at(-1))).nome;
}
async function candidato(voce, stile, serve) {
  const [id, q] = voce.split('/'), p = cfg.provider[id]; if (!p) return null;
  if (id === 'ollama') { const m = await sulPC(stile, serve); return m && { id, modello: m }; }
  if (!p.chiave || id === 'nvidia' && p.auto === false || id === 'gemini' && serve.formato) return null;
  if (id === 'gemini' && q) return p.scritto && p.modello && p.modello !== p.scritto ? { id, modello: p.modello } : null;
  return { id, modello: id === 'gemini' ? p.scritto || p.modello : NVIDIA[q] };
}
/** Il modello che nelle prove ha fatto meglio un certo lavoro. Se non c'è più, la preferenza si toglie da sola; se Ollama è solo spento, aspetta. */
export async function preferito(per, serve = {}) {
  const suoi = cfg.cervello.preferiti?.[chiLavora()], x = suoi?.[per]; if (!x?.rif) return null; const [id, modello] = divide(x.rif), p = cfg.provider[id]; let c = !!p;
  if (c && id === 'ollama') { const l = await locali(); if (!l.length) return null; c = l.some(m => m.nome === modello); } else if (c) c = id === 'gemini' ? [p.scritto, p.modello].includes(modello) : id === 'nvidia' ? Object.values(NVIDIA).includes(modello) : p.modello === modello;
  if (!c) { delete suoi[per]; salva(); return null; }
  return id !== 'ollama' && (serve.soloPC || p.tipo !== 'openai' && !p.chiave || id === 'nvidia' && (!p.chiave || p.auto === false)) ? null : { id, modello };
}
/**
 * Sceglie un modello tra quelli presenti. "grande" pensa meglio, "cerca" è svelto con gli strumenti, "veloce" resta sul PC.
 * `serve`: visione, formato (risposta in JSON), soloPC (il testo non deve uscire), parte (lavoro del cervello, uno tra tanti insieme).
 * `per`: la parte o il modulo che lavora; se dalle prove risulta che un modello fa meglio proprio quel lavoro, passa davanti agli altri. Un modello scelto da te non arriva fin qui.
 * `provati`: servizi e modelli da saltare perché hanno già fallito questo stesso lavoro.
 */
export async function scegli(rif, stile = 'veloce', serve = {}, provati = new Set()) {
  const con = (s, altro) => ({ ...s, rif: `${s.id}:${s.modello}`, stile, serve, provati, ...altro }), scartato = s => provati.has(s.id) || provati.has(`${s.id}:${s.modello}`);
  if (rif && rif !== 'auto') { const [id, modello] = divide(rif), s = { id, modello }; if (cfg.provider[id] && !scartato(s) && !(ferma(id) && cfg.cervello.riserve !== false)) return con(s, { mano: true }); }
  const ordine = serve.soloPC ? ['ollama'] : ORDINI[serve.visione && stile !== 'coordina' ? 'visione' : stile] || ORDINI.veloce, l = [];
  for (const v of ordine) { const s = await candidato(v, stile, serve); if (s && !scartato(s)) l.push(s); }
  const suo = serve.per && !serve.visione && !serve.formato && await preferito(serve.per, serve); if (suo && !scartato(suo)) l.unshift(suo);
  let s = l.find(x => !ferma(x.id)) || l[0];
  // Posti di Gemini tutti occupati, o minuto quasi finito: tocca all'altro servizio online. Se non c'è, un posto si libera in pochi secondi e conviene aspettarlo:
  // il PC ne impiega decine. Il minuto invece è lungo: continua l'altro modello di Gemini, poi il PC.
  if (serve.parte && s?.id === 'gemini') {
    const rete = l.find(x => x.id !== 'gemini' && x.id !== 'ollama' && !ferma(x.id)), stretto = gemini.affollato(s.modello); if (rete && (stretto || occupati >= POSTI)) s = rete;
    else if (stretto) { const m = gemello(s.modello); s = m && !provati.has('gemini:' + m) ? { id: 'gemini', modello: m } : l.find(x => x.id === 'ollama' && !ollama.occupato()) || s; }
  }
  if (s) return con(s, { auto: true });
  if (serve.soloPC) throw new Error(Tr('Nessun modello disponibile sul PC: avvia Ollama.'));
  const altro = Object.entries(cfg.provider).find(([id, p]) => p.tipo === 'openai' && id !== 'nvidia' && p.modello && !provati.has(id)); if (altro) return con({ id: altro[0], modello: altro[1].modello }, { auto: true });
  if (rif && rif !== 'auto' && cfg.provider[divide(rif)[0]] && !provati.has(rif)) { const [id, modello] = divide(rif); return con({ id, modello }, { mano: true }); }
  throw new Error(provati.size ? Tr('Nessun altro modello disponibile') : Tr('Nessun modello disponibile: avvia Ollama oppure aggiungi la chiave di Gemini in Impostazioni → Modelli.'));
}
const prossimo = (s, o) => s.serve?.soloPC || s.mano && cfg.cervello.riserve === false ? null : scegli('auto', s.stile || 'veloce', { ...s.serve, visione: s.serve?.visione || o.messages.some(m => m.images?.length), formato: !!o.formato }, new Set([...s.provati || [], s.id])).catch(() => null);

const scritto_ = (p, modello) => !!p.scritto && p.scritto !== modello && !gemini.pieno(p.scritto);
/** Gemini era solo pieno: se cade anche chi lo sostituisce si può tornare da lui, tranne che al modello indicato. */
const senzaGemini = (provati, modello) => new Set([...provati].filter(x => x !== 'gemini').concat(modello ? 'gemini:' + modello : []));
/** Chi segue una singola parte lo legge lì; altrimenti un avviso, ma solo se cambia il servizio. */
const passa = (o, da, s, motivo, vecchio) => { if (o.onCambio) o.onCambio(da, s, motivo, vecchio); else if (da !== s.id) emetti('avviso', { testo: Tr`${motivo}. Intanto risponde ${s.modello.split('/').at(-1)}${s.id === 'ollama' ? Tr(', sul PC') : s.id === 'gemini' ? Tr(', di Google') : s.id === 'nvidia' ? Tr(', di NVIDIA') : ''}.` }); };

/**
 * Se il servizio cade, tace o tarda prima di aver scritto qualcosa, continua il successivo nella fila e si dice perché.
 * `onCambio(da, a, motivo)` lo racconta a chi segue una singola parte; altrimenti parte un avviso.
 */
export async function chat(scelta, o) {
  const fisso = scelta.mano && cfg.cervello.riserve === false; let rifiuti = 0;
  for (;;) {
    const p = cfg.provider[scelta.id]; if (!p) throw new Error(Tr('Provider non configurato: ') + scelta.id);
    const parte = scelta.id === 'gemini' && scelta.serve?.parte, nuova = scelta.id === 'gemini' && !gemini.aperta(o.sessione), dopo = scelta.id === 'ollama' ? null : await prossimo(scelta, o), rete = dopo && dopo.id !== 'ollama' && !ferma(dopo.id);
    // Quando un modello di Gemini ha finito il suo minuto l'altro è libero, e non c'è motivo di aspettare. Nelle parti 4 Live è lento: prima si prova un altro servizio.
    if (nuova && !fisso && gemini.pieno(scelta.modello)) {
      const altro = gemello(scelta.modello), l = altro && !(parte && rete && altro !== p.scritto) ? { modello: altro, rif: 'gemini:' + altro } : dopo;
      if (l) { const vecchio = scelta.modello; Object.assign(scelta, l, l === dopo && { mano: undefined, provati: senzaGemini(l.provati, vecchio) }); passa(o, 'gemini', scelta, Tr`${l === dopo ? 'Gemini' : nomeModello(vecchio)} ha raggiunto il limite del minuto`, vecchio); continue; }
    }
    if (parte && nuova && !scelta.mano && rete && occupati >= POSTI) { const vecchio = scelta.modello; Object.assign(scelta, { mano: undefined }, dopo, { provati: senzaGemini(dopo.provati) }); o.onCambio?.('gemini', scelta, '', vecchio); continue; }
    const posto = parte && nuova ? await prendiPosto(o.segnale, scelta.serve.dentro && 4e3) : null, lento = new AbortController(); let scritto = false, vivo = false, t;
    const avvio = +process.env.OPENFRIDAY_ATTESA || (scelta.id === 'gemini' && p.ragionamento && p.ragionamento !== 'MINIMAL' ? 45e3 : parte && scelta.modello !== p.scritto ? 35e3 : 15e3);
    if (dopo) t = setTimeout(() => { if (!vivo) lento.abort(new Error(Tr`${p.nome} non risponde da ${Math.max(1, Math.round(avvio / 1000))} secondi`)); }, avvio);
    try {
      return await TIPI[p.tipo].chat(p, scelta.modello, { ...o, segnale: dopo ? AbortSignal.any([lento.signal, ...(o.segnale ? [o.segnale] : [])]) : o.segnale, scrive: scelta.id === 'gemini' && !fisso && scritto_(p, scelta.modello), onVita: () => { vivo = true; clearTimeout(t); }, onTesto: x => { scritto = vivo = true; o.onTesto?.(x); }, onPensiero: x => { vivo = true; o.onPensiero?.(x); } });
    } catch (e0) {
      const e = lento.signal.aborted && !o.segnale?.aborted ? lento.signal.reason : e0;
      // I modelli fatti per la voce a volte dettano la risposta: la scrive quello scelto per i testi.
      if (e.parla) { const vecchio = scelta.modello; o.onAzzera?.(); Object.assign(scelta, { modello: p.scritto, rif: 'gemini:' + p.scritto }); passa(o, 'gemini', scelta, Tr`${nomeModello(vecchio)} dettava a voce`, vecchio); continue; }
      if (scritto || o.segnale?.aborted || e.riprova) throw e;
      // Un rifiuto per il limite non è un guasto: quel modello riposa, il servizio resta buono.
      if (scelta.id === 'gemini' && /limite d'uso|usage limit/i.test(e.message)) { gemini.esaurito(scelta.modello); if (++rifiuti < (fisso ? 2 : 4)) continue; }
      const l = dopo || await prossimo(scelta, o); if (!l || l.id === scelta.id) throw e; pausa.set(scelta.id, Date.now() + 60e3);
      const da = scelta.id, vecchio = scelta.modello, motivo = pulisci(e.message).slice(0, 160).replace(/[.\s]+$/, ''); Object.assign(scelta, { auto: undefined, mano: undefined }, l);
      passa(o, da, scelta, motivo, vecchio);
    } finally { clearTimeout(t); if (posto && !gemini.affida(o.sessione, posto)) posto(); }
  }
}
