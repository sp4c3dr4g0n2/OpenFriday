// La disposizione della mappa: dove sta ogni pezzo, come si piegano i fili e dove si scrive ogni nome. Solo conti, niente schermo: così si prova da sola.
// È piana: le misure sono in punti dello schermo, dal centro del riquadro, con la y che scende.

/** Un numero fra 0 e 1 che dipende solo dal nome: lo stesso pezzo parte sempre dallo stesso posto. */
export function sorte(s, giro = 0) { let x = 2166136261 ^ giro * 40503; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); x = Math.imul(x ^ x >>> 15, 2246822507); x = Math.imul(x ^ x >>> 13, 3266489909); return ((x ^ x >>> 16) >>> 0) / 4294967296; }
export const CENTRO = 'coordinatore', chiave = (a, b) => a < b ? `${a}|${b}` : `${b}|${a}`;

const SPESSA = 3.2, STACCO = 7; /** Dentro il riquadro, ma con gli angoli smussati: è un ovale largo. */
const fuori = (x, y, q) => (Math.abs(x) / q.w * 2) ** SPESSA + (Math.abs(y) / q.h * 2) ** SPESSA;
/** L'ingombro di un pezzo col suo nome scritto sotto: [sinistra, sopra, destra, sotto] dal pallino. */
const sagoma = p => { const m = Math.max(p.w / 2, p.r) + STACCO; return [-m, -p.r - STACCO, m, p.r + 5 + p.h + STACCO]; };
const pesoDi = p => p.id === CENTRO ? 0 : p.tipo === 'parte' ? 0.45 : 1;

/** I pezzi si scostano finché i nomi non si toccano più. `ancora` tiene fermo chi c'era già: si muove solo se è di troppo. */
function scosta(P, q, giri, ancora) {
  const S = P.map(sagoma), W = P.map(pesoDi), fermi = q.ostacoli || [];
  for (let g = 0; g < giri; g++) {
    let mossi = false; const forza = g < giri * 0.6 ? 0.55 : 0.9;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], A = S[i], B = S[j], sx = Math.min(a.x + A[2], b.x + B[2]) - Math.max(a.x + A[0], b.x + B[0]); if (sx <= 0) continue; const sy = Math.min(a.y + A[3], b.y + B[3]) - Math.max(a.y + A[1], b.y + B[1]); if (sy <= 0) continue;
      const wa = W[i] * (ancora && a.gia ? 0.25 : 1), wb = W[j] * (ancora && b.gia ? 0.25 : 1), t = wa + wb; if (!t) continue; mossi = true;
      // Si esce dal lato più corto. In altezza costa meno: i nomi sono larghi.
      if (sy * 1.25 < sx) { const d = (a.y + (A[1] + A[3]) / 2 <= b.y + (B[1] + B[3]) / 2 ? 1 : -1) * sy * forza; a.y -= d * wa / t; b.y += d * wb / t; } else { const d = (a.x <= b.x ? 1 : -1) * sx * forza; a.x -= d * wa / t; b.x += d * wb / t; }
    }
    for (let i = 0; i < P.length; i++) { const a = P[i], A = S[i]; if (!W[i]) continue;
      for (const o of fermi) { const sx = Math.min(a.x + A[2], o.x + o.w / 2) - Math.max(a.x + A[0], o.x - o.w / 2), sy = Math.min(a.y + A[3], o.y + o.h / 2) - Math.max(a.y + A[1], o.y - o.h / 2); if (sx > 0 && sy > 0) { mossi = true; if (sy < sx) a.y += (a.y < o.y ? -1 : 1) * sy; else a.x += (a.x < o.x ? -1 : 1) * sx; } }
      dentro(a, A, q); }
    if (!mossi) break;
  }
  return P;
}
/** Il pezzo e il suo nome restano nel riquadro. */
function dentro(a, A, q) {
  const cx = a.x + (A[0] + A[2]) / 2, cy = a.y + (A[1] + A[3]) / 2, r = { w: Math.max(40, q.w - (A[2] - A[0])), h: Math.max(30, q.h - (A[3] - A[1])) }, f = fuori(cx, cy, r);
  if (f > 1) { const k = f ** (-1 / SPESSA); a.x += cx * k - cx; a.y += cy * k - cy; }
}

