// Chi scrive e chi rilegge il codice di Fryday. Solo Gemini e, se non può, un modello su questo PC: NVIDIA e gli altri servizi non ricevono mai una riga.
import { Tr } from '../lingua.js';
import { cfg, pulisci } from '../config.js'; import * as live from '../providers/gemini-live.js'; import * as ollama from '../providers/ollama.js';
const REST = () => process.env.OPENFRYDAY_GEMINI_REST || 'https://generativelanguage.googleapis.com/v1beta';
// I modelli di testo della chiave gratuita, dal più adatto. Quando uno è pieno o non c'è, tocca al successivo.
export const FILA = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-4-helium', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'];
// Per scegliere dove intervenire basta un modello svelto: scrivere e rileggere spettano ai più capaci.
const SVELTI = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', ...FILA.slice(0, 4)];
const pausa = new Map(), diCasa = u => { try { const h = new URL(u).hostname; return h === 'localhost' || h === '[::1]' || /^(127|10)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(h); } catch { return false; } };
const soloPC = () => String(cfg.cervello.ruoli.codice).startsWith('ollama:') || !cfg.provider.gemini?.chiave;
async function testuale(modello, { sistema, messaggi, json, segnale }) {
  const p = cfg.provider.gemini, r = await fetch(`${REST()}/models/${modello}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': p.chiave }, signal: AbortSignal.any([segnale, AbortSignal.timeout(+process.env.OPENFRYDAY_ATTESA_PENNA || 150e3)].filter(Boolean)), body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: messaggi.map(m => ({ role: m.ruolo === 'modello' ? 'model' : 'user', parts: [{ text: m.testo }] })), generationConfig: { temperature: 0.2, maxOutputTokens: 32000, ...(json ? { responseMimeType: 'application/json' } : {}) } }) });
  if (!r.ok) throw Object.assign(new Error(Tr`${modello} risponde ${r.status}`), { stato: r.status }); const j = await r.json(), t = (j.candidates?.[0]?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join(''); if (!t.trim()) throw new Error(Tr`${modello} non ha scritto niente`); return t;
}
async function sulPC({ sistema, messaggi, json, segnale }) {
  const p = cfg.provider.ollama; if (!p || !diCasa(p.url)) throw new Error(Tr('Ollama non è su questo PC')); const l = (await ollama.elenco(p)).filter(m => !m.solo && !/[:-]cloud$/i.test(m.nome)); if (!l.length) throw new Error(Tr('nessun modello su questo PC'));
  const [id, scelto] = String(cfg.cervello.ruoli.codice).split(/:(.*)/s), m = id === 'ollama' && l.find(x => x.nome === scelto) || l.sort((a, b) => b.byte - a.byte)[0], r = await ollama.chat(p, m.nome, { almeno: 32768, system: sistema, messages: messaggi.map(x => ({ role: x.ruolo === 'modello' ? 'assistant' : 'user', content: x.testo })), tools: [], formato: json ? 'json' : undefined, segnale }); return { testo: r.testo, modello: 'ollama:' + m.nome };
}
/** Uno alla volta, dal più adatto. Chi risponde "sono pieno" passa subito il turno; chi tace a lungo resta in gara ma parte anche il successivo: vale la prima risposta. */
function staffetta(l, o, perche) {
  const via = new AbortController(), pazienza = +process.env.OPENFRYDAY_STAFFETTA || (o.svelto ? 15e3 : 45e3); let i = 0, aperti = 0, chiusa = false, t;
  return new Promise(ok => {
    const basta = r => { if (chiusa) return; chiusa = true; clearTimeout(t); via.abort(); ok(r); }, avanti = () => {
      clearTimeout(t); if (chiusa) return; if (o.segnale?.aborted) return basta(null); const m = l[i++]; if (!m) { if (!aperti) basta(null); return; } aperti++; t = setTimeout(avanti, pazienza);
      testuale(m, { ...o, segnale: AbortSignal.any([o.segnale, via.signal].filter(Boolean)) }).then(testo => basta({ testo, modello: 'gemini:' + m }), e => { aperti--; if (chiusa) return; perche.push(pulisci(e.message)); if (!o.segnale?.aborted) pausa.set(m, Date.now() + (e.stato === 404 ? 36e5 : 90e3)); avanti(); });
    }; avanti();
  });
}
/** `evita`: chi ha scritto non si giudica da solo. Restituisce { testo, modello }. */
export async function scrivi(o) {
  const perche = []; if (!soloPC()) {
    const r = await staffetta((o.svelto ? SVELTI : FILA).filter(m => !o.evita?.has('gemini:' + m) && !(pausa.get(m) > Date.now())), o, perche); o.segnale?.throwIfAborted(); if (r) return r;
    const p = cfg.provider.gemini, m = p.scritto; if (m && !o.evita?.has('gemini:' + m)) try { const r = await live.chat(p, m, { system: o.sistema + Tr('\nScrivi tutto con mostra_testo.'), messages: o.messaggi.map(x => ({ role: x.ruolo === 'modello' ? 'assistant' : 'user', content: x.testo })), tools: [], segnale: AbortSignal.any([o.segnale, AbortSignal.timeout(120e3)].filter(Boolean)) }); if (r.testo?.trim()) return { testo: r.testo, modello: 'gemini:' + m }; } catch (e) { o.segnale?.throwIfAborted(); perche.push(pulisci(e.message)); }
  }
  try { return await sulPC(o); } catch (e) { o.segnale?.throwIfAborted(); throw new Error(Tr`Nessuno può scrivere il codice adesso: ${[...perche, e.message].slice(-3).join('; ')}`); }
}
export const daJson = t => { const i = t.indexOf('{'), j = t.lastIndexOf('}'); try { return JSON.parse(t.slice(i, j + 1)); } catch { return null; } };
export const nome = m => m.startsWith('ollama:') ? m.slice(7) + Tr(', sul PC') : m.replace(/^gemini:gemini-/, 'Gemini ').replace(/-live.*/, ' Live').replace(/-(\w)/g, (_, c) => ' ' + c.toUpperCase());
