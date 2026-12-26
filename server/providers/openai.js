// Qualsiasi servizio compatibile con l'API OpenAI: NVIDIA, OpenRouter, Groq, LM Studio, vLLM...
import { Tr } from '../lingua.js';
import { parametri } from '../config.js';
const url = p => p.url.replace(/\/+$/, '');
const testa = p => ({ 'content-type': 'application/json', ...(p.chiave ? { authorization: 'Bearer ' + p.chiave } : {}) });
export async function elenco(p) {
  const r = await fetch(url(p) + '/models', { headers: testa(p), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(Tr`${p.nome} risponde ${r.status}`);
  // Molti cataloghi mescolano modelli di chat e modelli per altri usi: questi ultimi non vanno proposti per parlare.
  return ((await r.json()).data || []).map(m => ({ nome: m.id, strumenti: true, visione: vede(m.id), ...(ALTRO.test(m.id) ? { solo: 'altro' } : {}) }));
}
const ALTRO = /embed|nvclip|guard|topic-control|detector|retriever|rerank|translate|gliner|calibration|starcoder|tts|whisper|decider|decision/i;
export const vede = m => /-vl\b|vl-|omni|gemma-3-(4|12|27)b|vision|kimi-k[3-9]|cosmos-reason|qwen4|gpt-[45]|claude|gemini|pixtral|step-5|inkling/i.test(m);
const attesa = (ms, s) => new Promise((ok, no) => { const t = setTimeout(ok, ms); s?.addEventListener('abort', () => { clearTimeout(t); no(s.reason); }, { once: true }); });
const verso = msgs => msgs.map(m => {
  if (m.role === 'tool') return { role: 'tool', tool_call_id: m.toolCallId, content: m.content };
  if (m.toolCalls?.length) return { role: 'assistant', content: m.content || null, tool_calls: m.toolCalls.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) };
  if (m.images?.length) return { role: m.role, content: [{ type: 'text', text: m.content }, ...m.images.map(i => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.data}` } }))] };
  return { role: m.role, content: m.content };
});
export async function chat(p, modello, { system, messages, tools, onTesto, onPensiero, onVita, segnale, formato, pensa = false, massimo, liberta }) {
  // Il ragionamento nascosto di questi modelli dura 20-40 secondi: si accende solo se richiesto, come con Ollama.
  const corpo = { model: modello, stream: true, stream_options: { include_usage: true }, ...(massimo ? { max_tokens: massimo } : {}), ...(formato ? { temperature: 0, response_format: { type: 'json_schema', json_schema: { name: 'esito', schema: formato } } } : liberta === undefined ? {} : { temperature: Math.min(1, parametri(liberta, tools?.length > 0).temperature), top_p: parametri(liberta).top_p }), ...(!pensa && /nvidia\.com/.test(p.url) ? { chat_template_kwargs: { enable_thinking: false } } : {}), messages: [{ role: 'system', content: system }, ...verso(messages)] };
  if (tools?.length) corpo.tools = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  // Un servizio che accetta la richiesta e poi tace terrebbe la chat appesa per sempre.
  const muto = new AbortController(), pazienza = +process.env.OPENFRIDAY_ATTESA || (/nvidia\.com/.test(p.url) ? 25000 : 300000); let sveglia; const vivo = () => { clearTimeout(sveglia); sveglia = setTimeout(() => muto.abort(new Error(Tr`${p.nome} non risponde da ${Math.round(pazienza / 1000)} secondi`)), pazienza); }; segnale = segnale ? AbortSignal.any([segnale, muto.signal]) : muto.signal; vivo();
  try {
  let r; for (let n = 0; ; n++) {
    r = await fetch(url(p) + '/chat/completions', { method: 'POST', headers: testa(p), body: JSON.stringify(corpo), signal: segnale });
    // I piani gratuiti limitano le richieste al minuto: si aspetta, invece di far fallire il lavoro a metà.
    if ((r.status === 429 || r.status === 503) && n < 3) { await r.body?.cancel(); await attesa(Math.min(20, +r.headers.get('retry-after') || 2 ** n * 2) * 1000, segnale); continue; } break;
  }
  if (!r.ok) throw new Error(`${p.nome}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  let testo = '', resto = '', uso = {}; const c = [], d = new TextDecoder();
  for await (const pezzo of r.body) {
    vivo(); onVita?.();
    resto += d.decode(pezzo, { stream: true }); let i;
    while ((i = resto.indexOf('\n')) >= 0) {
      const riga = resto.slice(0, i).trim(); resto = resto.slice(i + 1);
      if (!riga.startsWith('data:')) continue; const s = riga.slice(5).trim(); if (s === '[DONE]') continue;
      const j = JSON.parse(s); if (j.error) throw new Error(`${p.nome}: ${j.error.message}`);
      if (j.usage) uso = { ingresso: j.usage.prompt_tokens || 0, uscita: j.usage.completion_tokens || 0 };
      const x = j.choices?.[0]?.delta; if (!x) continue;
      if (x.reasoning_content) onPensiero?.(x.reasoning_content);
      if (x.content) { testo += x.content; onTesto?.(x.content); }
      for (const t of x.tool_calls || []) { const k = c[t.index ?? 0] ||= { id: '', name: '', grezzo: '' }; if (t.id) k.id = t.id; if (t.function?.name) k.name += t.function.name; k.grezzo += t.function?.arguments || ''; }
    }
  }
  const chiamate = c.filter(Boolean).map((k, i) => { let args; try { args = JSON.parse(k.grezzo || '{}'); } catch { args = { _errore: Tr('argomenti JSON non validi') }; } return { id: k.id || 'c' + i, name: k.name, args }; });
  return { testo, chiamate, uso };
  } catch (e) { throw muto.signal.aborted ? muto.signal.reason : e; } finally { clearTimeout(sveglia); }
}
