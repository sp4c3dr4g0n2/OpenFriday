import { Tr } from '../lingua.js';
import { cfg, parametri } from '../config.js';
import { emetti } from '../bus.js'; import { incantato } from '../util.js';
import { togliDove } from '../dove.js';

const cap = new Map();
const url = p => p.url.replace(/\/+$/, '');
// Ogni modello locale può avere valori suoi. Vuoto = come il resto: libertà dell'agente, oppure i valori scritti da chi ha fatto il modello.
export const VALORI = { contesto: ['num_ctx', 2048, 1048576, 1], temperatura: ['temperature', 0, 2], top_p: ['top_p', 0, 1], top_k: ['top_k', 0, 1000, 1], min_p: ['min_p', 0, 1], ripetizione: ['repeat_penalty', 0, 2], presenza: ['presence_penalty', -2, 2], frequenza: ['frequency_penalty', -2, 2], risposta: ['num_predict', -1, 131072, 1], seme: ['seed', 0, 2147483647, 1], strati: ['num_gpu', 0, 999, 1] };
const SCELTE = { base: ['agente', 'modello'], istruzioni: ['auto', 'modello', 'agente', 'solo'], pensa: ['', 'sempre', 'mai'] };
/** I PARAMETER del Modelfile, come numeri. */
const suoi = t => { const r = {}; for (const m of String(t || '').matchAll(/^(\S+)\s+(-?[\d.]+)\s*$/gm)) r[m[1]] = +m[2]; return r; };
/** Controlla e ripulisce ciò che arriva dalle impostazioni: solo valori conosciuti e nei limiti. */
export function valida(d) {
  const r = {}; for (const [k, [, min, max, passo]] of Object.entries(VALORI)) { const v = d[k]; if (v === '' || v === null || v === undefined) continue; const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) throw new Error(Tr`${k}: serve un numero tra ${min} e ${max}`); r[k] = passo ? Math.round(n) : n; }
  for (const [k, l] of Object.entries(SCELTE)) if (l.includes(d[k]) && d[k] !== l[0]) r[k] = d[k]; if (d.memoria !== '' && d.memoria !== null && d.memoria !== undefined) { const n = Number(d.memoria); if (!Number.isInteger(n) || n < -1 || n > 1440) throw new Error(Tr('memoria: minuti da 0 a 1440, oppure -1 per sempre')); r.memoria = n; } return r;
}
const miei = (p, modello) => p.modelli?.[modello] || {};
/** Il contesto è lo stesso per ogni richiesta allo stesso modello: cambiarlo obbliga Ollama a ricaricarlo da capo. */
export const contestoDi = (p, modello) => { const m = miei(p, modello), c = [...cap].findLast(([k]) => k.startsWith(modello))?.[1]; return m.contesto || m.base === 'modello' && c?.suoi.num_ctx || p.contesto || 16000; };
function opzioni(p, modello, c, { liberta, formato, strumenti, almeno }) {
  const m = miei(p, modello), o = { num_ctx: Math.max(contestoDi(p, modello), almeno || 0) }; if (m.strati !== undefined) o.num_gpu = m.strati; if (formato) return { ...o, temperature: 0 }; if (liberta === undefined) return { ...o, temperature: p.temperatura ?? 0.4 };
  Object.assign(o, m.base === 'modello' ? {} : parametri(liberta, strumenti)); for (const [k, [n]] of Object.entries(VALORI)) if (k !== 'contesto' && m[k] !== undefined) o[n] = m[k]; return o;
}
/** Un modello con istruzioni proprie le tiene, se l'hai scelto tu per l'agente: vengono prima e il carattere dell'agente non le copre. */
function istruzioni(p, modello, c, system, persona) {
  const modo = miei(p, modello).istruzioni || 'auto'; if (persona && modo === 'solo') return '';
  if (persona && c.sistema && (modo === 'modello' || modo === 'auto' && persona.voluto === 'ollama:' + modello)) system = c.sistema + '\n\n' + system.replace(persona.testo, '').trim();
  return togliDove(system || '');
}
export async function elenco(p) {
  const r = await fetch(url(p) + '/api/tags', { signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error(Tr('Ollama risponde ') + r.status);
  return Promise.all((await r.json()).models.map(async m => ({ nome: m.name, byte: m.size, ...(({ sistema, suoi, ...c }) => ({ ...c, proprie: !!sistema || undefined, regolato: !!Object.keys(miei(p, m.name)).length || undefined }))(await capacita(p, m.name, m.digest)) })));
}
export async function capacita(p, m, digest = '') {
  const k = m + digest; if (cap.has(k)) return cap.get(k);
  let c = { strumenti: false, visione: false, pensiero: false, sistema: '', suoi: {} };
  try {
    const r = await fetch(url(p) + '/api/show', { method: 'POST', body: JSON.stringify({ model: m }), signal: AbortSignal.timeout(5000) });
    const j = await r.json(), l = j.capabilities || []; c = { sistema: String(j.system || '').trim(), suoi: suoi(j.parameters), massimo: Object.entries(j.model_info || {}).find(([k]) => k.endsWith('.context_length'))?.[1], strumenti: l.includes('tools'), visione: l.includes('vision'), pensiero: l.includes('thinking'), solo: l.includes('completion') ? undefined : 'embedding' };
    cap.set(k, c);
  } catch {}
  return c;
}
export async function caricati(p) { try { return (await (await fetch(url(p) + '/api/ps', { signal: AbortSignal.timeout(2000) })).json()).models || []; } catch { return []; } }

// Il modello a volte scrive male la chiamata a uno strumento e Ollama la rifiuta: non è un guasto, basta rigenerarla.
const errore = t => Object.assign(new Error('Ollama: ' + t), /expected element|XML syntax|pars(e|ing) (the )?tool|tool call|invalid character|unexpected (end|EOF)/i.test(t) ? { riprova: true } : {});
/** Minuti senza richieste dopo i quali il modello lascia la scheda video, salvo scelta diversa nella sua scheda. */
export const INATTIVO = 15;
// Una sola generazione locale per volta: con una GPU, il parallelo farebbe solo scambiare i modelli in memoria.
let coda = Promise.resolve(); let inCoda = 0; export const occupato = () => inCoda > 0;
async function turno(segnale, f, avviso) {
  const prima = coda; let libera; coda = new Promise(r => libera = r);
  if (inCoda++) avviso?.();
  try { await prima; if (segnale?.aborted) throw segnale.reason; return await f(); } finally { inCoda--; libera(); }
}

export const verso = msgs => msgs.map(m => {
  if (m.role === 'tool') return { role: 'tool', content: m.content, tool_name: m.name };
  const o = { role: m.role, content: m.content || '' };
  if (m.images?.length) o.images = m.images.map(i => i.data);
  if (m.toolCalls?.length) o.tool_calls = m.toolCalls.map(c => ({ function: { name: c.name, arguments: c.args } }));
  return o;
});

export function chat(p, modello, { system, messages, tools, onTesto, onAzzera, onPensiero, segnale, pensa = false, formato, liberta, persona, almeno }) {
  return turno(segnale, async () => {
    const c = await capacita(p, modello), m = miei(p, modello), si = istruzioni(p, modello, c, system, persona), options = opzioni(p, modello, c, { liberta, formato, strumenti: tools?.length > 0, almeno });
    const corpo = { model: modello, stream: true, messages: [...(si ? [{ role: 'system', content: si }] : []), ...verso(messages)], options, /* Detto sempre: se Ollama è impostato per non chiudere mai i modelli, la scheda video resterebbe occupata tutto il giorno. */ keep_alive: (m.memoria ?? INATTIVO) < 0 ? -1 : (m.memoria ?? INATTIVO) * 60 }; if (formato) corpo.format = formato;
    if (tools?.length && c.strumenti) corpo.tools = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
    if (c.pensiero) corpo.think = liberta !== undefined && m.pensa ? m.pensa === 'sempre' : !!pensa;
    for (let prova = 0; ; prova++) {
    if (prova) corpo.options = { ...options, repeat_penalty: Math.max(1.25, options.repeat_penalty || 0), temperature: Math.max(0.7, options.temperature || 0) };
    const r = await fetch(url(p) + '/api/chat', { method: 'POST', body: JSON.stringify(corpo), signal: segnale }).catch(e => { if (segnale?.aborted) throw e; throw new Error(Tr('Ollama non raggiungibile su ') + p.url); });
    if (!r.ok) throw errore((await r.json().catch(() => ({}))).error || String(r.status));
    let testo = '', chiamate = [], uso = {}, resto = '', pezzi = 0, giro = -1, pensato = false; const d = new TextDecoder();
    for await (const pezzo of r.body) {
      resto += d.decode(pezzo, { stream: true }); let i;
      while ((i = resto.indexOf('\n')) >= 0) {
        const riga = resto.slice(0, i); resto = resto.slice(i + 1); if (!riga.trim()) continue;
        const j = JSON.parse(riga); if (j.error) throw errore(String(j.error));
        if (j.message?.thinking) { pensato = true; onPensiero?.(j.message.thinking); }
        if (j.message?.content) { testo += j.message.content; onTesto?.(j.message.content); if (++pezzi % 24 === 0) giro = incantato(testo); }
        for (const t of j.message?.tool_calls || []) chiamate.push({ id: 'o' + Math.random().toString(36).slice(2, 10), name: t.function.name, args: t.function.arguments || {} });
        if (j.done) uso = { ingresso: j.prompt_eval_count || 0, uscita: j.eval_count || 0, limite: options.num_ctx, ...(j.eval_duration ? { alSecondo: Math.round(j.eval_count / j.eval_duration * 1e10) / 10, carica: Math.round((j.load_duration || 0) / 1e6) } : {}) };
        if (giro >= 0) break;
      }
      if (giro >= 0) break;
    }
    // Il primo giro a vuoto si butta e si rifà con le ripetizioni scoraggiate; al secondo si tiene ciò che c'era di buono.
    if (giro >= 0 && !prova && onAzzera && !formato) { onAzzera(); emetti('avviso', { testo: Tr`${modello} si era incantato su una parola: ricomincio la risposta` }); continue; }
    // Tanto lavoro e niente in mano: si era incantato dentro una chiamata a uno strumento, che non arriva mai.
    if (!prova && !formato && !testo.trim() && !chiamate.length && uso.uscita > 400 && !pensato) { emetti('avviso', { testo: Tr`${modello} si era incantato: ricomincio la risposta` }); continue; }
    return { testo: giro >= 0 ? testo.slice(0, giro).trimEnd() + '…' : testo, chiamate, uso };
    }
  }, () => emetti('coda.locale', { modello }));
}
