import { test } from 'node:test'; import assert from 'node:assert/strict'; import WebSocket from 'ws'; import { avvia } from './aiuto.js';
test('ascolto locale: il riconoscitore si carica, non scatta sul rumore e la taratura rifiuta il silenzio', async () => { const s = await avvia(); try {
  const w = new WebSocket(s.url.replace('http', 'ws') + '/ws/sveglia', { headers: { cookie: s.cookie(), origin: s.url } }), m = []; w.on('message', d => m.push(JSON.parse(d))); await new Promise((r, no) => { const t = setTimeout(() => no(new Error('non pronto')), 8000); w.on('message', () => { clearTimeout(t); r(); }); });
  for (let i = 0; i < 60; i++) { const b = Buffer.alloc(3200); for (let k = 0; k < 1600; k++) b.writeInt16LE((Math.random() - 0.5) * 6000, k * 2); w.send(b); } await new Promise(r => setTimeout(r, 1500)); assert.deepEqual(m, [{ tipo: 'pronto' }]); assert.equal(w.readyState, 1); w.close();
  await assert.rejects(s.api('tara_voce', { agente: 'friday', audio: Buffer.alloc(64000).toString('base64') }), /Non ho sentito/);
} finally { await s.chiudi(); } });