/** In che ordine mettere le parti attorno a Friday: vicine quelle che lavorano insieme, così i fili si incrociano poco. */
function girotondo(parti, lega) {
  const n = parti.length; if (n < 4) return parti; let bene = parti, meglio = Infinity; const lontano = (i, j) => { const d = Math.abs(i - j); return Math.min(d, n - d) ** 2; }, quanto = parti.map(a => parti.map(b => a === b ? 0 : lega(a.id, b.id))), num = new Map(parti.map((p, i) => [p, i]));
  const costo = l => { let s = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) s += quanto[num.get(l[i])][num.get(l[j])] * lontano(i, j); return s; };
  // La prima resta ferma: girare tutto non cambia niente e si provano molti ordini in meno.
  const prova = (fatti, altri) => { if (!altri.length) { const c = costo(fatti); if (c < meglio - 1e-9) { meglio = c; bene = fatti; } return; } for (const x of altri) prova([...fatti, x], altri.filter(y => y !== x)); };
  if (n <= 8) prova([parti[0]], parti.slice(1)); return bene;
}

/**
 * Dove sta ogni pezzo. `pezzi`: { id, tipo, r: raggio del pallino, w, h: misure del nome, sciolto }, `fili`: { a, b, f }, `q`: { w, h, ostacoli: [{ x, y, w, h }] }.
 * `prima`: i posti dell'altra volta, da -1 a 1. Con quelli nessuno si rimescola: chi c'era resta, chi è nuovo trova un buco vicino ai suoi.
 */
