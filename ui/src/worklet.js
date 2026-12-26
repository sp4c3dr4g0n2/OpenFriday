class Pcm16 extends AudioWorkletProcessor {
  constructor() { super(); this.passo = sampleRate / 16000; this.pos = 0; this.resto = []; this.out = []; }
  process([i]) {
    const x = i[0]; if (!x) return true; for (const v of x) this.resto.push(v);
    // Media dei campioni coperti da ogni passo: filtro semplice che evita gli artefatti del ricampionamento.
    while (this.pos + this.passo <= this.resto.length) { const a = Math.floor(this.pos), b = Math.max(a + 1, Math.floor(this.pos + this.passo)); let s = 0; for (let k = a; k < b; k++) s += this.resto[k]; this.out.push(s / (b - a)); this.pos += this.passo; }
    const t = Math.floor(this.pos); this.resto.splice(0, t); this.pos -= t;
    if (this.out.length >= 640) { const p = new Int16Array(this.out.length); let m = 0; this.out.forEach((v, k) => { p[k] = Math.max(-1, Math.min(1, v)) * 32767; m = Math.max(m, Math.abs(v)); }); this.out = []; this.port.postMessage({ pcm: p.buffer, livello: m }, [p.buffer]); }
    return true;
  }
}
registerProcessor('pcm16', Pcm16);
