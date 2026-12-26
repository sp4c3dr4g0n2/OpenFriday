// "Hey Friday" riconosciuto sul PC, senza rete. Nessun audio viene salvato o inviato ad altri.
import { Tr } from './lingua.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cfg, salva, CASA } from './config.js';
import { isola, daPcm } from './orecchio.js'; import { daNodo } from './util.js';
const D = (process.env.OPENFRYDAY_MODELLI || path.join(path.dirname(fileURLToPath(import.meta.url)), '../modelli')).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep) + '/sveglia';
// Pezzi di parola del vocabolario del modello, che è addestrato sull'inglese. Le pronunce personali si aggiungono con la taratura.
const PAROLE = { fryday: ['▁HE Y ▁F RI DAY', '▁A Y ▁F RI DAY', '▁A ▁F RI DAY'], jarvis: ['▁HE Y ▁JA R VI S', '▁A ▁JA R VI S'], ultron: ['▁HE Y ▁ UL T RO N', '▁HE Y ▁A L TER RU N', '▁HE Y ▁A L T AR AN'] };
export const AGENTI = Object.keys(PAROLE);
const base = () => ({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: D + '/encoder.onnx', decoder: D + '/decoder.onnx', joiner: D + '/joiner.onnx' }, tokens: D + '/tokens.txt', numThreads: 1, provider: 'cpu' }, maxActivePaths: 8 });
const sherpa = () => createRequire(import.meta.url)('sherpa-onnx-node');
const campioni = (pcm, coda = 0) => { const n = pcm.length >> 1, f = new Float32Array(n + coda); for (let i = 0; i < n; i++) f[i] = pcm.readInt16LE(i * 2) / 32768;
  // Il filtro antirumore del browser produce silenzio assoluto, che confonde il modello: un fruscio impercettibile lo evita.
  for (let i = 0; i < f.length; i++) f[i] += (Math.random() - 0.5) * 0.004; return f; };

