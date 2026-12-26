import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { avvia, finto, conOllama } from './aiuto.js';
test('collaudo: prova da sola ciò che può, chiede ciò che non può sapere, ricorda gli esiti e li dice a chi serve', async () => {
  const f = await finto(() => ({ testo: 'pronto' })), s = await avvia({ config: conOllama(f), env: { OPENFRYDAY_BRIEFING: '1' } });
  try {
    let l = await s.api('collaudo'); const ids = l.map(x => x.id); assert.ok(['ollama', 'archivio', 'microfono', 'telefono', 'mouse'].every(x => ids.includes(x))); assert.ok(!ids.includes('gemini') && !ids.includes('telegram'), 'non propone ciò che non è collegato'); assert.ok(l.every(x => !x.esito)); assert.match((await s.api('inizio', {})).find(x => x.tipo === 'collaudo').titolo, /Proviamo insieme/);
    assert.deepEqual(await s.api('collauda', { id: 'ollama' }), { esito: 'si', detto: '2 modelli pronti' }); assert.match((await s.api('collauda', { id: 'archivio' })).detto, /integro/); await s.api('salva_backup', { attivo: true }); await s.api('crea_backup'); assert.equal((await s.api('collauda', { id: 'archivio' })).esito, 'si'); await s.aspetta(e => e.tipo === 'collaudo' && e.id === 'archivio');
    const n = await s.api('collauda', { id: 'notifica' }); assert.equal(n.esito, 'chiedi'); assert.equal((await s.api('collaudo')).find(x => x.id === 'notifica').esito, undefined, 'finché non rispondi non vale'); await s.api('segna_collaudo', { id: 'notifica', esito: 'no', detto: 'Non compare' });
    await assert.rejects(s.api('collauda', { id: 'microfono' }), /pagina/); await assert.rejects(s.api('segna_collaudo', { id: 'inventata', esito: 'si' }), /inesistente/); await assert.rejects(s.api('segna_collaudo', { id: 'casse', esito: 'boh' }), /valido/);
    const c = (await s.api('inizio', {})).find(x => x.tipo === 'collaudo'); assert.equal(c.titolo, 'Da sistemare: Notifiche sul PC'); assert.deepEqual(c.va, { impostazioni: 'collaudo' }); await s.api('segna_collaudo', { id: 'notifica', esito: 'si' }); assert.ok(!(await s.api('inizio', {})).some(x => x.tipo === 'collaudo'), 'dopo la prima prova l\'invito sparisce');
    f.chiudi(); await s.api('salva_provider', { id: 'ollama', url: 'http://127.0.0.1:1' }); const r = await s.api('collauda', { id: 'ollama' }); assert.equal(r.esito, 'no'); assert.match(r.rimedio, /Impostazioni/); l = await s.api('collaudo'); assert.equal(l.find(x => x.id === 'ollama').esito, 'no');
  } finally { await s.chiudi(); f.chiudi(); }
});
test('dopo un aggiornamento le prove leggere si rifanno da sole e si avvisa solo di ciò che si è rotto', async () => {
  const f = await finto(() => ({ testo: 'pronto' })), s = await avvia({ config: { provider: { ollama: { url: 'http://127.0.0.1:1' } }, searxng: f.url }, env: { OPENFRYDAY_BRIEFING: '1', OPENFRYDAY_COLLAUDO: '300' } });
  try { const e = await s.aspetta(e => e.tipo === 'avviso' && /Controllo dopo l'aggiornamento/.test(e.testo), 30000); assert.match(e.testo, /Modelli sul PC: Ollama non risponde/); assert.doesNotMatch(e.testo, /Memoria e copie/); const l = await s.api('collaudo'); assert.equal(l.find(x => x.id === 'archivio').esito, 'si'); } finally { await s.chiudi(); f.chiudi(); }
});
test('nel programma installato ogni processo di servizio parte come tale, non come una seconda finestra', () => {
  const d = new URL('../server/', import.meta.url), l = fs.readdirSync(d, { recursive: true }).filter(f => f.endsWith('.js')); let visti = 0;
  for (const f of l) for (const r of fs.readFileSync(new URL(f, d), 'utf8').split('\n')) if (/(?<![.\w])fork\(/.test(r)) { visti++; assert.match(r, /daNodo\(|OPZ/, `${f}: fork senza ambiente`); } assert.ok(visti >= 3); assert.match(fs.readFileSync(new URL('sveglia.js', d), 'utf8'), /OPZ = \{[^}]*env: daNodo\(\)/);
});
