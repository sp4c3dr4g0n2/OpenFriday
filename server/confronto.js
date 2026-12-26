// Ritrova un ritaglio dentro una schermata: se nulla si è spostato, non serve disturbare il modello visivo.
import { WIN } from './casa.js'; import { corri } from './windows/comandi.js';
import { Tr } from './lingua.js';
import { spawn } from 'node:child_process';
const passa = (args, dati) => WIN ? corri('ffmpeg', args, { ingresso: dati }).then(r => { if (!r.ok) throw new Error(Tr('Immagine illeggibile: ') + r.err.slice(0, 200)); return r.out; }) : new Promise((ok, no) => { const c = spawn('ffmpeg', ['-v', 'error', ...args]), l = []; let e = ''; c.stdout.on('data', d => l.push(d)); c.stderr.on('data', d => e += d); c.on('error', no); c.on('close', k => k ? no(new Error(Tr('Immagine illeggibile: ') + e.slice(0, 200))) : ok(Buffer.concat(l))); c.stdin.on('error', () => {}); c.stdin.end(dati); });
export const grigio = (jpeg, w, h) => passa(['-i', 'pipe:0', '-vf', `scale=${w}:${h}:flags=area,format=gray`, '-f', 'rawvideo', 'pipe:1'], jpeg);
/** Ritaglio in JPEG intorno a un punto, senza uscire dai bordi. Restituisce anche dove cade il punto nel ritaglio. */
export async function ritaglio(jpeg, W, H, x, y, w = 200, h = 80) { w = Math.min(w, W); h = Math.min(h, H); const a = Math.round(Math.max(0, Math.min(W - w, x - w / 2))), b = Math.round(Math.max(0, Math.min(H - h, y - h / 2))); return { data: (await passa(['-i', 'pipe:0', '-vf', `crop=${w}:${h}:${a}:${b}`, '-q:v', '2', '-f', 'mjpeg', 'pipe:1'], jpeg)).toString('base64'), w, h, dx: Math.round(x - a), dy: Math.round(y - b) }; }
function riduci(g, w, h, k) { const W = Math.floor(w / k), H = Math.floor(h / k), r = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += g[(y * k + j) * w + x * k + i]; r[y * W + x] = s / k / k; } return { d: r, w: W, h: H }; }
function preparato(m) { let s = 0; for (const v of m.d) s += v; const u = s / m.d.length; let q = 0; const z = Float32Array.from(m.d, v => { const k = v - u; q += k * k; return k; }); return { ...m, z, norma: Math.sqrt(q) }; }
/** Correlazione normalizzata: 1 = identico, anche se la luminosità è cambiata. */
function voto(I, M, x, y) { let s = 0, q = 0, c = 0; const n = M.w * M.h; for (let j = 0; j < M.h; j++) { let a = (y + j) * I.w + x, b = j * M.w; for (let i = 0; i < M.w; i++, a++, b++) { const v = I.d[a]; s += v; q += v * v; c += v * M.z[b]; } } const d = Math.sqrt(Math.max(0, q - s * s / n)); return d < 1e-3 || M.norma < 1e-3 ? 0 : c / (d * M.norma); }
const cercaIn = (I, M, x0, x1, y0, y1, p = 1) => { let m = { v: -1, x: 0, y: 0 }; for (let y = Math.max(0, y0); y <= Math.min(I.h - M.h, y1); y += p) for (let x = Math.max(0, x0); x <= Math.min(I.w - M.w, x1); x += p) { const v = voto(I, M, x, y); if (v > m.v) m = { v, x, y }; } return m; };
/** img e mod: { d (grigi), w, h }. vicino: angolo del ritaglio dove si trovava la prima volta. */
export function trova(img, mod, vicino) {
  const varia = preparato({ d: Float32Array.from(mod.d), w: mod.w, h: mod.h }); if (varia.norma / Math.sqrt(mod.w * mod.h) < 4) return null; // una zona uniforme somiglia a tutto
  const I = { d: img.d, w: img.w, h: img.h }; if (vicino) { const m = cercaIn(I, varia, vicino.x - 6, vicino.x + 6, vicino.y - 6, vicino.y + 6); if (m.v > 0.93) return { ...m, fermo: true }; }
  // Quattro sfasamenti del ritaglio: senza, il testo sottile a metà tra due blocchi non si riconosce più.
  const k = 4, pi = riduci(img.d, img.w, img.h, k); let c = []; for (const oy of [0, 2]) for (const ox of [0, 2]) { const w = mod.w - ox, h = mod.h - oy, g = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = mod.d[(y + oy) * mod.w + x + ox]; const pm = preparato(riduci(g, w, h, k)); for (let y = 0; y <= pi.h - pm.h; y++) for (let x = 0; x <= pi.w - pm.w; x++) { const v = voto(pi, pm, x, y); if (v > 0.6) c.push({ v, x: x - ox / k, y: y - oy / k }); } }
  c.sort((a, b) => b.v - a.v); const s = []; for (const x of c) { if (s.length >= 5) break; if (!s.some(y => Math.abs(y.x - x.x) < 4 && Math.abs(y.y - x.y) < 4)) s.push(x); }
  const f = s.map(x => cercaIn(I, varia, x.x * k - 3, x.x * k + 3, x.y * k - 3, x.y * k + 3)).sort((a, b) => b.v - a.v); if (!f[0] || f[0].v < 0.9) return null;
  return f[1] && f[1].v > f[0].v - 0.02 && Math.hypot(f[1].x - f[0].x, f[1].y - f[0].y) > 8 ? { ...f[0], ambiguo: true } : f[0];
}
