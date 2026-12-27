import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { avvia, finto, conOllama } from './aiuto.js';
test('riprova, modifica, ramo, in cima e annullamento dei file', async () => {
  const f = await finto((j, n) => { const u = j.messages.findLast(m => m.role === 'user').content; return /scrivi/.test(u) && j.messages.at(-1).role !== 'tool' ? { chiamate: [['scrivi_file', { percorso: 'a.txt', contenuto: 'nuovo' }]] } : { testo: 'risposta ' + n }; }), s = await avvia({ config: conOllama(f) });
  try {
    const m = await s.chiedi('ciao'), aspetta = async k => { for (let i = 0; i < 80; i++) { const x = (await s.api('apri', { id: m.conv })).messaggi; if (x.length === 2 && x[1].testo === k) return x; await new Promise(r => setTimeout(r, 50)); } throw new Error('risposta non arrivata: ' + k); };
    await s.api('riprova', { conv: m.conv, msg: m.messaggi[1].id }); await aspetta('risposta 2'); await s.api('riprova', { conv: m.conv, testo: 'altro' }); assert.equal((await aspetta('risposta 3'))[0].testo, 'altro');
    const r = await s.api('dirama', { conv: m.conv }); assert.equal((await s.api('apri', { id: r.id })).messaggi.length, 2); await s.api('fissa_conv', { id: m.conv, si: true }); assert.equal((await s.api('conversazioni', {}))[0].id, m.conv);
    fs.writeFileSync(path.join(s.lavoro, 'a.txt'), 'vecchio'); await s.chiedi('scrivi il file'); const F = path.join(s.lavoro, 'a.txt'); assert.equal(fs.readFileSync(F, 'utf8'), 'nuovo'); const c = await s.api('copie'); assert.equal(c.length, 1); await s.api('annulla_modifica', { id: c[0].id }); assert.equal(fs.readFileSync(F, 'utf8'), 'vecchio'); await assert.rejects(s.api('annulla_modifica', { id: c[0].id }), /già/);
    await s.api('salva_frasi', { frasi: [{ nome: 'x', testo: 'y' }] }); assert.equal((await s.api('avvio')).config.frasi.length, 1); assert.equal(await s.api('ferma_tutto'), 0);
  } finally { await s.chiudi(); f.chiudi(); }
});
test('NVIDIA: la chiave della versione 1 si collega da sola, non si vede, e se il servizio cade continua il modello locale', async () => {
  let giu = false; const viste = [], n = http.createServer(async (q, r) => { let b = ''; for await (const d of q) b += d; viste.push(q.headers.authorization); if (giu === 'muto') return; if (giu) { r.statusCode = 500; return r.end('guasto'); } r.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'dal cloud' } }] })}\n\ndata: [DONE]\n\n`); }); await new Promise(r => n.listen(0, '127.0.0.1', r));
  const v = fs.mkdtempSync('/tmp/v1-'), K = 'nvapi-' + 'x'.repeat(40); fs.writeFileSync(v + '/config.json', JSON.stringify({ providers: [{ id: 'nvidia', name: 'NVIDIA', base_url: `http://127.0.0.1:${n.address().port}`, api_key: K, model: 'm' }] }));
  const f = await finto(() => ({ testo: 'dal PC' })), s = await avvia({ config: conOllama(f), env: { OPENFRIDAY_VECCHIO: v, OPENFRIDAY_ATTESA: '600' } });
  try {
    const a = await s.api('avvio'); assert.ok(a.config.provider.nvidia.chiavePresente); assert.ok(!a.config.provider.gemini.chiavePresente); assert.ok(!JSON.stringify(a).includes(K)); assert.equal((await s.chiedi('ciao')).testo, 'dal cloud'); assert.equal(viste[0], 'Bearer ' + K);
    giu = 'muto'; assert.equal((await s.chiedi('ciao')).testo, 'dal PC'); assert.ok(s.eventi.some(e => e.tipo === 'avviso' && /Intanto risponde .+, sul PC/.test(e.testo))); giu = true; assert.equal((await s.chiedi('ciao')).testo, 'dal PC'); assert.ok(!JSON.stringify(s.eventi).includes(K)); await s.api('salva_provider', { id: 'nvidia', auto: false }); giu = false; assert.equal((await s.chiedi('ciao')).testo, 'dal PC');
  } finally { await s.chiudi(); f.chiudi(); n.close(); fs.rmSync(v, { recursive: true }); }
});
test('Brain Mode: il critico aspetta sempre il lavoro da controllare', async () => {
  const f = await finto(j => { const sis = j.messages[0].content; if (/regione "ragione"/.test(sis)) return { testo: 'CONVIENE NOLEGGIARE' }; if (/regione "critico"/.test(sis)) return { testo: /CONVIENE NOLEGGIARE/.test(j.messages[1].content) ? 'letto' : 'niente da leggere' }; return j.messages.at(-1).role === 'tool' ? { testo: j.messages.at(-1).content } : { chiamate: [['consulta_regioni', { compiti: [{ regione: 'ragione', compito: 'valuta' }, { regione: 'critico', compito: 'controlla' }] }]] }; }), s = await avvia({ config: conOllama(f) });
  try { await s.api('rete_collega', { a: 'coordinatore', b: 'critico' }); assert.match((await s.chiedi('valuta', { cervello: true })).testo, /\(critico\)\nletto/); } finally { await s.chiudi(); f.chiudi(); }
});
test('Brain Mode: il codice scritto dal coordinatore da solo passa comunque dal critico, una volta', async () => {
  let esito = 'Con un file vuoto divide per zero.', letti = 0, detto = ''; const f = await finto(j => {
    if (/regione "critico"/.test(j.messages[0].content)) { letti++; assert.match(j.messages[1].content, /def media/); return { testo: esito }; } const u = j.messages.at(-1);
    if (/mai provato/.test(u.content)) return { testo: detto }; if (u.role === 'tool') return { testo: detto = /or 1/.test(JSON.stringify(j.messages.at(-2))) ? 'Ora gestisce il file vuoto.' : 'Fatto.' }; return { chiamate: [['scrivi_file', { percorso: 'media.py', contenuto: /Un revisore/.test(u.content) ? 'def media(l):\n    return sum(l) / (len(l) or 1)\n' : 'def media(l):\n    return sum(l) / len(l)\n' }]] };
  }), s = await avvia({ config: conOllama(f) });
  try {
    assert.equal((await s.chiedi('scrivi media.py', { cervello: true })).testo, 'Ora gestisce il file vuoto.', 'la risposta corretta prende il posto di quella sbagliata'); assert.equal(letti, 1); assert.match(fs.readFileSync(s.lavoro + '/media.py', 'utf8'), /or 1/); assert.ok(s.eventi.some(e => e.tipo === 'segnale' && e.da === 'critico'));
    esito = 'OK.'; assert.equal((await s.chiedi('scrivi media.py', { cervello: true })).testo, 'Fatto.'); assert.equal(letti, 2); assert.equal((await s.chiedi('scrivi media.py', { cervello: 'singolo' })).testo, 'Fatto.'); assert.equal(letti, 2, 'con un modello solo nessuna rilettura'); assert.equal((await s.chiedi('scrivi media.py', { cervello: 'auto' })).testo, 'Fatto.'); assert.equal(letti, 3, 'in automatico si rilegge il codice che nessuno ha eseguito');
  } finally { await s.chiudi(); f.chiudi(); }
});
test('ogni strumento ha un nome che una persona capisce', async () => {
  const { GRUPPI } = await import('../server/strumenti/index.js'), { azione, noto, interno, dettagli } = await import('../server/nomi.js');
  for (const t of Object.values(GRUPPI).flat()) { assert.ok(noto(t.name), `manca il nome di ${t.name} in server/nomi.js`); assert.ok(!interno(t.name)); }
  assert.ok(interno('consulta_regioni')); assert.equal(azione('cerca_web'), 'Cerca sul web'); assert.equal(azione('github_apri_issue'), 'Github apri issue');
  assert.equal(dettagli({ comando: 'rm a.txt', cartella: '/x', attesa: 5, vuoto: '' }), 'rm a.txt\ncartella: /x\nattesa: 5'); assert.match(dettagli({ contenuto: 'y'.repeat(50) }, 20), /… e altri 41 caratteri$/);
});
