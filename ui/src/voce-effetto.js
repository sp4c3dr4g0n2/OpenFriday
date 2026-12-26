import { EFFETTI } from './effetti.js';
registerProcessor('voce', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.f = EFFETTI[o.processorOptions.effetto](sampleRate); }
  process([i], [o]) { const x = i[0], y = o[0]; for (let k = 0; k < y.length; k++) y[k] = this.f(x ? x[k] : 0); return true; }
});