export function disponi(pezzi, fili, q, prima = {}) {
  const P = pezzi.map(p => ({ ...p })), ix = new Map(P.map(p => [p.id, p])), F = fili.filter(f => ix.has(f.a) && ix.has(f.b)).map(f => ({ a: ix.get(f.a), b: ix.get(f.b), f: f.f })), vicini = new Map(P.map(p => [p.id, []])); for (const f of F) { vicini.get(f.a.id).push([f.b, f.f]); vicini.get(f.b.id).push([f.a, f.f]); }
  const L0 = Math.sqrt(q.w * q.h / Math.max(8, P.length)), centro = ix.get(CENTRO); for (const p of P) { const c = prima[p.id]; if (c && p !== centro) { p.x = c[0] * q.w / 2; p.y = c[1] * q.h / 2; p.x0 = p.x; p.y0 = p.y; p.gia = true; } } if (centro) { centro.x = centro.y = 0; }
  const vecchia = P.some(p => p.gia), nuovi = P.filter(p => !p.gia && p !== centro);
  if (!vecchia) {
    // Da zero si provano più partenze e si tiene la più ordinata: succede una volta sola, poi i posti si ricordano.
    let bene, costo = Infinity; for (let i = 0; i < 6; i++) { for (const p of P) if (p !== centro) p.x = p.y = undefined; daCapo(P, F, vicini, q, L0, i / 6); forze(P, F, q, L0, 220, 1); scosta(P, q, 160); const c = disordine(P, F, L0); if (c < costo - 1e-6) { costo = c; bene = P.map(p => [p.x, p.y]); } }
    P.forEach((p, i) => { [p.x, p.y] = bene[i]; }); return scosta(P, q, 400);
  }
  // Prima chi ha più amici già a posto: gli altri si appoggeranno a lui.
  nuovi.sort((a, b) => (b.tipo === 'parte') - (a.tipo === 'parte') || (b.tipo === 'modulo') - (a.tipo === 'modulo') || (a.id < b.id ? -1 : 1)); const messi = P.filter(p => p.x !== undefined);
  for (const p of nuovi) { buco(p, vicini.get(p.id).filter(([v]) => v.x !== undefined), messi, q, L0); messi.push(p); }
  // Un assestamento piccolo, tirato verso i posti di prima: la mappa cambia forma piano, mai di colpo.
  forze(P, F, q, L0, 60, 0.12); return scosta(P, q, 420, true);
}
/** Quanto è ingarbugliata: fili lunghi, fili che si incrociano, nomi che si coprono. */
function disordine(P, F, L0) {
  let s = 0; for (const f of F) s += (Math.hypot(f.a.x - f.b.x, f.a.y - f.b.y) / L0) ** 1.6 * (0.3 + f.f); const lato = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const { a, b } = F[i], { a: c, b: d } = F[j]; if (a === c || a === d || b === c || b === d) continue; if (lato(a, b, c) * lato(a, b, d) < 0 && lato(c, d, a) * lato(c, d, b) < 0) s += 0.7; }
  const S = P.map(sagoma); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], A = S[i], B = S[j]; if (Math.min(a.x + A[2], b.x + B[2]) - Math.max(a.x + A[0], b.x + B[0]) > 2 && Math.min(a.y + A[3], b.y + B[3]) - Math.max(a.y + A[1], b.y + B[1]) > 2) s += 4; } return s;
}
/** Da zero: Friday in mezzo, le parti attorno, ciò che usano dietro di loro. `gira` cambia da dove si comincia. */
function daCapo(P, F, vicini, q, L0, gira = 0) {
  const lega = (a, b) => { const A = vicini.get(a), B = new Map(vicini.get(b).map(([v, f]) => [v.id, f])); let s = 0; for (const [v, f] of A) { if (v.id === b) s += f * 2; else if (v.id !== CENTRO && B.has(v.id)) s += Math.min(f, B.get(v.id)); } return s; };
  const parti = girotondo(P.filter(p => p.tipo === 'parte'), lega), n = parti.length || 1; const pochi = P.length <= 9 && n >= 3; parti.forEach((p, i) => { const a = (i + 0.5 + (pochi ? 0 : gira * n)) / n * 2 * Math.PI + (sorte(p.id, 1) - 0.5) * (pochi ? 0.1 : 0.3), k = pochi ? 0.8 : 0.5 + (sorte(p.id, 2) - 0.5) * 0.1; p.x = Math.cos(a) * k * q.w / 2; p.y = Math.sin(a) * k * (pochi ? 0.95 : 1.12) * q.h / 2; if (pochi) p.casa = [p.x, p.y]; });
  // Prima i moduli, poi strumenti e skill: anche un modulo può avere i suoi.
  for (const genere of [p => p.tipo === 'modulo', () => true]) {
    const casa = new Map(); for (const p of P.filter(p => p.x === undefined && !p.sciolto && genere(p)).sort((a, b) => a.id < b.id ? -1 : 1)) { const v = vicini.get(p.id).filter(([x]) => x.id !== CENTRO && x.x !== undefined).sort((a, b) => b[1] - a[1])[0], k = v ? v[0].id : CENTRO; casa.has(k) ? casa.get(k).push(p) : casa.set(k, [p]); }
    for (const [id, l] of casa) { const c = P.find(p => p.id === id), solo = id === CENTRO; l.forEach((p, i) => { const verso = solo ? (i % 2 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(c.y * q.w / q.h, c.x), apre = Math.min(0.9, 3.6 / l.length), a = verso + ((solo ? i >> 1 : i) - (l.length / (solo ? 2 : 1) - 1) / 2) * apre + (sorte(p.id, 4) - 0.5) * 0.2, r = L0 * (solo ? 1.35 : i % 2 ? 1.25 : 0.85); p.x = c.x + Math.cos(a) * r * 1.25; p.y = c.y + Math.sin(a) * r * 0.8; }); }
  }
  sciolti(P, q);
}
/** I moduli sciolti stanno sul bordo in basso, fuori dalla rete: si vede subito che nessuno li ha presi. */
function sciolti(P, q) { P.filter(p => p.sciolto && p.x === undefined).forEach((p, i) => { p.x = (i % 2 ? 1 : -1) * q.w * (0.4 - (i >> 1) * 0.13); p.y = q.h * 0.4; }); }
/** Molle sui fili e un po' di distanza fra tutti. `caldo` dice quanto ci si può muovere: poco, se i posti c'erano già. */
function forze(P, F, q, L0, giri, caldo) {
  const lungo = f => { const c = f.a.id === CENTRO || f.b.id === CENTRO, pp = x => x.tipo === 'parte' || x.tipo === 'modulo'; return c ? (pp(f.a) && pp(f.b) ? 1.75 : 1.5) : pp(f.a) && pp(f.b) ? 1.9 : 0.95; };
  for (let g = 0; g < giri; g++) { const passo = L0 * 0.11 * (1 - g / giri) * caldo + 0.02;
    for (const a of P) { a.vx = a.vy = 0; }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; let dx = (a.x - b.x) * 0.72, dy = (a.y - b.y) * 1.2; const d2 = dx * dx + dy * dy + 9, m = L0 * L0 * 0.62 / d2; if (d2 > L0 * L0 * 9) continue; a.vx += dx * m; a.vy += dy * m; b.vx -= dx * m; b.vy -= dy * m; }
    for (const f of F) { const dx = f.b.x - f.a.x, dy = f.b.y - f.a.y, d = Math.hypot(dx, dy) + 1, k = (d - lungo(f) * L0) / d * (0.12 + f.f * 0.55); f.a.vx += dx * k; f.a.vy += dy * k; f.b.vx -= dx * k; f.b.vy -= dy * k; }
    for (const a of P) { if (!pesoDi(a) || a.sciolto) continue; if (a.gia) { a.vx += (a.x0 - a.x) * 1.4; a.vy += (a.y0 - a.y) * 1.4; } /* con pochi pezzi le parti stanno in cerchio, ordinate */ if (a.casa) { a.vx += (a.casa[0] - a.x) * 6; a.vy += (a.casa[1] - a.y) * 6; } const v = Math.hypot(a.vx, a.vy) + 0.01, m = Math.min(v * 0.2, passo) / v; a.x += a.vx * m; a.y += a.vy * m; dentro(a, sagoma(a), q); } }
}
/** Un posto libero per chi arriva: vicino a chi lo usa, dove non copre nessuno. */
function buco(p, amici, messi, q, L0) {
  const S = sagoma(p), tot = amici.reduce((s, [, f]) => s + f, 0) || 1, cx = amici.reduce((s, [v, f]) => s + v.x * f, 0) / tot, cy = amici.reduce((s, [v, f]) => s + v.y * f, 0) / tot; let bene = null, costo = Infinity;
  for (const r of p.sciolto ? [0] : [0, 0.7, 1, 1.35, 1.75, 2.2, 2.8, 3.5]) for (let i = 0, n = r ? 18 : p.sciolto ? 40 : 1; i < n; i++) {
    const a = i / n * 2 * Math.PI + sorte(p.id, 7) * 0.35, t = p.sciolto ? { x: Math.cos(a) * q.w * 0.43, y: Math.sin(a) * q.h * 0.42 } : { x: cx + Math.cos(a) * r * L0 * 1.15, y: cy + Math.sin(a) * r * L0 * 0.8 }; dentro(t, S, q); let c = p.sciolto ? (q.h * 0.42 - t.y) * 4 : 0;
    for (const m of messi) { const B = sagoma(m), sx = Math.min(t.x + S[2], m.x + B[2]) - Math.max(t.x + S[0], m.x + B[0]), sy = Math.min(t.y + S[3], m.y + B[3]) - Math.max(t.y + S[1], m.y + B[1]); if (sx > 0 && sy > 0) c += 400 + sx * sy; } for (const o of q.ostacoli || []) if (Math.abs(t.x - o.x) < (S[2] - S[0] + o.w) / 2 && Math.abs(t.y + (S[1] + S[3]) / 2 - o.y) < (S[3] - S[1] + o.h) / 2) c += 3000;
    for (const [v, f] of amici) c += Math.hypot(t.x - v.x, t.y - v.y) * (0.3 + f); if (c < costo) { costo = c; bene = t; }
  }
  p.x = bene.x; p.y = bene.y;
}
/** I posti da ricordare fino alla prossima volta, in proporzione al riquadro. */
export const ricorda = (P, q) => Object.fromEntries(P.map(p => [p.id, [Math.round(p.x / q.w * 2000) / 1000, Math.round(p.y / q.h * 2000) / 1000]]));

