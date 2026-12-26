// Markdown → struttura. Serve a chi scrive documenti: Word, PDF, fogli e presentazioni partono tutti da qui.
/** I pezzi di una riga: { t, b, i, c, s, u } (testo, grassetto, corsivo, codice, barrato, indirizzo) oppure { img, alt }. */
export function inRiga(x, st = {}) {
  const r = [], metti = (t, k = {}) => { if (!t) return; const n = { ...st, ...k, t }, u = r.at(-1); if (u && !u.img && ['b', 'i', 'c', 's', 'u'].every(q => u[q] === n[q])) u.t += t; else r.push(n); }; let i = 0; x = String(x ?? '');
  while (i < x.length) {
    const q = x.slice(i); let m;
    if (m = q.match(/^\\([\\`*_{}[\]()#+\-.!|~>])/)) { metti(m[1]); i += 2; continue; }
    if (m = q.match(/^(`+)([\s\S]*?[^`])\1(?!`)/)) { metti(m[2].trim(), { c: true }); i += m[0].length; continue; }
    if (m = q.match(/^!\[([^\]]*)\]\(\s*<?([^)>]+?)>?(?:\s+"[^"]*")?\s*\)/)) { r.push({ img: m[2], alt: m[1] }); i += m[0].length; continue; }
    if (m = q.match(/^\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/)) { r.push(...inRiga(m[1], { ...st, u: m[2] })); i += m[0].length; continue; }
    if (m = q.match(/^<(https?:\/\/[^>\s]+|[^@>\s]+@[^>\s]+)>/)) { metti(m[1], { u: /^http/.test(m[1]) ? m[1] : 'mailto:' + m[1] }); i += m[0].length; continue; }
    if (!st.u && (m = q.match(/^https?:\/\/[^\s<>"'|]+[^\s<>"'|.,;:!?)\]]/))) { metti(m[0], { u: m[0] }); i += m[0].length; continue; }
    if (m = q.match(/^(\*\*\*|___)(?=\S)([\s\S]*?\S)\1/)) { r.push(...inRiga(m[2], { ...st, b: true, i: true })); i += m[0].length; continue; }
    if (m = q.match(/^(\*\*|__)(?=\S)([\s\S]*?\S)\1(?!\*)/)) { r.push(...inRiga(m[2], { ...st, b: true })); i += m[0].length; continue; }
    if (m = q.match(/^~~(?=\S)([\s\S]*?\S)~~/)) { r.push(...inRiga(m[1], { ...st, s: true })); i += m[0].length; continue; }
    if ((!/\d/.test(x[i - 1] || '') && (m = q.match(/^\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/))) || (!/\w/.test(x[i - 1] || '') && (m = q.match(/^_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/)))) { r.push(...inRiga(m[1], { ...st, i: true })); i += m[0].length; continue; }
    if (m = q.match(/^<br\s*\/?>/i)) { metti('\n'); i += m[0].length; continue; }
    if (m = q.match(/^<\/?(?:b|i|u|em|strong|span|sub|sup|mark|small)\b[^>]*>/i)) { i += m[0].length; continue; }
    if (m = q.match(/^&(amp|lt|gt|quot|nbsp|#39);/)) { metti({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', '#39': "'" }[m[1]]); i += m[0].length; continue; }
    metti(x[i++]);
  }
  return r;
}
export const piano = l => l.map(x => x.img ? x.alt : x.t).join('');
const celle = r => { const l = []; let c = '', cod = false; r = r.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, ''); for (let i = 0; i < r.length; i++) { if (r[i] === '`') cod = !cod; if (r[i] === '\\' && r[i + 1] === '|') { c += '|'; i++; } else if (r[i] === '|' && !cod) { l.push(c.trim()); c = ''; } else c += r[i]; } l.push(c.trim()); return l; };
const SEPARA = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/, VOCE = /^(\s*)([-*+•]|\d{1,4}[.)])\s+(.*)$/, FILO = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
/** Blocchi: h (n, in), p (in), lista (voci: { ord, liv, in, fatto }), tab (testa, righe, lati), cod (testo, lingua), cita (blocchi), filo, img (src, alt). */
/** Una riga corta che va a capo è voluta (un indirizzo, una firma, "Data: …"); una lunga è solo testo spezzato. */
export function blocchi(testo) {
  const R = String(testo ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), l = []; let par = [];
  const chiudi = () => { if (!par.length) return; const t = par.map((r, i) => i < par.length - 1 ? (/(?: {2,}|\\)$/.test(r) || r.trim().length < 60 ? r.replace(/(?: +|\\)$/, '') + '<br>' : r.trimEnd() + ' ') : r.trim()).join(''), x = inRiga(t); par = []; if (x.length === 1 && x[0].img) l.push({ k: 'img', src: x[0].img, alt: x[0].alt }); else l.push({ k: 'p', in: x }); };
  for (let i = 0; i < R.length; i++) {
    const r = R[i]; let m;
    if (m = r.match(/^\s{0,3}(`{3,}|~{3,})\s*([\w+#.-]*)/)) { chiudi(); const c = []; while (++i < R.length && !new RegExp(`^\\s{0,3}${m[1][0]}{${m[1].length},}\\s*$`).test(R[i])) c.push(R[i]); l.push({ k: 'cod', lingua: m[2], testo: c.join('\n') }); continue; }
    if (!r.trim()) { chiudi(); continue; }
    if (m = r.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/)) { chiudi(); l.push({ k: 'h', n: m[1].length, in: inRiga(m[2]) }); continue; }
    if (par.length === 1 && /^\s{0,3}(=+|-{3,})\s*$/.test(r)) { const n = r.includes('=') ? 1 : 2; l.push({ k: 'h', n, in: inRiga(par[0].trim()) }); par = []; continue; }
    if (FILO.test(r)) { chiudi(); l.push({ k: 'filo' }); continue; }
    if (r.includes('|') && SEPARA.test(R[i + 1] || '') && R[i + 1].includes('-')) {
      chiudi(); const testa = celle(r), lati = celle(R[i + 1]).map(c => /^:.*:$/.test(c) ? 'center' : /:$/.test(c) ? 'right' : 'left'), righe = []; i++; while (i + 1 < R.length && R[i + 1].includes('|') && R[i + 1].trim()) { const c = celle(R[++i]); righe.push(testa.map((_, k) => c[k] ?? '')); } l.push({ k: 'tab', testa, righe, lati: testa.map((_, k) => lati[k] || 'left') }); continue;
    }
    if (/^\s{0,3}>/.test(r)) { chiudi(); const c = [r]; while (i + 1 < R.length && R[i + 1].trim() && (/^\s{0,3}>/.test(R[i + 1]) || !/^\s{0,3}(#|[-*+]\s|\d+[.)]\s|```)/.test(R[i + 1]))) c.push(R[++i]); l.push({ k: 'cita', blocchi: blocchi(c.map(x => x.replace(/^\s{0,3}>\s?/, '')).join('\n')) }); continue; }
    if (m = r.match(VOCE)) {
      chiudi(); const voci = [], rientri = []; i--;
      while (i + 1 < R.length) {
        const q = R[i + 1], v = q.match(VOCE); if (v && !FILO.test(q)) { const s = v[1].length; while (rientri.length && s < rientri.at(-1)) rientri.pop(); if (!rientri.length || s > rientri.at(-1) + 1) rientri.push(s); const f = v[3].match(/^\[([ xX])\]\s+(.*)$/); voci.push({ ord: /\d/.test(v[2]), da: parseInt(v[2]) || undefined, liv: Math.min(5, rientri.length - 1), fatto: f ? f[1] !== ' ' : undefined, x: f ? f[2] : v[3] }); i++; continue; }
        if (q.trim() && /^\s{2,}/.test(q) && voci.length) { voci.at(-1).x += ' ' + q.trim(); i++; continue; } if (!q.trim() && (R[i + 2] || '').match(VOCE)) { i++; continue; } break;
      }
      l.push({ k: 'lista', voci: voci.map(({ x, ...v }) => ({ ...v, in: inRiga(x) })) }); continue;
    }
    par.push(r);
  }
  chiudi(); return l;
}
