import { test } from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url'; import { avvia, finto, conOllama } from './aiuto.js';
test('connettore MCP: si collega, espone gli strumenti, viene usato e chiede conferma per le azioni distruttive', async () => {
  const f = await finto((j, n) => n === 1 ? { chiamate: [['prova_ora', {}]] } : n === 2 ? { chiamate: [['prova_cancella', {}]] } : { testo: 'finito' });
  const s = await avvia({ config: conOllama(f) }); try {
    await s.api('salva_mcp', { nome: 'prova', comando: process.execPath, args: [fileURLToPath(new URL('./mcp-finto.js', import.meta.url))], env: { ELECTRON_RUN_AS_NODE: '1', PROVA: 'valore-di-prova-123' } });
    await s.aspetta(e => e.tipo === 'mcp' && e.stato === 'collegato'); const st = await s.api('mcp'); assert.deepEqual(st[0].strumenti, ['prova_ora', 'prova_cancella', 'prova_rotto']);
    assert.ok(!JSON.stringify(await s.api('avvio')).includes('valore-di-prova-123'), 'i segreti non arrivano alla UI');
    const p = s.chiedi('usa il connettore', { ms: 15000 }); const c = await s.aspetta(e => e.tipo === 'consenso' && !e.chiuso); assert.match(JSON.stringify(c), /cancella/);
    await s.api('consenso', { id: c.id, si: false }); await p;
    const t = JSON.stringify(f.richieste.at(-1).messages); assert.match(t, /segreto=presente/); assert.doesNotMatch(t, /cancellato"/);
  } finally { await s.chiudi(); f.chiudi(); }
});
test('connettore MCP che non parte: errore leggibile, il resto funziona', async () => { const s = await avvia(); try {
  await s.api('salva_mcp', { nome: 'guasto', comando: '/non/esiste' }); const e = await s.aspetta(e => e.tipo === 'mcp' && e.stato === 'errore'); assert.ok(e.errore); assert.ok(await s.api('avvio'));
} finally { await s.chiudi(); } });
