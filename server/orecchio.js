// Parola di attivazione personale: l'utente registra una frase qualsiasi e qui si addestra un riconoscitore su misura.
// Le impronte vocali vengono dal modello "speech embedding" di Google (Apache 2.0); la piccola rete finale si addestra su questo PC.
import { Tr } from './lingua.js';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const D = (process.env.OPENFRYDAY_MODELLI || path.join(path.dirname(fileURLToPath(import.meta.url)), '../modelli')).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep) + '/orecchio/';
export const DIM = 96, FIN = 16, N = DIM * FIN, PASSO = 1280, CODA = 480, NASCOSTI = 32; // una finestra copre circa due secondi

let ort, mel, emb; const pronti = async () => { if (emb) return; ort = createRequire(import.meta.url)('onnxruntime-node'); const o = { intraOpNumThreads: +process.env.FILI || 1, interOpNumThreads: 1, graphOptimizationLevel: 'all', logSeverityLevel: 3 }; mel = await ort.InferenceSession.create(D + 'melspectrogram.onnx', o); emb = await ort.InferenceSession.create(D + 'embedding_model.onnx', o); };
const melDi = async (x, n) => { const r = (await mel.run({ [mel.inputNames[0]]: new ort.Tensor('float32', x, [n, x.length / n]) }))[mel.outputNames[0]].data, f = new Float32Array(r.length); for (let i = 0; i < f.length; i++) f[i] = r[i] / 10 + 2; return f; };
const embDi = async (x, n) => (await emb.run({ [emb.inputNames[0]]: new ort.Tensor('float32', x, [n, 76, 32, 1]) }))[emb.outputNames[0]].data;

/** Flusso in tempo reale: riceve pezzi di audio, restituisce una impronta ogni 80 ms. */
export async function flusso() {
  await pronti(); let coda = new Float32Array(CODA), resto = new Float32Array(0), m = new Float32Array(76 * 32);
  return async pcm => {
    const x = new Float32Array(resto.length + pcm.length); x.set(resto); x.set(pcm, resto.length); let i = 0; const r = [];
    for (; i + PASSO <= x.length; i += PASSO) {
      const y = new Float32Array(CODA + PASSO); y.set(coda); y.set(x.subarray(i, i + PASSO), CODA); coda = y.slice(PASSO); const f = await melDi(y, 1); // 8 righe nuove
      m.copyWithin(0, 256); m.set(f.subarray(f.length - 256), 76 * 32 - 256); r.push(Float32Array.from(await embDi(m, 1)));
    }
    resto = x.slice(i); return r;
  };
}
/** Le stesse impronte del flusso, ma calcolate a gruppi: l'addestramento deve vedere ciò che vedrà l'ascolto. */
export async function impronte(pcm, dal = 0) {
  await pronti(); const n = Math.floor(pcm.length / PASSO), M = new Float32Array((76 + n * 8) * 32), B = 128, out = new Float32Array(n * DIM);
  // Un pezzo per volta: il modello regola il volume sul gruppo intero, e a gruppi il silenzio uscirebbe diverso da come lo sente l'ascolto.
  for (let a = Math.max(0, dal - 10); a < n; a++) { const x = new Float32Array(CODA + PASSO), da = a * PASSO - CODA, s = Math.max(0, -da); x.set(pcm.subarray(da + s, da + CODA + PASSO), s); const f = await melDi(x, 1); M.set(f.subarray(f.length - 256), (76 + a * 8) * 32); }
  for (let a = dal; a < n; a += B) { const k = Math.min(B, n - a), x = new Float32Array(k * 76 * 32); for (let j = 0; j < k; j++) { const da = (a + j + 1) * 8 * 32; x.set(M.subarray(da, da + 76 * 32), j * 76 * 32); } out.set(await embDi(x, k), a * DIM); }
  return out;
}

