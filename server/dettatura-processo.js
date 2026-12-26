// Il riconoscitore occupa circa 1 GB: vive in un processo a parte che si chiude quando non serve.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const s = createRequire(import.meta.url)('sherpa-onnx-node'), d = process.argv[2], f = n => path.join(d, fs.readdirSync(d).find(x => x.startsWith(n) && x.endsWith('.onnx')));
const r = new s.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: f('encoder'), decoder: f('decoder'), joiner: f('joiner') }, tokens: path.join(d, 'tokens.txt'), numThreads: 4, provider: 'cpu', modelType: 'nemo_transducer' } });
process.send({ pronto: true });
process.on('message', ({ id, audio }) => { try { const b = Buffer.from(audio, 'base64'), x = Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768), t = []; // a pezzi di 25 secondi, tagliati dove la voce è più bassa
  for (let i = 0; i < x.length;) { let fine = Math.min(x.length, i + 25 * 16000); if (fine < x.length) { let m = Infinity, q = fine; for (let k = fine - 6 * 16000; k < fine; k += 1600) { let e = 0; for (let j = 0; j < 1600; j++) e += x[k + j] ** 2; if (e < m) { m = e; q = k + 800; } } fine = q; } const st = r.createStream(); st.acceptWaveform({ sampleRate: 16000, samples: x.slice(i, fine) }); r.decode(st); t.push(r.getResult(st).text.trim()); i = fine; } process.send({ id, testo: t.filter(Boolean).join(' ') }); } catch (e) { process.send({ id, errore: e.message }); } });
process.on('disconnect', () => process.exit());
