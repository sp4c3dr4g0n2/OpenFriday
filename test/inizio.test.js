import { test } from 'node:test'; import assert from 'node:assert/strict'; import { avvia, finto, conOllama } from './aiuto.js';
test('la chat nuova mostra ciò che aspetta davvero, e l\'appello non dice "collegato" di ciò che non risponde', async () => {
  const f = await finto(() => ({ testo: 'Conviene partire presto, **prima delle otto**.' })), s = await avvia({ config: conOllama(f, { provider: { gemini: { chiave: 'finta' } } }) }); try {
    assert.deepEqual((await s.api('inizio', { agente: 'fryday' })).map(x => x.tipo), ['collaudo']); const c = await s.chiedi('Quando parto?', { agente: 'fryday' }); await s.api('titola', { id: c.conv, titolo: 'Partenza' }).catch(() => {});
    await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Dentista', regola: { tipo: 'una', quando: Date.now() + 3 * 36e5 } }); await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Tra un mese', regola: { tipo: 'una', quando: Date.now() + 30 * 864e5 } });
    const l = await s.api('inizio', { agente: 'fryday' }); assert.equal(l.filter(x => x.tipo === 'agenda').length, 1); assert.match(l.find(x => x.tipo === 'agenda').titolo, /^Dentista (domani )?alle \d\d:\d\d$/); const r = l.find(x => x.tipo === 'chat'); assert.equal(r.va.chat, c.conv); assert.equal(r.testo, 'Conviene partire presto, prima delle otto.'); assert.ok(!(await s.api('inizio', { agente: 'jarvis' })).some(x => x.tipo === 'chat'), 'ognuno riprende le sue chat');
    const a = await s.api('sistemi'), o = a.find(x => x.nome === 'Ollama'); assert.deepEqual([o.ok, o.detto], [true, '2 modelli']); assert.equal(a.find(x => /Gemini/.test(x.nome)).detto, 'chiave presente'); f.chiudi(); const b = (await s.api('sistemi')).find(x => x.nome === 'Ollama'); assert.deepEqual([b.ok, b.detto], [false, 'spento']);
  } finally { await s.chiudi(); f.chiudi(); }
});
test('le novità: si annunciano a chi c\'era già, si segnano viste, e l\'agente le sa raccontare', async () => {
  const { NOVITA } = await import('../server/novita.js'), f = await finto(() => ({ testo: 'Ciao.' })), s = await avvia({ config: conOllama(f, { novitaViste: '3.8.1' }) }); try {
    assert.ok(!(await s.api('inizio', { agente: 'fryday' })).some(x => x.tipo === 'novita'), 'alla prima chat non c\'è un prima'); await s.chiedi('ciao'); const c = (await s.api('inizio', { agente: 'fryday' })).find(x => x.tipo === 'novita'); assert.match(c.titolo, /^\d+ novità da provare$/); assert.ok(c.testo.startsWith(NOVITA.map(x => x[1]).filter(x => x !== 'Novità').slice(0, 3).join(', '))); const n = await s.api('novita'); assert.equal(n.lista.find(x => x.v === '3.8.0').nuova, false); assert.equal(n.lista.find(x => x.v === '3.9.0').nuova, true);
    await s.api('novita_viste'); assert.ok(!(await s.api('novita')).lista.some(x => x.nuova)); assert.ok(!(await s.api('inizio', { agente: 'fryday' })).some(x => x.tipo === 'novita'));
    for (const [v, t, voci] of NOVITA) { assert.match(v, /^\d+\.\d+\.\d+$/); assert.ok(t && voci.length); for (const [, testo, p] of voci) assert.ok(testo.length > 20 && (p === null || ['scrivi', 'vista', 'impostazioni', 'apri'].includes(Object.keys(p)[0]))); }
  } finally { await s.chiudi(); f.chiudi(); }
});
test('alle domande su di sé arrivano i fatti, non quello che un modello immagina', async () => {
  const f = await finto(() => ({ testo: 'Ecco.' })), s = await avvia({ config: conOllama(f) }), ult = async t => { await s.chiedi(t); return f.richieste.findLast(r => r.messages.at(-1).role === 'user').messages.at(-1).content; }; try {
    assert.match(await ult('Cosa c\'è di nuovo? Che cosa hai imparato stanotte?'), /fatti veri[^]*alla versione \d+\.\d+\.\d+/); assert.match(await ult('Su quale modello stai girando?'), /stai usando Ollama[^]*modello /); assert.match(await ult('Cosa hai fatto stanotte mentre dormivo?'), /Il diario è vuoto/); for (const t of ['Ci sono novità su Marte?', 'Che modello di auto mi consigli?', 'Cosa hai mangiato?']) assert.doesNotMatch(await ult(t), /fatti veri/, t);
  } finally { await s.chiudi(); f.chiudi(); }
});