/* ---------- i fili */
/** Un punto di una curva fra a e b che passa vicino a c. */
export const sullaCurva = (a, c, b, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; };
/** Ogni filo si piega un poco, dalla parte dove passa più lontano dagli altri pallini. Restituisce, per ogni filo, quanto (in parti della sua lunghezza). */
export function pieghe(P, fili) {
  const ix = new Map(P.map(p => [p.id, p])); return fili.map(f => {
    const a = ix.get(f.a), b = ix.get(f.b); if (!a || !b) return 0; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) + 0.01, verso = sorte(chiave(f.a, f.b)) < 0.5 ? 1 : -1; let bene = 0, costo = Infinity;
    for (const k of [0.07, -0.07, 0.15, -0.15, 0.24, -0.24]) { const s = k * verso, c = [(a.x + b.x) / 2 - dy * s, (a.y + b.y) / 2 + dx * s]; let v = Math.abs(k) * 3; for (const p of P) { if (p === a || p === b) continue; let m = Infinity; for (let i = 1; i < 10; i++) { const [x, y] = sullaCurva([a.x, a.y], c, [b.x, b.y], i / 10); m = Math.min(m, Math.hypot(x - p.x, y - p.y)); } const largo = p.r + 9; if (m < largo) v += (largo - m) / largo * 4; } if (v < costo - 1e-6) { costo = v; bene = s; } }
    return bene; });
}

