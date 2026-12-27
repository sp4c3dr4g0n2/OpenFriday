import { test } from 'node:test'; import assert from 'node:assert/strict';
import { avvia, finto, conOllama } from './aiuto.js'; import { attimo, pulisci } from '../server/regia.js';
const sis = r => r.messages[0].content, ult = r => r.messages.at(-1).content, regista = r => /regista di una rete/.test(sis(r)), reg = r => sis(r).match(/Sei la regione "([^"]+)"/)?.[1];
const TUTTI = Object.fromEntries(['coordinatore', 'ragione', 'codice', 'ricerca', 'critico', 'memoria', 'visione'].map(r => [r, 'ollama:veloce:9b']));
async function con(piano, f, cervello = {}) { const o = await finto(j => regista(j) ? { testo: typeof piano === 'string' ? piano : JSON.stringify(piano(j)) } : reg(j) ? { testo: `Lavoro di ${reg(j)}: il dato vero è ${reg(j).length * 7} euro, letto con cura.` } : { testo: 'Risposta composta' }), s = await avvia({ config: conOllama(o, { cervello: { modo: 'sempre', regia: true, revisione: false, ruoli: TUTTI, ...cervello } }) }); try { await f(s, o); } finally { await s.chiudi(); o.chiudi(); } }

test('un saluto non si divide, un piano scritto male si raddrizza', () => {
  for (const t of ['ciao', 'Grazie mille!', 'ok', 'Buongiorno Friday', 'sì', 'thanks']) assert.ok(attimo(t), t); for (const t of ['ciao, mi confronti due telefoni?', 'spiegami i mutui', 'quanto fa 2+2']) assert.ok(!attimo(t), t);
  const ids = ['ricerca', 'ragione', 'critico'], c = (regione, compito, dopo = []) => ({ regione, titolo: 'x', compito, dopo });
  assert.equal(pulisci({ parti: [] }, ids, 8), null); assert.equal(pulisci(null, ids, 8), null); assert.equal(pulisci({ diretto: false, parti: [c('mai', 'un compito lungo')] }, ids, 8), null);
  const l = pulisci({ diretto: false, parti: [c('ricerca', 'cerca il prezzo A'), c('mai', 'un compito lungo'), c('ricerca', 'cerca il prezzo A'), c('ragione', 'confronta i prezzi', [0, 1, 2, 3, 9])] }, ids, 8); assert.deepEqual(l.map(x => [x.regione, x.dopo]), [['ricerca', []], ['ragione', [0]]]);
  assert.equal(pulisci({ parti: Array.from({ length: 12 }, (_, i) => c('ricerca', 'cerca la cosa ' + i)) }, ids, 3).length, 3);
});
test('con la mappa neurale il lavoro è diviso prima di rispondere, e chi risponde lo trova fatto', () => con(() => ({ diretto: false, parti: [{ regione: 'ricerca', titolo: 'Prezzi', compito: 'Trova i prezzi dei due telefoni', dopo: [] }, { regione: 'ragione', titolo: 'Confronto', compito: 'Confronta i due telefoni', dopo: [0] }, { regione: 'modulo:risparmio', titolo: 'Risparmio', compito: 'Trova come spendere meno', dopo: [] }] }), async (s, o) => {
  await s.api('rete_crea', { nome: 'Risparmio', compito: 'Trova come comprare un telefono spendendo meno.', con: ['coordinatore'], modello: 'ollama:veloce:9b' }); const r = await s.chiedi('Quale telefono mi conviene comprare tra questi due modelli, spendendo il giusto?'); assert.equal(r.testo, 'Risposta composta');
  const p = r.messaggi.at(-1).extra.parti; assert.deepEqual(p.map(x => x.regione), ['ricerca', 'ragione', 'modulo:risparmio']); assert.ok(p.every(x => x.stato === 'fatta')); const reg = o.richieste.findLast(regista); assert.match(sis(reg), /modulo:risparmio — Risparmio/); assert.match(ult(reg), /Nati per lavori come questo: .*modulo:risparmio/);
  assert.equal(o.richieste.filter(regista).length, 2, 'prima se dividere, poi come');
  const fine = o.richieste.at(-1); assert.match(ult(fine), /hanno già lavorato/); assert.match(ult(fine), /Lavoro di ricerca/); assert.match(ult(fine), /Lavoro di Risparmio/); assert.ok(!r.messaggi[0].testo.includes('hanno già lavorato'), 'nella chat resta ciò che hai scritto');
  const n = o.richieste.length; await s.chiedi('grazie', { conv: r.conv }); assert.ok(!o.richieste.slice(n).some(regista), 'per un grazie non serve nessuno');
}));
test('se il regista dice che è una cosa da un attimo, o scrive male, si risponde come prima', async () => {
  await con(() => ({ diretto: true, parti: [] }), async (s, o) => { const r = await s.chiedi('Che ora è a Tokyo in questo istante preciso, dimmelo'); assert.equal(r.testo, 'Risposta composta'); assert.ok(!r.messaggi.at(-1).extra.parti); assert.equal(o.richieste.filter(regista).length, 1, 'il piano non si chiede nemmeno'); });
  await con('non so', async (s, o) => { const r = await s.chiedi('Confronta due città per viverci'); assert.equal(r.testo, 'Risposta composta'); assert.ok(o.richieste.some(regista)); });
  await con(() => { throw new Error('mai'); }, async (s, o) => { assert.equal((await s.chiedi('Confronta due città per viverci')).testo, 'Risposta composta'); assert.ok(!o.richieste.some(regista), 'spenta non interviene'); }, { regia: false });
});