/* ---------- preparazione dell'audio ---------- */
export const daPcm = b => { const n = b.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = b.readInt16LE(i * 2); return f; };
/** Taglia il silenzio attorno alla frase; null se non c'è voce sufficiente. */
export function isola(x) {
  const q = 320, e = []; for (let i = 0; i + q <= x.length; i += q) { let s = 0; for (let k = i; k < i + q; k++) s += x[k] * x[k]; e.push(Math.sqrt(s / q)); }
  const o = [...e].sort((a, b) => a - b), fondo = o[Math.floor(o.length * 0.15)] || 0, picco = o[Math.floor(o.length * 0.97)] || 0, s = Math.max(fondo * 2.2, picco * 0.1, 60); if (picco < 250 || picco < fondo * 3) return null;
  const su = e.map(v => v > s); let a = su.findIndex((v, i) => v && su[i + 1]), z = su.findLastIndex((v, i) => v && su[i - 1]); if (a < 0 || z - a < 15) return null;
  a = Math.max(0, a - 3); z = Math.min(e.length, z + 4); if ((z - a) * q > 16000 * 2.4) return null; return x.slice(a * q, z * q);
}
const veloce = (x, v) => { const n = Math.floor(x.length / v), y = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * v, k = Math.floor(p); y[i] = x[k] + ((x[k + 1] ?? x[k]) - x[k]) * (p - k); } return y; };
const picco = x => { let m = 1; for (const v of x) if (Math.abs(v) > m) m = Math.abs(v); return m; };
function caso(seme) { let s = seme >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Monta una scena: ciò che c'era prima, la frase con piccole variazioni, un po' di coda, rumore di fondo. */
function scena(r, frase, sfondo, coda) {
  const y = veloce(frase, 0.88 + r() * 0.26), g = (2500 + r() * 17000) / picco(y), prima = 24000 + Math.floor(r() * 4000), x = new Float32Array(prima + y.length + coda), rum = 10 ** (r() * 2.1) * 1.2; let rosa = 0;
  if (sfondo && r() < 0.5) { const da = Math.floor(r() * Math.max(1, sfondo.length - x.length)), v = 0.35 + r() * 0.5, fine = prima - 1600 - Math.floor(r() * 5000); for (let i = 0; i < fine; i++) x[i] = (sfondo[da + i] || 0) * v; if (r() < 0.4) for (let i = fine; i < x.length; i++) x[i] = (sfondo[da + i] || 0) * v * 0.12; }
  const eco = r() < 0.4 ? 800 + Math.floor(r() * 1600) : 0; for (let i = 0; i < y.length; i++) { x[prima + i] += y[i] * g; if (eco && prima + i + eco < x.length) x[prima + i + eco] += y[i] * g * 0.22; }
  for (let i = 0; i < x.length; i++) { rosa = 0.96 * rosa + (r() - 0.5) * 0.5; x[i] = Math.max(-32768, Math.min(32767, x[i] + (rosa * 2 + (r() - 0.5)) * rum)); } return { x, fine: prima + y.length };
}

/* ---------- rete ---------- */
const sig = v => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, v))));
export function punteggio(m, X, da = 0) { const { W, b, v } = m; let z = m.c; for (let h = 0, o = 0; h < NASCOSTI; h++, o += N) { let s = b[h]; for (let i = 0; i < N; i += 4) s += W[o + i] * X[da + i] + W[o + i + 1] * X[da + i + 1] + W[o + i + 2] * X[da + i + 2] + W[o + i + 3] * X[da + i + 3]; if (s > 0) z += v[h] * s; } return sig(z); }
/** Media e scala entrano nei pesi: in ascolto resta un solo prodotto per impronta. */
function fondi(m) { const W = new Float32Array(m.W.length), b = m.b.slice(); for (let h = 0; h < NASCOSTI; h++) for (let i = 0; i < N; i++) { const w = m.W[h * N + i] * m.scala[i % DIM]; W[h * N + i] = w; b[h] -= w * m.media[i % DIM]; } return { W, b, v: m.v.slice(), c: m.c }; }
function rete(r, media, scala) { const f = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = (r() + r() + r() - 1.5) * 0.045; return a; }; return { W: f(N * NASCOSTI), b: new Float32Array(NASCOSTI).fill(0.05), v: f(NASCOSTI).map(x => x * 6), c: 0, media, scala }; }
/** Adam a mini gruppi, metà positivi e metà negativi: così le poche registrazioni pesano quanto ore di parlato. */
function allena(m, pos, neg, giri, r, passo = 0.0012) {
  const mo = {}, g = {}; for (const k of ['W', 'b', 'v']) { g[k] = new Float32Array(m[k].length); mo[k] = [new Float32Array(m[k].length), new Float32Array(m[k].length)]; } const mc = [0, 0], G = 32, x = new Float32Array(N), a = new Float32Array(NASCOSTI);
  for (let t = 1; t <= giri; t++) {
    let gc = 0; for (const k in g) g[k].fill(0);
    for (let j = 0; j < G; j++) {
      const y = j % 2, F = y ? pos : neg, p = F[Math.floor(r() * F.length)]; for (let f = 0, i = 0; f < FIN; f++) { const via = r() < 0.04; for (let d = 0; d < DIM; d++, i++) x[i] = via ? 0 : (p.X[p.da + i] - m.media[d]) * m.scala[d]; }
      let z = m.c; for (let h = 0; h < NASCOSTI; h++) { let s = m.b[h]; const o = h * N; for (let i = 0; i < N; i++) s += m.W[o + i] * x[i]; a[h] = s > 0 ? s : 0; z += m.v[h] * a[h]; }
      const e = (sig(z) - (y ? 0.98 : 0.01)) / G; gc += e; for (let h = 0; h < NASCOSTI; h++) if (a[h] > 0) { g.v[h] += e * a[h]; const d = e * m.v[h]; g.b[h] += d; const o = h * N; for (let i = 0; i < N; i++) g.W[o + i] += d * x[i]; }
    }
    const lr = passo * (t < 40 ? t / 40 : 1 - 0.8 * t / giri), c1 = 1 - 0.9 ** t, c2 = 1 - 0.999 ** t;
    for (const k in g) { const P = m[k], q = g[k], [A, B] = mo[k], dec = k === 'W' ? 1 - lr * 0.02 : 1; for (let i = 0; i < P.length; i++) { A[i] = 0.9 * A[i] + 0.1 * q[i]; B[i] = 0.999 * B[i] + 0.001 * q[i] * q[i]; P[i] = P[i] * dec - lr * (A[i] / c1) / (Math.sqrt(B[i] / c2) + 1e-8); } }
    mc[0] = 0.9 * mc[0] + 0.1 * gc; mc[1] = 0.999 * mc[1] + 0.001 * gc * gc; m.c -= lr * (mc[0] / c1) / (Math.sqrt(mc[1] / c2) + 1e-8);
  }
}
export const banca = () => { const b = fs.readFileSync(D + 'parlato.bin'), s = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 4))[0], x = new Int8Array(b.buffer, b.byteOffset + 4, b.length - 4), f = new Float32Array(x.length); for (let i = 0; i < f.length; i++) f[i] = x[i] * s; return f; };

