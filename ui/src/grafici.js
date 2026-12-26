// Grafici della plancia: una misura nel tempo per volta, disegnata su una tela. Passandoci sopra si legge il valore di quel momento.
import { Tr, LOC } from './lingua.js';
import { h } from './dom.js';
const stile = getComputedStyle(document.documentElement), colore = n => stile.getPropertyValue(n).trim() || '#888';
const rgba = (c, a) => c[0] === '#' ? `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join()},${a})` : c, ora = t => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }), oraS = t => new Date(t).toLocaleTimeString(LOC);
/** `serie`: [{ chiave, nome, tinta: '--ac' }]. `max` numero oppure funzione dei valori visibili; `scrivi` trasforma un valore in testo. */
export function grafico({ nome, serie, max = 100, scrivi = String, passi = 2 }) {
  const valore = h('b.valore', {}, '–'), sotto = h('span.sotto'), tela = h('canvas', { role: 'img', tabIndex: 0 }), dice = h('div.dice', { hidden: true }), quadro = h('div.quadro', {}, tela, dice), chiavi = serie.length > 1 && h('div.chiavi', {}, serie.map(s => h('span', {}, h('i', { style: `background:var(${s.tinta})` }), s.nome)));
  const el = h('div.grafico', {}, h('div.cifra', {}, valore, sotto, chiavi), quadro); let dati = [], da = 0, a = 0, mira = null, sinistro = 46;
  function disegna() {
    const W = quadro.clientWidth, H = quadro.clientHeight, d = devicePixelRatio || 1; if (!W || !H) return; if (tela.width !== Math.round(W * d) || tela.height !== Math.round(H * d)) { tela.width = Math.round(W * d); tela.height = Math.round(H * d); }
    const c = tela.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const tutti = dati.flatMap(x => serie.map(s => x[s.chiave])).filter(v => v !== null && v !== undefined), M = typeof max === 'function' ? max(tutti) : max;
    c.font = '12px Int, sans-serif'; const L = Math.ceil(Math.max(28, c.measureText(scrivi(M, true)).width, c.measureText(scrivi(M / 2, true)).width)) + 14, D = W - 10, S = 9, F = H - 22, X = t => L + (t - da) / (a - da) * (D - L), Y = v => F - Math.min(1, v / M) * (F - S); sinistro = L; c.textBaseline = 'middle'; c.lineWidth = 1;
    for (let i = 0; i <= passi; i++) { const v = M * i / passi, y = Math.round(Y(v)) + 0.5; c.strokeStyle = rgba(colore('--arg'), i ? 0.09 : 0.24); c.beginPath(); c.moveTo(L, y); c.lineTo(D, y); c.stroke(); c.fillStyle = colore('--t2'); c.textAlign = 'right'; c.fillText(scrivi(v, true), L - 8, y); }
    c.textBaseline = 'alphabetic'; const lungo = a - da > 36e5; for (const [f, al] of [[0, 'left'], [0.5, 'center'], [1, 'right']]) { c.textAlign = al; c.fillText(f === 1 ? Tr('adesso') : lungo ? ora(da + (a - da) * f) : Tr`${Math.round((1 - f) * (a - da) / 60e3)} min fa`, L + (D - L) * f, H - 5); }
    for (const [i, s] of serie.entries()) {
      const col = colore(s.tinta), p = dati.filter(x => x.t >= da && x[s.chiave] !== null && x[s.chiave] !== undefined); if (!p.length) continue; const buco = (a - da) / 40; c.lineJoin = c.lineCap = 'round';
      // Dove il PC era spento la linea si interrompe: non si inventa quello che manca.
      const pezzi = []; for (const x of p) { const u = pezzi.at(-1); u && x.t - u.at(-1).t < buco ? u.push(x) : pezzi.push([x]); }
      for (const z of pezzi) { const via = () => { c.beginPath(); z.forEach((x, k) => c[k ? 'lineTo' : 'moveTo'](X(x.t), Y(x[s.chiave]))); }; if (!i && z.length > 1) { via(); c.lineTo(X(z.at(-1).t), F); c.lineTo(X(z[0].t), F); c.closePath(); c.fillStyle = rgba(col, 0.1); c.fill(); } via(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); }
      const u = p.at(-1); punto(c, X(u.t), Y(u[s.chiave]), col);
    }
    if (mira !== null && dati.length) {
      const t = da + (mira - L) / (D - L) * (a - da), x = dati.reduce((m, y) => Math.abs(y.t - t) < Math.abs(m.t - t) ? y : m); c.strokeStyle = rgba(colore('--arg'), 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(X(x.t), S); c.lineTo(X(x.t), F); c.stroke(); for (const s of serie) if (x[s.chiave] !== null && x[s.chiave] !== undefined) punto(c, X(x.t), Y(x[s.chiave]), colore(s.tinta));
      dice.hidden = false; dice.replaceChildren(h('small', {}, lungo ? ora(x.t) : oraS(x.t)), ...serie.map(s => h('span', {}, serie.length > 1 && s.nome + ' ', h('b', {}, x[s.chiave] === null || x[s.chiave] === undefined ? Tr('nessuna misura') : scrivi(x[s.chiave]))))); const w = dice.offsetWidth; dice.style.left = Math.max(L, Math.min(W - w, X(x.t) + (X(x.t) > W / 2 ? -w - 10 : 10))) + 'px';
    } else dice.hidden = true;
  }
  const punto = (c, x, y, col) => { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = colore('--bg') || '#05070a'; c.fill(); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = col; c.fill(); };
  tela.addEventListener('pointermove', e => { mira = e.offsetX; disegna(); }); for (const n of ['pointerleave', 'blur']) tela.addEventListener(n, () => { mira = null; disegna(); });
  tela.addEventListener('keydown', e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); mira = Math.max(sinistro, Math.min(quadro.clientWidth - 10, (mira ?? quadro.clientWidth) + (e.key === 'ArrowLeft' ? -12 : 12))); disegna(); }); new ResizeObserver(disegna).observe(quadro);
  return { el, disegna, aggiorna(d, { arco, testo, nota = '', grave = '' }) {
    dati = d; a = Date.now(); da = a - arco; valore.textContent = testo; sotto.textContent = nota; el.dataset.grave = grave; const v = d.map(x => x[serie[0].chiave]).filter(x => x !== null && x !== undefined); tela.setAttribute('aria-label', `${nome}: ${Tr('adesso')} ${testo}${nota ? ' ' + nota : ''}${v.length > 1 ? Tr`, minimo ${scrivi(Math.min(...v))}, massimo ${scrivi(Math.max(...v))} nel periodo mostrato` : ''}. ${Tr('Usa le frecce per leggere i valori.')}`); disegna();
  } };
}
/** Un intero diviso in parti, con la legenda sotto. */
export function parti(tot, l, scrivi) {
  const usato = l.reduce((s, x) => s + x.v, 0), barra = h('div.barra-parti', { role: 'img', 'aria-label': l.map(x => `${x.nome} ${scrivi(x.v)}`).join(', ') + Tr`, su ${scrivi(tot)}` }, l.filter(x => x.v / tot > 0.004).map(x => h('i', { style: `flex:${x.v / tot};background:${x.tinta}`, title: `${x.nome}: ${scrivi(x.v)}` })), usato < tot && h('i.libera', { style: `flex:${(tot - usato) / tot}` }));
  return h('div.intero', {}, barra, h('ul', {}, l.map(x => h('li', {}, h('i', { style: `background:${x.tinta}` }), h('span', { title: x.nome }, x.nome), h('b', {}, scrivi(x.v))))));
}
