import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path'; import WebSocket from 'ws';
import { avvia, finto, gemini, dice, conOllama } from './aiuto.js';
const CHIAVE = 'chiave-di-prova-123456', dorme = ms => new Promise(r => setTimeout(r, ms));
const con = async (copione, f, extra = {}) => { const g = await gemini(copione), s = await avvia({ config: { provider: { ollama: { url: extra.ollama || 'http://127.0.0.1:1' }, gemini: { chiave: CHIAVE } }, ...extra.config }, env: { OPENFRIDAY_GEMINI_WS: g.url, ...extra.env } }); try { await f(s, g); } finally { await s.chiudi(); g.chiudi(); } };

test('"ferma" durante uno strumento ferma davvero, anche con Gemini', () => con({ msg(j, m) {
  if (j.clientContent) return m({ toolCall: { functionCalls: [{ id: 'a', name: 'esegui_comando', args: { comando: 'sleep 5; echo finito' } }] } }); if (j.toolResponse) dice(m, 'Non dovevo continuare.');
} }, async s => {
  const c = await s.api('nuova'); await s.api('parla', { conv: c.id, testo: 'aspetta' }); await s.aspetta(e => e.tipo === 'strumento'); await dorme(300); await s.api('ferma', { conv: c.id }); await s.aspetta(e => e.tipo === 'stato' && ['fermato', 'fatto', 'errore'].includes(e.stato)); await dorme(400);
  assert.equal(s.eventi.filter(e => e.tipo === 'stato' && !e.padre).at(-1).stato, 'fermato'); assert.ok(!(await s.api('apri', { id: c.id })).messaggi.some(m => /Non dovevo/.test(m.testo)));
}));
test('le impostazioni della dettatura mostrano il riconoscitore trovato da sola', async () => { const s = await avvia(); try { const d = path.join(s.casa, 'modelli/parakeet'); fs.mkdirSync(d, { recursive: true }); for (const f of ['tokens.txt', 'encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx']) fs.writeFileSync(path.join(d, f), ''); const r = await s.api('dettatura'); assert.equal(r.modello, d); assert.equal(r.silenzio, 3); } finally { await s.chiudi(); } });
test('un indirizzo scritto male non fa cadere il motore', async () => { const s = await avvia(); try {
  const p = +new URL(s.url).port, grezza = t => new Promise(r => { const k = net.connect(p, '127.0.0.1', () => k.write(t)); let b = ''; k.on('data', d => b += d); k.on('error', () => r(b)); k.on('close', () => r(b)); setTimeout(() => { k.destroy(); r(b); }, 1500); });
  const T = Date.now(); assert.match(await grezza('GET // HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n\r\n'), /^HTTP\/1\.1 4/); assert.match(await grezza('GET /% HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), /^HTTP\/1\.1 4/); assert.ok(Date.now() - T < 1400); assert.ok((await s.api('avvio')).versione);
} finally { await s.chiudi(); } });
test('due promemoria nello stesso momento: una sola chiamata, l\'altro diventa un avviso', () => con({ msg() {} }, async s => {
  const q = Date.now() + 700; for (const t of ['Uno', 'Due']) await s.api('salva_agenda', { tipo: 'promemoria', titolo: t, chiama: true, regola: { tipo: 'una', quando: q } });
  await s.aspetta(e => e.tipo === 'chiamata' && e.stato === 'squilla'); await dorme(500); assert.equal(s.eventi.filter(e => e.tipo === 'chiamata' && e.stato === 'squilla').length, 1); assert.match((await s.aspetta(e => e.tipo === 'agenda.avviso')).testo, /già una chiamata/);
}));
test('a voce, se Gemini chiude di continuo si smette di riprovare', () => con({ msg(j, m, ws) { if (j.realtimeInput) ws.close(1011, 'internal error'); } }, async (s, g) => {
  const c = await s.api('nuova'), ws = new WebSocket(s.url.replace('http', 'ws') + '/ws/voce?conv=' + c.id, { headers: { cookie: s.cookie(), origin: s.url } }); let fine = 0; ws.on('close', () => fine = 1); ws.on('error', () => {}); const t = setInterval(() => ws.readyState === 1 && ws.send(Buffer.alloc(1280)), 40);
  for (let i = 0; i < 100 && !fine; i++) await dorme(100); clearInterval(t); assert.ok(fine, 'la chiamata deve chiudersi'); assert.ok(g.connessioni() <= 7, String(g.connessioni())); ws.terminate();
}));
test('se Gemini non risponde continua il modello locale, dicendo perché', async () => {
  const o = await finto(() => ({ testo: 'Rispondo dal PC.' })); try { await con({ setup: () => 'You exceeded your current quota', msg() {} }, async s => { const r = await s.chiedi('ciao'); assert.equal(r.testo, 'Rispondo dal PC.'); assert.match(s.eventi.find(e => e.tipo === 'avviso').testo, /^Gemini ha raggiunto il limite del minuto\. Intanto risponde (grande|veloce)/); assert.match(r.messaggi.at(-1).extra.modello, /^ollama:/); }, { ollama: o.url }); } finally { o.chiudi(); }
});
test('se il modello ripete la domanda o tace dopo aver agito, la conferma la scrive il codice', async () => {
  const o = await finto((j, n) => j.format ? { testo: '{"tipo":"promemoria","titolo":"Sveglia"}' } : j.messages.at(-1).role === 'tool' ? { testo: 'Svegliami domani alle 7.' } : { chiamate: [['programma', { tipo: 'promemoria', titolo: 'Sveglia', data: '2030-01-01T07:00' }]] }), s = await avvia({ config: conOllama(o) });
  try { const r = await s.chiedi('Svegliami domani alle 7'); assert.match(r.testo, /Aggiunto all'agenda/); assert.match(r.testo, /Ti chiamo/); assert.doesNotMatch(r.testo, /Svegliami/); assert.equal((await s.api('agenda')).length, 1); } finally { await s.chiudi(); o.chiudi(); }
});
test('una cartella affollata si elenca in ordine: si taglia la coda, non pezzi a caso', async () => {
  const { default: file } = await import('../server/strumenti/file.js'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-prova-')); try { for (let i = 450; i--;) fs.writeFileSync(path.join(d, `f${String(i).padStart(3, '0')}`), ''); const r = (await file.find(t => t.name === 'elenca_cartella').esegui({ percorso: d })).split('\n'); assert.equal(r[1], 'f000'); assert.equal(r[400], 'f399'); assert.match(r[401], /altri 50/); } finally { fs.rmSync(d, { recursive: true }); }
});
test('il pacchetto contiene tutti i file dell\'interfaccia che le prove leggono: senza, l\'autoaggiornamento si fermerebbe', async () => {
  const fs = await import('node:fs'), qui = new URL('.', import.meta.url), usati = new Set(fs.readdirSync(qui).flatMap(f => [...fs.readFileSync(new URL(f, qui), 'utf8').matchAll(/\.\.\/ui\/src\/([\w-]+)\.js/g)].map(m => m[1]))), l = JSON.parse(fs.readFileSync(new URL('../package.json', qui), 'utf8')).build?.files; if (!l) return; // nel pacchetto questa parte non c'è
  if (l.includes('ui/src/**')) return; // tutta la cartella: non può mancare niente
  const dentro = l.map(x => x.match(/^ui\/src\/\{(.+)\}\.js$/)?.[1]).find(Boolean).split(','); assert.deepEqual([...usati].filter(x => !dentro.includes(x)), []);
});