/** @param {Buffer[]} registrazioni la frase, detta più volte  @param {Buffer} lettura parlato normale dell'utente */
export const tempi = {};
export async function addestra(registrazioni, lettura, avanza = () => {}) {
  const r = caso(7), frasi = registrazioni.map(b => isola(daPcm(b))).filter(Boolean); if (frasi.length < 4) throw new Error(Tr`Ho sentito bene solo ${frasi.length} registrazioni su ${registrazioni.length}: riprova in un posto più silenzioso`);
  const med = frasi.map(f => f.length).sort((a, b) => a - b)[frasi.length >> 1]; if (med < 16000 * 0.45) throw new Error(Tr('La frase è troppo corta: scatterebbe di continuo. Usane una di almeno tre sillabe.'));
  const sfondo = lettura?.length > 32000 ? daPcm(lettura) : null, B = banca(), pos = [], neg = [], fin = (X, i) => ({ X, da: (i - FIN) * DIM });
  avanza(0.05); const PER = Math.ceil(220 / frasi.length);
  for (const [k, f] of frasi.entries()) {
    for (let n = 0; n < PER; n++) { const { x, fine } = scena(r, f, sfondo, 6400), q = Math.ceil(fine / PASSO), X = await impronte(x, Math.max(0, q - FIN)); for (let i = q; i <= Math.min(q + 3, X.length / DIM); i++) if (i >= FIN) pos.push(fin(X, i)); }
    // Stessa voce, frase sbagliata: metà frase, sillabe scambiate, frase al contrario. Insegna a riconoscere le parole e non solo chi parla.
    const t = f.length / 3 | 0, pezzi = [f.subarray(0, t), f.subarray(t, 2 * t), f.subarray(2 * t)], unisci = l => { const y = new Float32Array(l.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of l) { y.set(p, o); o += p.length; } return y; };
    for (const y of [f.slice(0, f.length * 0.55), f.slice(f.length * 0.5), unisci([pezzi[2], pezzi[0], pezzi[1]]), unisci([pezzi[1], pezzi[2], pezzi[0]]), unisci([pezzi[1], pezzi[0], pezzi[2]]), f.slice().reverse()]) for (let n = 0; n < 5; n++) { const { x } = scena(r, y, sfondo, 6400), da = Math.max(0, Math.floor(x.length / PASSO) - FIN - 11), X = await impronte(x, da); for (let i = da + FIN; i <= X.length / DIM; i++) neg.push(fin(X, i)); }
    avanza(0.05 + 0.6 * (k + 1) / frasi.length);
  }
  if (sfondo) for (const g of [1, 0.4]) { const X = await impronte(sfondo.map(v => v * g)); for (let i = FIN; i <= X.length / DIM; i++) neg.push(fin(X, i)); }
  const nB = B.length / DIM, taglio = Math.floor(nB * 0.8); for (let i = FIN; i < taglio; i += 5) neg.push(fin(B, i));
  { const z = new Float32Array(16000 * 8); for (const g of [0, 30, 300]) { for (let i = 0; i < z.length; i++) z[i] = (r() - 0.5) * g; const X = await impronte(z); for (let i = FIN; i <= X.length / DIM; i++) neg.push(fin(X, i)); } }
  tempi.impronte = performance.now(); const media = new Float32Array(DIM), v2 = new Float32Array(DIM); for (let i = 0; i < B.length; i++) media[i % DIM] += B[i]; for (let i = 0; i < DIM; i++) media[i] /= nB; for (let i = 0; i < B.length; i++) v2[i % DIM] += (B[i] - media[i % DIM]) ** 2; const scala = v2.map(v => 1 / Math.sqrt(v / nB + 1e-6));
  const m = rete(r, media, scala); allena(m, pos, neg, 700, r); avanza(0.75);
  // Altri giri sugli esempi contrari che ingannano di più: sono questi a decidere quanti falsi allarmi avrai.
  const base = neg.length; for (let giro = 0; giro < 3; giro++) {
    const f = fondi(m), duri = []; for (let i = FIN; i < taglio; i++) { const p = punteggio(f, B, (i - FIN) * DIM); if (p > 0.02) duri.push([p, fin(B, i)]); } for (let i = 0; i < base; i++) { const p = punteggio(f, neg[i].X, neg[i].da); if (p > 0.08) duri.push([p, neg[i]]); }
    duri.sort((a, b) => b[0] - a[0]); const scelti = duri.slice(0, 500).map(x => x[1]); neg.length = base; if (scelti.length) for (let k = 0; k < Math.min(30, Math.ceil(base / scelti.length)); k++) neg.push(...scelti);
    allena(m, pos, neg, 350, r, 0.0008); avanza(0.8 + giro * 0.06);
  }
  const pronto = fondi(m);
  let falsi = 0, ult = -99; for (let i = taglio + FIN; i <= nB; i++) if (punteggio(pronto, B, (i - FIN) * DIM) > 0.7 && i - ult > 25) { falsi++; ult = i; }
  const sicure = pos.filter((_, i) => i % 4 === 1).map(p => punteggio(pronto, p.X, p.da)), quota = sicure.filter(p => p > 0.7).length / sicure.length; avanza(1);
  return { modello: pronto, registrazioni: frasi.length, durata: med / 16000, riconosciute: quota, falsiAllOra: falsi / ((nB - taglio) * 0.08 / 3600) };
}
const CAMPI = [['W', N * NASCOSTI], ['b', NASCOSTI], ['v', NASCOSTI]];
export function impacchetta(m) { const f = new Float32Array(CAMPI.reduce((s, [, n]) => s + n, 1)); f[0] = m.c; let o = 1; for (const [k, n] of CAMPI) { f.set(m[k], o); o += n; } return Buffer.from(f.buffer); }
export function spacchetta(b) { const f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), m = { c: f[0] }; let o = 1; for (const [k, n] of CAMPI) { m[k] = f.slice(o, o += n); } if (o !== f.length) throw new Error(Tr('Modello della parola di attivazione non valido')); return m; }

/** Ascolto continuo con più frasi insieme. Servono due finestre di fila sopra la soglia. */
export async function ascolta(modelli, soglia = 0.5) {
  const f = await flusso(), X = new Float32Array(N); let viste = 0, zitto = 0; const prima = {};
  return async pcm => { let esito = null; for (const e of await f(pcm)) { X.copyWithin(0, DIM); X.set(e, N - DIM); viste++; if (zitto > 0) { zitto--; continue; } if (viste < FIN) continue; for (const [id, m] of Object.entries(modelli)) { const p = punteggio(m, X); if (p > soglia && prima[id] > soglia * 0.8) { esito = { id, sicurezza: p }; zitto = 19; for (const k in prima) prima[k] = 0; break; } prima[id] = p; } } return esito; };
}
