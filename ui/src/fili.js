// I fili della plancia: collegano il nucleo, sul monitor centrale, ai riquadri dei monitor ai lati e passano da uno schermo all'altro.
// Restano spenti finché non succede niente: si accendono quando l'agente usa davvero quella parte del PC o della giornata.
const VEL = 2.6; // pixel al millisecondo
export function fili({ zona, lato, centro }) {
  const tela = document.querySelector('#fili'), c = tela.getContext('2d'), radio = new BroadcastChannel('plancia'), stile = getComputedStyle(document.documentElement), col = n => stile.getPropertyValue(n).trim() || '#888';
  let W = 0, H = 0, percorsi = new Map(), vicino = 0, impulsi = [], accese = new Map(), moto = false; const porte = { sx: {}, dx: {} };
  const lungo = p => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  /** Nel monitor laterale ogni filo corre nello spazio sopra la riga di riquadri e scende sul suo. */
  function misuraLato() {
    percorsi.clear(); const righe = new Map(); for (const e of document.querySelectorAll('[data-porta]')) { if (!e.offsetWidth) continue; const r = e.getBoundingClientRect(), k = Math.round(r.top / 8); (righe.get(k) || righe.set(k, []).get(k)).push({ n: e.dataset.porta, r }); }
    for (const l of righe.values()) { l.sort((a, b) => lato === 'sx' ? a.r.left - b.r.left : b.r.right - a.r.right); l.forEach(({ n, r }, i) => { const y = Math.round(r.top - 14 + i * 4) + 0.5, x = Math.round(r.left + 22) + 0.5; percorsi.set(n, [[lato === 'sx' ? W : 0, y], [x, y], [x, r.top]]); }); }
    radio.postMessage({ t: 'porte', lato, porte: Object.fromEntries([...percorsi].map(([n, p]) => [n, { y: p[0][1] / H, l: lungo(p) }])) });
  }
  /** Nel monitor centrale arrivano dal bordo alla stessa altezza e piegano a 45 gradi verso l'anello. */
  function misuraCentro() {
    percorsi.clear(); const m = centro?.(); if (!m) return; for (const L of ['sx', 'dx']) { const l = Object.entries(porte[L]).sort((a, b) => a[1].y - b[1].y); l.forEach(([n, p], i) => {
      const y = Math.round(p.y * H) + 0.5, a = (l.length > 1 ? i / (l.length - 1) - 0.5 : 0) * 1.5, s = L === 'sx' ? -1 : 1, xt = m.x + s * Math.cos(a) * m.r, yt = m.y + Math.sin(a) * m.r, piega = Math.abs(yt - y), xk = xt + s * (30 + piega); percorsi.set(n, [[L === 'sx' ? 0 : W, y], ...(s * (xk - (L === 'sx' ? 0 : W)) < 0 ? [[xk, y], [xt + s * 30, yt]] : [[xt + s * 30, yt]]), [xt, yt]]); }); }
  }
  function misura() { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; tela.width = W * d; tela.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); zona === 'ponte' ? misuraCentro() : misuraLato(); disegna(performance.now()); }
  const visibili = () => zona === 'ponte' ? percorsi.size > 0 : vicino > 0;
  const tratto = p => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); };
  function punto(p, s) { for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l) return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * s / l, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * s / l]; s -= l; } return p.at(-1); }
  function disegna() {
    c.clearRect(0, 0, W, H); if (!visibili()) return; const ora = Date.now(), ac = col('--ac'), arg = col('--arg'); c.lineJoin = 'round';
    for (const [n, p] of percorsi) { const f = accese.get(n) || 0; tratto(p); c.strokeStyle = arg; c.globalAlpha = 0.22; c.lineWidth = 1; c.stroke(); if (f > 0) { tratto(p); c.strokeStyle = ac; c.globalAlpha = 0.55; c.lineWidth = 1.5; c.stroke(); } const [x, y] = p.at(-1); c.globalAlpha = f > 0 ? 1 : 0.4; c.fillStyle = f > 0 ? ac : arg; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
    impulsi = impulsi.filter(i => ora - i.t < i.l / VEL + 260); for (const i of impulsi) { const p = percorsi.get(i.n); if (!p || ora < i.t) continue; const s = (ora - i.t) * VEL, avanti = (zona === 'ponte') === !!i.dentro; // `dentro`: verso il nucleo
      for (let k = 0; k < 16; k++) { const a = s - k * 11; if (a < 0 || a > i.l) continue; const [x, y] = punto(p, avanti ? a : i.l - a); c.globalAlpha = (1 - k / 16) ** 1.6; c.fillStyle = k < 2 ? '#fff' : i.male ? '#ff7a6e' : ac; c.beginPath(); c.arc(x, y, k ? 2.6 : 3.6, 0, 7); c.fill(); } }
    c.globalAlpha = 1;
  }
  const giro = () => { disegna(); if (impulsi.length) requestAnimationFrame(giro); else moto = false; }, parti = () => { if (!moto) { moto = true; requestAnimationFrame(giro); } };
  const presa = (n, si) => { for (const e of document.querySelectorAll(`[data-porta="${n}"]`)) e.classList.toggle('in-uso', si); };
  function ricevi({ data: d }) {
    if (d.t === 'porte' && zona === 'ponte') { porte[d.lato] = d.porte; misuraCentro(); disegna(); radio.postMessage({ t: 'ponte' }); } if (d.t === 'chi' && zona !== 'ponte' && lato) { vicino = 1; misuraLato(); disegna(); } if (d.t === 'ponte' && zona !== 'ponte' && !vicino) { vicino = 1; disegna(); }
    if (d.t === 'via' && zona !== 'ponte') { vicino = 0; accese.clear(); disegna(); } if (d.t === 'tolto' && zona === 'ponte') { porte[d.lato] = {}; misuraCentro(); disegna(); }
    if (d.t === 'impulso' && zona !== 'ponte' && percorsi.has(d.n)) { impulsi.push({ n: d.n, t: d.t0, l: lungo(percorsi.get(d.n)), dentro: d.dentro, male: d.male }); parti(); if (!d.dentro) setTimeout(() => { presa(d.n, true); setTimeout(() => accese.get(d.n) || presa(d.n, false), 900); }, Math.max(0, d.t0 + lungo(percorsi.get(d.n)) / VEL - Date.now())); }
    if (d.t === 'accesa' && zona !== 'ponte') { accese.set(d.n, d.quante); presa(d.n, d.quante > 0); disegna(); }
    if (d.t === 'altro') dispatchEvent(new CustomEvent('plancia', { detail: d.d }));
  }
  radio.onmessage = ricevi; addEventListener('resize', misura); addEventListener('pagehide', () => radio.postMessage(zona === 'ponte' ? { t: 'via' } : { t: 'tolto', lato }));
  return {
    misura, /** Avvisa le altre finestre della plancia: per esempio che hai scelto un'ora sul ponte. */ di: d => radio.postMessage({ t: 'altro', d }), pronti() { misura(); if (zona === 'ponte') radio.postMessage({ t: 'chi' }); },
    impulso(n, { dentro = false, male = false } = {}) { const p = percorsi.get(n), q = porte.sx[n] || porte.dx[n]; if (!p || !q) return; const l = lungo(p), ora = Date.now(); impulsi.push({ n, t: dentro ? ora + q.l / VEL : ora, l, dentro, male }); radio.postMessage({ t: 'impulso', n, t0: dentro ? ora : ora + l / VEL, dentro, male }); parti(); },
    usa(n, si) { const k = Math.max(0, (accese.get(n) || 0) + (si ? 1 : -1)); accese.set(n, k); radio.postMessage({ t: 'accesa', n, quante: k }); disegna(); }, spegni() { for (const n of accese.keys()) { accese.set(n, 0); radio.postMessage({ t: 'accesa', n, quante: 0 }); } disegna(); },
  };
}
