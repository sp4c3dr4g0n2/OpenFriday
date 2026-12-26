import { Tr } from './lingua.js';
import { h } from './dom.js';
/** L'audio del PC sale, il microfono scende. A destra c'è adesso, a sinistra ciò che sta per essere dimenticato. */
export function onda(fermo = () => false) {
  const t = h('canvas.traccia', { role: 'img', 'aria-label': Tr('Audio in memoria: sopra quello del PC, sotto il microfono') }); let d = null, da = 0; const stile = getComputedStyle(document.documentElement);
  const disegna = () => { if (!t.isConnected) return; requestAnimationFrame(disegna); if (!d || document.hidden) return; const r = devicePixelRatio || 1, W = Math.round(t.clientWidth * r), H = Math.round(t.clientHeight * r); if (t.width !== W || t.height !== H) { t.width = W; t.height = H; } const c = t.getContext('2d'), n = d.pc.length, passo = W / n, sc = fermo() ? 0 : Math.min(1, (performance.now() - da) / 500) * passo, m = H / 2, ac = stile.getPropertyValue('--ac').trim() || '#3ea2ff', ar = stile.getPropertyValue('--t2').trim() || '#aab8c4'; c.clearRect(0, 0, W, H);
    for (let i = 0; i < n; i++) { const x = i * passo - sc + passo, vecchio = 0.25 + 0.75 * Math.min(1, i / n * 3), l = Math.max(1, passo * 0.62); c.globalAlpha = vecchio; c.fillStyle = ac; const a = Math.max(r, d.pc[i] * m * 0.92); c.fillRect(x, m - r - a, l, a); c.fillStyle = ar; const b = Math.max(r, d.mic[i] * m * 0.92); c.fillRect(x, m + r, l, b); } c.globalAlpha = 1; };
  return { t, dai(x) { if (!d) requestAnimationFrame(disegna); d = x; da = performance.now(); } };
}