export function crea(soglia, varianti = {}, quali = AGENTI) {
  const kw = quali.flatMap(id => [...new Set([...PAROLE[id], ...(varianti[id] || [])])].map(x => `${x} :2.0 #${soglia} @${id}`)).join('\n');
  const m = new (sherpa().KeywordSpotter)({ ...base(), numTrailingBlanks: 1, keywordsScore: 1, keywordsThreshold: soglia, keywordsBuf: kw, keywordsBufSize: Buffer.byteLength(kw) }), s = m.createStream(); let ultimo = 0;
  return pcm => {
    s.acceptWaveform({ samples: campioni(pcm), sampleRate: 16000 }); let id = null;
    while (m.isReady(s)) { m.decode(s); const r = m.getResult(s).keyword; if (r) { id = r.trim(); m.reset(s); } }
    if (id && Date.now() - ultimo > 1500) { ultimo = Date.now(); return id; } return null;
  };
}
export function trascrivi(pcm) {
  const r = new (sherpa().OnlineRecognizer)({ ...base(), decodingMethod: 'modified_beam_search' }), s = r.createStream(); s.acceptWaveform({ samples: campioni(pcm, 16000), sampleRate: 16000 });
  while (r.isReady(s)) r.decode(s); return r.getResult(s).tokens.map(t => t.replace(/^ /, '▁')).join(' ');
}
const FILE = fileURLToPath(new URL('./sveglia-processo.js', import.meta.url)), ORECCHIO = fileURLToPath(new URL('./orecchio-processo.js', import.meta.url)), OPZ = { serialization: 'advanced', stdio: 'ignore', env: daNodo() };
const CV = path.join(CASA, 'voce'), fileDi = id => path.join(CV, id + '.bin'), parole = () => (cfg.voce.parole || []).filter(p => fs.existsSync(fileDi(p.id)));
/** Ascolta insieme le frasi addestrate dall'utente e, per gli agenti che non ne hanno, quelle già pronte. */
export function avvia({ sveglia, pronto, errore, solo }) {
  const mie = parole().filter(p => !solo || p.id === solo), pronte = solo || cfg.voce.predefinite === false ? [] : AGENTI.filter(a => !mie.some(p => p.agente === a) && cfg.agenti.some(x => x.id === a)), figli = []; let fermo = false, mancano = 0; const ferma = () => { fermo = true; figli.forEach(p => p.kill()); };
  const nuovo = (file, args, su) => { const p = fork(file, args, OPZ); mancano++; figli.push(p); p.on('message', m => m.pronto ? --mancano || pronto() : su(m)); p.on('error', e => !fermo && errore(e.message)); p.on('exit', () => { if (!fermo) { ferma(); errore(Tr('il riconoscitore si è chiuso')); } }); };
  if (mie.length) nuovo(ORECCHIO, ['ascolta', JSON.stringify({ soglia: Math.min(0.95, 0.65 + 0.5 * cfg.voce.sensibilita), parole: mie.map(p => ({ id: p.id, file: fileDi(p.id) })) })], m => { const p = mie.find(x => x.id === m.parola); if (p) sveglia(p.agente, p, m.sicurezza); });
  if (pronte.length) nuovo(FILE, ['ascolta', String(cfg.voce.sensibilita), JSON.stringify(cfg.voce.varianti || {}), pronte.join()], m => sveglia(m.agente));
  if (!figli.length) { setImmediate(() => errore(Tr('nessuna parola di attivazione attiva'))); return { audio() {}, ferma() {} }; }
  return { audio: b => figli.forEach(p => p.connected && p.send(b)), ferma };
}
/** Controlla una singola registrazione appena fatta, così si può ripetere subito quella venuta male. */
export function controlla(pcm) { const f = isola(daPcm(pcm)); if (!f) throw new Error(Tr('Non ho sentito bene. Parla un po\' più vicino al microfono, senza rumori attorno.')); if (f.length < 16000 * 0.35) throw new Error(Tr('Troppo corta: di\' la frase per intero.')); return { durata: f.length / 16000 }; }
let inCorso = null;
export async function addestra({ frase, agente, registrazioni, lettura }, avanza) {
  if (inCorso) throw new Error(Tr('Un addestramento è già in corso')); if (!cfg.agenti.some(a => a.id === agente)) throw new Error(Tr('Agente inesistente')); if (!Array.isArray(registrazioni) || registrazioni.length < 4 || registrazioni.length > 12) throw new Error(Tr('Servono da 4 a 12 registrazioni')); frase = String(frase || '').trim().slice(0, 60); if (!frase) throw new Error(Tr('Scrivi la frase'));
  const p = inCorso = fork(ORECCHIO, ['addestra'], { ...OPZ, env: { ...OPZ.env, FILI: String(Math.max(1, Math.min(4, os.availableParallelism() - 1))) } }), t = setTimeout(() => p.kill(), 300000);
  try {
    const r = await new Promise((ok, no) => { p.on('message', m => { if (m.pronto) p.send({ registrazioni, lettura }); else if (m.avanza !== undefined) avanza(m.avanza); else if (m.errore) no(new Error(m.errore)); else ok(m.fatto); }); p.on('error', no); p.on('exit', () => no(new Error(Tr('L\'addestramento si è interrotto')))); });
    // Dell'audio non resta nulla: si salvano solo i pesi della rete.
    fs.mkdirSync(CV, { recursive: true, mode: 0o700 }); const id = 'p' + Date.now().toString(36); fs.writeFileSync(fileDi(id), Buffer.from(r.modello), { mode: 0o600 });
    const vecchie = (cfg.voce.parole || []).filter(x => x.frase.toLowerCase() === frase.toLowerCase()), parola = { id, frase, agente, quando: Date.now(), registrazioni: r.registrazioni, riconosciute: +r.riconosciute.toFixed(3), falsiAllOra: +r.falsiAllOra.toFixed(1) }; for (const v of vecchie) fs.rmSync(fileDi(v.id), { force: true });
    cfg.voce.parole = [...(cfg.voce.parole || []).filter(x => !vecchie.includes(x)), parola]; salva(); return parola;
  } finally { clearTimeout(t); inCorso = null; p.kill(); }
}
export function eliminaParola(id) { const p = (cfg.voce.parole || []).find(x => x.id === id); if (!p) return false; fs.rmSync(fileDi(p.id), { force: true }); cfg.voce.parole = cfg.voce.parole.filter(x => x !== p); salva(); return true; }
/** Impara come l'utente pronuncia la frase. Le frasi troppo corte sono scartate: scatterebbero di continuo. */
export async function impara(pcm) {
  if (pcm.length < 16000 || pcm.length > 320000) throw new Error(Tr('Registrazione troppo breve o troppo lunga'));
  const p = fork(FILE, ['trascrivi'], OPZ), t = setTimeout(() => p.kill(), 20000);
  try { const x = await new Promise((ok, no) => { p.on('message', m => m.pronto ? p.send(pcm) : ok(m.pezzi)); p.on('error', no); p.on('exit', () => no(new Error(Tr('Il riconoscitore non ha risposto')))); }); if (x.split(' ').filter(Boolean).length < 4) throw new Error(Tr('Non ho sentito bene: ripeti più vicino al microfono')); return x; }
  finally { clearTimeout(t); p.kill(); }
}
