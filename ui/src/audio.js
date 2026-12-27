// Microfono (16 kHz mono) e riproduzione (24 kHz) con interruzione immediata.
import { Tr } from './lingua.js';
const ws = p => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${p}`, globalThis.__gettone ? ['friday', globalThis.__gettone] : []);
export const microfonoPossibile = () => !!navigator.mediaDevices?.getUserMedia;
async function microfono(su) {
  if (!microfonoPossibile()) throw new Error(Tr('Il browser concede il microfono solo su HTTPS o sul PC stesso: usa l\'indirizzo https.'));
  const st = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(e => { throw new Error(e.name === 'NotAllowedError' ? Tr('Microfono non consentito') : Tr('Microfono non disponibile')); });
  const c = new AudioContext(); await c.audioWorklet.addModule('/worklet.js'); const n = new AudioWorkletNode(c, 'pcm16'); c.createMediaStreamSource(st).connect(n); n.port.onmessage = e => su(e.data.pcm, e.data.livello); if (c.state === 'suspended') await c.resume();
  return { muto(si) { st.getAudioTracks().forEach(t => t.enabled = !si); }, chiudi() { st.getTracks().forEach(t => t.stop()); c.close(); } };
}
async function altoparlante(suLivello, effetto) {
  const c = new AudioContext({ sampleRate: 24000 }), g = c.createGain(), an = c.createAnalyser(); an.fftSize = 256; an.connect(c.destination); try { if (!effetto) throw 0; await c.audioWorklet.addModule('/voce.js'); const n = new AudioWorkletNode(c, 'voce', { outputChannelCount: [1], processorOptions: { effetto } }); g.connect(n).connect(an); } catch { g.connect(an); } // senza effetto si sente comunque
  let t = 0; const voci = new Set(), d = new Uint8Array(128); let vivo = true;
  (function giro() { if (!vivo) return; if (voci.size) { an.getByteTimeDomainData(d); suLivello(Math.max(...d) / 128 - 1); } requestAnimationFrame(giro); })();
  return { suona(b) { const x = new Int16Array(b, 0, b.byteLength >> 1); if (!x.length) return; const a = c.createBuffer(1, x.length, 24000), f = a.getChannelData(0); for (let i = 0; i < x.length; i++) f[i] = x[i] / 32768; const s = c.createBufferSource(); s.buffer = a; s.connect(g); t = Math.max(t, c.currentTime + 0.04); s.start(t); t += a.duration; voci.add(s); s.onended = () => voci.delete(s); }, async finito(max = 60) { for (let i = 0; voci.size && i < max; i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 250)); }, zitto() { voci.forEach(s => s.stop()); voci.clear(); t = 0; }, chiudi() { vivo = false; c.close(); } };
}
/** Fa sentire una registrazione già completa, con l'effetto scelto. */
export async function suona(b64, effetto, suLivello = () => {}) { const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), a = await altoparlante(suLivello, effetto); a.suona(b.buffer); await a.finito(9000); a.chiudi(); }
/** Una voce che arriva a pezzi: si sente dal primo, e i pezzi si attaccano senza pause. Due voci diverse aspettano il loro turno. */
const file = new Map(); let turno = Promise.resolve();
async function parla(f, effetto) { if (f.zitta) return; const a = f.a = await altoparlante(() => {}, effetto); try { for (let vuoti = 0; !f.zitta;) { while (f.l.length) { a.suona(f.l.shift()); vuoti = 0; } if (f.chiusa || ++vuoti > 60) break; await new Promise(r => { f.sveglia = r; setTimeout(r, 1000); }); } if (!f.zitta) await a.finito(9000); } finally { a.chiudi(); } }
export function pezzo(e) { let f = file.get(e.id); if (!f) { file.set(e.id, f = { l: [] }); turno = turno.then(() => parla(f, e.effetto)).catch(() => {}).finally(() => file.delete(e.id)); } if (e.audio) f.l.push(Uint8Array.from(atob(e.audio), c => c.charCodeAt(0)).buffer); if (e.ultima) f.chiusa = true; f.sveglia?.(); }
export const zitta = () => { for (const f of file.values()) { f.zitta = true; f.l = []; f.a?.zitto(); f.sveglia?.(); } };
export async function chiama(conv, chiamata, { evento, livello, fine, effetto }) {
  const s = ws('/ws/voce?conv=' + encodeURIComponent(conv) + (chiamata ? '&chiamata=' + encodeURIComponent(chiamata) : '')); s.binaryType = 'arraybuffer'; let mic, out, finito = false, motivo;
  const chiudi = () => { if (finito) return; finito = true; mic?.chiudi(); out?.chiudi(); s.close(); fine(motivo); };
  s.onclose = e => { if (e.code === 4009) motivo = Tr('Sto ancora rispondendo: riprova tra un attimo'); chiudi(); }; s.onmessage = e => { if (typeof e.data !== 'string') return out?.suona(e.data); const j = JSON.parse(e.data); if (j.tipo === 'interrotto') out?.zitto(); if (j.tipo === 'fine') motivo = j.motivo; if (j.tipo === 'riaggancia') (out ? out.finito() : Promise.resolve()).then(chiudi); evento(j); };
  try { out = await altoparlante(l => livello(l, true), effetto); if (finito) { out.chiudi(); return { chiudi, muto() {} }; } mic = await microfono((p, l) => { if (s.readyState === 1 && s.bufferedAmount < 64000) s.send(p); livello(l); }); } catch (e) { motivo = e.message; chiudi(); throw e; }
  if (finito) mic.chiudi(); return { chiudi, muto(si) { mic.muto(si); if (si && s.readyState === 1) s.send('{"tipo":"muto"}'); }, scrivi: t => s.send(JSON.stringify({ tipo: 'testo', testo: t })), immagine: i => s.send(JSON.stringify({ tipo: 'immagine', ...i })) };
}
export async function ascolta({ sveglia, fine, solo, pronto }) {
  const s = ws('/ws/sveglia' + (solo ? '?solo=' + encodeURIComponent(solo) : '')); let mic, finito = false; const chiudi = m => { if (finito) return; finito = true; mic?.chiudi(); s.close(); fine(m); };
  s.onclose = () => chiudi(Tr('Ascolto interrotto')); s.onmessage = e => { const j = JSON.parse(e.data); if (j.tipo === 'pronto') pronto?.(); if (j.tipo === 'errore') chiudi(j.errore); if (j.tipo === 'sveglia') sveglia(j.agente); };
  try { mic = await microfono(p => s.readyState === 1 && s.send(p)); } catch (e) { chiudi(e.message); throw e; } if (finito) mic.chiudi(); return { chiudi: () => chiudi() };
}
const inBase64 = l => { const t = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { t.set(x, i); i += x.length; } let s = ''; for (let k = 0; k < t.length; k += 8192) s += String.fromCharCode(...t.subarray(k, k + 8192)); return btoa(s); };
export async function registra(ms, suLivello) { const l = []; const m = await microfono((p, x) => { l.push(new Uint8Array(p)); suLivello?.(x); }); await new Promise(r => setTimeout(r, ms)); m.chiudi(); return inBase64(l); }
/** Registra finché non si chiama fine(): al massimo quattro minuti. */
export async function dettato(suLivello) { const l = []; let n = 0; const m = await microfono((p, x) => { if ((n += p.byteLength) < 7.68e6) l.push(new Uint8Array(p)); suLivello?.(x); }); return { fine() { m.chiudi(); return inBase64(l); } }; }
