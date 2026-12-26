// Gli effetti sulla voce, un campione alla volta. Stanno da soli, senza altoparlanti di mezzo, così si possono misurare.
class Linea { // ricorda gli ultimi campioni e li rilegge anche a metà tra uno e l'altro
  constructor(n) { this.n = Math.ceil(n) + 2; this.b = new Float32Array(this.n); this.i = 0; }
  metti(x) { if (++this.i === this.n) this.i = 0; this.b[this.i] = x; }
  leggi(r) { let p = this.i - r; if (p < 0) p += this.n; let a = Math.floor(p); const k = p - a; if (a >= this.n) a = 0; const u = this.b[a]; return u + (this.b[a + 1 === this.n ? 0 : a + 1] - u) * k; } // l'arrotondamento può portare p esattamente a n
}
/** Abbassa la voce senza rallentarla: legge più piano di quanto si scrive e, quando resta indietro, salta al punto più simile. */
class Grave {
  constructor(sr, rapporto) { this.l = new Linea(sr * 0.08); this.passo = 1 - rapporto; this.min = sr * 0.004; this.max = sr * 0.034; this.cerca = sr * 0.0135; this.finestra = sr * 0.01; this.sfuma = Math.round(sr * 0.006); this.r = this.min; this.r2 = 0; this.d = 0; }
  campione(x) {
    const l = this.l; l.metti(x); this.r += this.passo; let y = l.leggi(this.r);
    if (this.d) { this.r2 += this.passo; y += (l.leggi(this.r2) - y) * (this.d-- / this.sfuma); }
    else if (this.r > this.max) {
      let meno = Infinity, dove = this.min; for (let c = this.min; c < this.min + this.cerca; c += 2) { let s = 0; for (let j = 0; j < this.finestra && s < meno; j += 3) { const e = l.leggi(c + j) - l.leggi(this.r + j); s += e * e; } if (s < meno) { meno = s; dove = c; } }
      this.r2 = this.r; this.r = dove; this.d = this.sfuma;
    }
    return y;
  }
}
const filtro = (b0, b1, b2, a0, a1, a2) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0 + 1e-20; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const base = (sr, f) => { const w = 2 * Math.PI * f / sr; return [Math.cos(w), Math.sin(w) / Math.SQRT2]; };
const passaAlto = (sr, f) => { const [c, a] = base(sr, f); return filtro((1 + c) / 2, -1 - c, (1 + c) / 2, 1 + a, -2 * c, 1 - a); }, passaBasso = (sr, f) => { const [c, a] = base(sr, f); return filtro((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a); };
const bassi = (sr, f, dB) => { const [c, a] = base(sr, f), A = 10 ** (dB / 40), q = 2 * Math.sqrt(A) * a; return filtro(A * (A + 1 - (A - 1) * c + q), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - q), A + 1 + (A - 1) * c + q, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - q); };
const limita = x => { const a = Math.abs(x); return a < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); };
export const EFFETTI = {
  // Più copie vicinissime e un tremolio regolare: la voce sembra uscire da una macchina.
  sistema(sr) { const l = new Linea(sr * 0.02), v = new Linea(sr * 0.002), alto = passaAlto(sr, 170), basso = passaBasso(sr, 5200), corsa = 0.09 * 0.005 * sr; let n = 0; return x => { l.metti(x); v.metti(x + 0.75 * l.leggi(0.009 * sr) + 0.5 * l.leggi(0.017 * sr)); return limita(basso(alto(v.leggi((0.5 - 0.5 * Math.cos(2 * Math.PI * 48 * n++ / sr)) * corsa))) * 0.66); }; },
  // Più bassa, con sotto una copia di un'ottava e un'eco corta da stanza di metallo.
  profonda(sr) { const a = new Grave(sr, 0.86), b = new Grave(sr, 0.43), eco = new Linea(sr * 0.03), sotto = bassi(sr, 110, 4); return x => { const y = a.campione(x) + 0.45 * b.campione(x); eco.metti(y); return limita(sotto(y + 0.225 * eco.leggi(0.028 * sr)) * 0.68); }; },
};
