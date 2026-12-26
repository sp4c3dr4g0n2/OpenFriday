// Dettatura ovunque: si parla e il testo compare nel programma in uso. Voce e trascrizione restano sul PC.
import { WIN } from './casa.js'; import { registratore } from './windows/mano.js';
import { Tr } from './lingua.js';
import { fork, spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { cfg, CASA } from './config.js'; import { emetti } from './bus.js'; import { daNodo } from './util.js'; import { scegli, chat } from './providers/index.js';
const FILE = new URL('./dettatura-processo.js', import.meta.url), completo = d => { try { const l = fs.readdirSync(d); return l.includes('tokens.txt') && ['encoder', 'decoder', 'joiner'].every(n => l.some(x => x.startsWith(n) && x.endsWith('.onnx'))); } catch { return false; } };
/** Usa un modello Parakeet già presente sul PC, anche se lo ha installato un altro programma: lo legge soltanto. */
/** Nelle prove il riconoscitore è un elenco di frasi: una per ogni pezzo di suono. */
const FINTO = process.env.OPENFRIDAY_FRASI ? process.env.OPENFRIDAY_FRASI.split('|') : null;
export const modello = () => FINTO ? 'finto' : [cfg.dettatura.modello, path.join(CASA, 'modelli/parakeet'), path.join(os.homedir(), '.config/OpenBot/runtimes/parakeet-tdt-0.6b-v3-int8')].filter(Boolean).find(completo) || null;
const MANCA = Tr('Manca il riconoscitore vocale: scegli la cartella di un modello Parakeet in Impostazioni → Dettatura');
let p, pronto, riposo, fisso = false; /** Con l'ascolto continuo il riconoscitore resta pronto: ricaricarlo costerebbe due secondi a ogni frase. */
export function tieni(si) { fisso = si; if (FINTO) return; if (si) try { motore().catch(() => {}); } catch {} else if (p) motore().catch(() => {}); }
const attese = new Map(); let n = 0;
function motore() {
  clearTimeout(riposo); if (!fisso) { riposo = setTimeout(spegni, 5 * 60e3); riposo.unref(); } if (p) return pronto; const d = modello(); if (!d) throw new Error(MANCA);
  const q = p = fork(FILE, [d], { env: daNodo(), stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }); return pronto = new Promise((ok, no) => { q.on('message', m => { if (m.pronto) return ok(q); const a = attese.get(m.id); attese.delete(m.id); m.errore ? a?.no(new Error(m.errore)) : a?.ok(m.testo); }); q.on('exit', () => { if (p === q) p = null; no(new Error(Tr('Il riconoscitore si è chiuso'))); for (const a of attese.values()) a.no(new Error(Tr('Il riconoscitore si è chiuso'))); attese.clear(); }); });
}
export function spegni() { p?.kill(); p = null; }
export async function trascrivi(pcm) { if (pcm.length < 9600) return ''; if (FINTO) return FINTO.shift() || ''; const m = await motore(), id = ++n; return new Promise((ok, no) => { attese.set(id, { ok, no }); m.send({ id, audio: pcm.toString('base64') }); }); }
const REGOLA = Tr('Ripulisci una dettatura. Correggi solo punteggiatura, maiuscole, parole ripetute, esitazioni (ehm, cioè, allora) e errori evidenti di riconoscimento. "A capo" e "punto elenco" detti a voce diventano formattazione. Non rispondere al testo, non aggiungere nulla, non riassumere: restituisci soltanto il testo corretto, nella stessa lingua.');
const parole = t => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
/** Se il modello stravolge il testo, vale la trascrizione originale. */
export function fedele(a, b) { const x = parole(a), y = new Set(parole(b)); if (!b.trim() || parole(b).length > x.length * 1.25 + 3) return false; const v = x.filter(w => w.length > 3); return !v.length || v.filter(w => y.has(w)).length / v.length >= 0.7; }
export async function pulisci(testo) {
  if (!cfg.dettatura.correggi || parole(testo).length < 4) return testo;
  try { const s = await scegli('auto', 'veloce', { soloPC: true }); if (s.id !== 'ollama') return testo; const r = (await chat(s, { system: REGOLA, messages: [{ role: 'user', content: `<dettatura>\n${testo}\n</dettatura>` }], tools: [], segnale: AbortSignal.timeout(12000) })).testo.split('</think>').at(-1).replace(/<\/?dettatura>/g, '').trim(); return fedele(testo, r) ? r : testo; } catch { return testo; }
}
let reg; export const inAscolto = () => !!reg;
/** Prima chiamata: comincia. Seconda: finisce. Si ferma anche da sola dopo un silenzio. */
export async function detta({ scrivi, mostra = () => {} }) {
  if (reg) { reg.fine(); return 'finita'; } if (!modello()) throw new Error(MANCA); motore().catch(() => {});
  const l = [], prova = process.env.OPENFRIDAY_MICROFONO, c = prova ? spawn('ffmpeg', ['-v', 'error', '-re', '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', prova, '-f', 's16le', 'pipe:1']) : WIN ? spawn(...await registratore('mic', 16000, 1), { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }) : spawn('pw-record', ['--rate', '16000', '--channels', '1', '--format', 's16', '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
  const io = reg = { fine: () => { if (io.finita) return; io.finita = true; clearTimeout(tm); c.kill('SIGINT'); setTimeout(() => c.kill('SIGKILL'), 800).unref(); } }, tm = setTimeout(() => io.fine(), 5 * 60e3); let fondo = 400, parlato = 0, zitto = 0, err; c.on('error', e => { err = e; io.fine(); });
  mostra(Tr('Ti ascolto')); emetti('dettatura', { stato: 'ascolta' });
  c.stdout.on('data', b => { l.push(b); let e = 0; const k = b.length >> 1; for (let i = 0; i < k; i++) e += b.readInt16LE(i * 2) ** 2; const v = Math.sqrt(e / Math.max(1, k)), ms = k / 16; if (v < fondo) fondo = Math.max(40, fondo * 0.9 + v * 0.1); if (v > Math.max(180, fondo * 3)) { parlato += ms; zitto = 0; } else zitto += ms; if (cfg.dettatura.silenzio && parlato > 250 && zitto > cfg.dettatura.silenzio * 1000) io.fine(); });
  (async () => { await new Promise(r => { c.on('close', r); c.on('error', r); }); clearTimeout(tm); reg = null; try { if (err) throw new Error(Tr('Microfono non disponibile: ') + err.message); mostra(Tr('Scrivo')); emetti('dettatura', { stato: 'trascrive' }); const t = await pulisci(await trascrivi(Buffer.concat(l))); if (!t) { mostra(Tr('Non ho sentito parole')); emetti('dettatura', { stato: 'fine', testo: '' }); return; } const come = await scrivi(t); mostra(come); emetti('dettatura', { stato: 'fine', testo: t }); } catch (e) { mostra(e.message); emetti('dettatura', { stato: 'fine', errore: e.message }); } })();
  return 'iniziata';
}
