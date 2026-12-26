import { test } from 'node:test'; import assert from 'node:assert/strict';
import { avvia } from './aiuto.js'; import { assegna } from '../server/plancia.js'; import { cfg } from '../server/config.js'; import { corriSemplice } from '../server/util.js';
const M = (nome, x, principale = false) => ({ nome, x, y: 0, w: 1920, h: 1080, principale }), zone = l => assegna(l).map(m => m.zona);
test('ogni monitor ha la sua zona, con il ponte sul principale; la scelta di chi usa il PC vince', () => {
  assert.deepEqual(zone([M('a', 0), M('b', 1920, true), M('c', 3840)]), ['macchina', 'ponte', 'giornata']); assert.deepEqual(zone([M('a', 0, true)]), ['ponte']); assert.deepEqual(zone([M('a', 0, true), M('b', 1920)]), ['ponte', 'giornata']); assert.deepEqual(zone([M('a', 0, true), M('b', 1920), M('c', 3840)]), ['ponte', 'giornata', 'macchina']); assert.deepEqual(zone([M('a', 0), M('b', 1920), M('c', 3840, true), M('d', 5760)]), ['nessuna', 'macchina', 'ponte', 'giornata']);
  cfg.plancia.zone = { b: 'nessuna', a: 'ponte' }; try { assert.deepEqual(zone([M('a', 0), M('b', 1920, true), M('c', 3840)]), ['ponte', 'nessuna', 'giornata']); } finally { cfg.plancia.zone = {}; }
});
test('le misure arrivano a pezzi: chi le ha già riceve solo le nuove, e i programmi li vede chi è davanti al PC', async () => {
  const s = await avvia(); try {
    let a; for (let i = 0; i < 20 && !a?.storia.length; i++) { if (i) await new Promise(r => setTimeout(r, 200)); a = await s.api('misure'); } assert.ok(a.storia.length >= 1); assert.ok(a.adesso.ram > 1e9 && a.nuclei > 0 && a.acceso > 0); assert.ok(Array.isArray(a.programmi)); await new Promise(r => setTimeout(r, 4500)); const b = await s.api('misure', { dopo: a.storia.at(-1).t }); assert.ok(b.storia.length >= 1 && b.storia.every(x => x.t > a.storia.at(-1).t)); const x = b.storia.at(-1); assert.ok(x.cpu >= 0 && x.cpu <= 100 && x.ram > 0 && x.giu >= 0); assert.ok(b.programmi.length > 0 && b.programmi.every(p => p.nome && p.cpu >= 0 && p.cpu <= 100 && p.memoria > 0));
    const g = await s.api('misure', { giorno: true }); assert.ok(g.storia.length <= 2, 'la storia lunga ha una misura al minuto'); await assert.rejects(s.api('salva_plancia', { zone: { x: 'inventata' } }), /Zona inesistente/); const r = await s.api('salva_plancia', { avvio: true, zone: { 'DP-9': 'nessuna' } }); assert.equal(r.avvio, true); assert.equal((await s.api('avvio')).config.plancia.zone['DP-9'], 'nessuna');
    const p = await fetch(s.url + '/plancia.html'); assert.equal(p.status, 200); assert.match(await p.text(), /plancia\.js/);
  } finally { await s.chiudi(); }
});