/* ---------- i nomi */
const tocca = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
/** Le posizioni possibili di un nome attorno al suo pallino, dalla preferita in giù: verso l'esterno, dove non passano i fili per il centro. */
const lati = p => { const y = p.r + 5 + p.h / 2, x = p.r + 7 + p.w / 2, m = p.w / 2 - 4, z = p.r * 0.7 + 4 + p.h / 2, l = [[0, y], [x, 0], [-x, 0], [0, -y], [m, z], [-m, z], [m, -z], [-m, -z]]; return p.id !== CENTRO && p.y < -p.r * 1.5 ? [l[3], l[0], l[1], l[2], l[6], l[7], l[4], l[5]] : l; };
/**
 * Dove scrivere i nomi: nessuno copre un altro nome o un pallino. Chi non trova posto resta zitto finché non ci passi sopra.
 * `P`: { id, x, y, r, w, h, sempre, conta }, `punti`: dove passano i fili, `q`: riquadro e ostacoli, `gia`: nomi che non si spostano. Restituisce id → [dx, dy].
 */
export function nomi(P, punti, q, gia = new Map()) {
  const messi = new Map(gia), di = new Map(P.map(p => [p.id, p])), quadro = (p, [dx, dy]) => [p.x + dx - p.w / 2, p.y + dy - p.h / 2, p.x + dx + p.w / 2, p.y + dy + p.h / 2], fermi = (q.ostacoli || []).map(o => [o.x - o.w / 2, o.y - o.h / 2, o.x + o.w / 2, o.y + o.h / 2]), palle = P.map(p => [p, [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]]);
  const copre = (p, b) => { let n = 0; for (const [id, l] of messi) if (id !== p.id && tocca(b, quadro(di.get(id), l), 2)) n += 4; for (const [o, c] of palle) if (o !== p && tocca(b, c, 1)) n += 2; for (const c of fermi) if (tocca(b, c, 3)) n += 3; if (b[0] < -q.w / 2 - 6 || b[2] > q.w / 2 + 6 || b[1] < -q.h / 2 - 8 || b[3] > q.h / 2 + 12) n += 3; return n; };
  const fastidio = (p, b) => { let n = 0; for (const [x, y] of punti) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) n++; return n; };
  const fila = [...P].filter(p => p.w && !messi.has(p.id)).sort((a, b) => !!b.sempre - !!a.sempre || (b.conta || 0) - (a.conta || 0) || (a.id < b.id ? -1 : 1));
  for (let giro = 0; giro < 2; giro++) for (const p of fila) { if (messi.has(p.id)) continue; let scelta = null, costo = Infinity; lati(p).forEach((l, i) => { const b = quadro(p, l), c = copre(p, b); if (c && !p.sempre) return; const v = c * 1000 + (i ? 4 + i : 0) + Math.min(6, fastidio(p, b)) * 0.8; if (v < costo) { costo = v; scelta = l; } }); if (scelta) messi.set(p.id, scelta); }
  // Adesso che ci stanno tutti, chi ha un filo che gli passa sopra prova un altro lato.
  for (const p of fila) { const ora = messi.get(p.id); if (!ora) continue; const n = fastidio(p, quadro(p, ora)); if (n < (p.sempre ? 6 : 2)) continue; let scelta = ora, meno = n - (p.sempre ? 4 : 1.5); lati(p).forEach((l, i) => { const b = quadro(p, l); if (l[0] === ora[0] && l[1] === ora[1] || copre(p, b)) return; const v = fastidio(p, b) + i * 0.15; if (v < meno) { meno = v; scelta = l; } }); messi.set(p.id, scelta); }
  return messi;
}
