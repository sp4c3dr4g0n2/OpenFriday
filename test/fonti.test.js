import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { avvia, finto, conOllama } from './aiuto.js';
// Una persona finta con le cartelle in inglese, come su molti Linux usati in italiano.
const casa = fs.mkdtempSync('/tmp/persona-'); process.on('exit', () => fs.rmSync(casa, { recursive: true, force: true })); for (const d of ['Documents/Contratti', 'Downloads', '.config', 'dati']) fs.mkdirSync(path.join(casa, d), { recursive: true });
fs.writeFileSync(casa + '/.config/user-dirs.dirs', 'XDG_DOCUMENTS_DIR="$HOME/Documents"\nXDG_DOWNLOAD_DIR="$HOME/Downloads"\nXDG_MUSIC_DIR="$HOME/"\n'); fs.writeFileSync(casa + '/Documents/Contratti/affitto.md', '# Affitto\n\nIl conduttore può recedere con lettera raccomandata, almeno sei mesi prima della data di uscita.\n');
Object.assign(process.env, { HOME: casa, XDG_CONFIG_HOME: '', OPENFRYDAY_HOME: casa + '/dati' }); const { espandi, simili } = await import('../server/regole.js'), { promessa, senzaAnnuncio, nomiEsatti } = await import('../server/agente.js'), { correggiCitazioni } = await import('../server/libreria.js');
const con = async (copione, f) => { const o = await finto(copione), s = await avvia({ config: conOllama(o), env: { HOME: casa, XDG_CONFIG_HOME: '' } }); try { await f(s, o); } finally { await s.chiudi(); o.chiudi(); } };

test('"Documenti" è la cartella vera del PC, e un percorso sbagliato di poco suggerisce quello giusto', () => {
  assert.equal(espandi('~/Documenti/nota.txt'), casa + '/Documents/nota.txt'); assert.equal(espandi('~/scaricati'), casa + '/Downloads'); assert.equal(espandi('~/Musica/x'), casa + '/Musica/x'); assert.equal(espandi('~/altro/x'), casa + '/altro/x'); assert.equal(espandi('/etc/hosts'), '/etc/hosts');
  fs.mkdirSync(casa + '/Documenti'); assert.equal(espandi('~/Documenti/nota.txt'), casa + '/Documenti/nota.txt'); fs.rmdirSync(casa + '/Documenti');
  assert.match(simili('~/Documentsi/Contratti'), /Forse: .*\/Documents$/); assert.match(simili('~/Documents/Contrati/affitto.md'), /Documents\/Contratti/); assert.match(simili('~/Documents/zzz'), /ci sono: Contratti/); assert.equal(simili('~/Documents'), '');
});
test('un motore che risponde a caso non inquina la ricerca: restano solo le pagine a tema', async () => {
  const { pertinenti, cerca } = await import('../server/strumenti/web.js'), R = [['Synology Inc.', 'https://www.synology.com/it-it', 'Sito ufficiale'], ['Specifica - Vocabolario', 'https://vocabolario.example/specifica', 'Significato'], ['DS-223j', 'https://negozio.example/x', 'NAS']];
  assert.deepEqual(pertinenti('Synology DS223j prezzo', R).map(x => x[0]), ['DS-223j']); assert.deepEqual(pertinenti('treno Torino Roma prezzo', [['Treno', 'https://a.it', 'mezzo'], ['Treni Torino Roma', 'https://b.it', '']]).map(x => x[0]), ['Treni Torino Roma']); assert.equal(pertinenti('fotosintesi', [['Fotosintesi', 'https://c.it', '']]).length, 1);
  await assert.rejects(cerca('zzz', null, []), /non inventare dati/);
});
test('le cifre che nessuno ha trovato si riconoscono; i conti no; una fonte che non c\'entra perde il collegamento', async () => {
  const { inventati } = await import('../server/controllo.js'), { attinenti } = await import('../server/collegamenti.js'), { comuni } = await import('../server/libreria.js');
  assert.equal(inventati('Costa 170 €, 230 € o 300 €, e consuma 12 W.', 'niente trovato', '').length, 4); assert.deepEqual(inventati('In tre andata e ritorno 143,40 €, a testa 47,80 €, a tratta 23,90 €.', 'biglietto 23,90 €', 'biglietto 23,90 €'), []); assert.deepEqual(inventati('Costa 40 €.', '', ''), []);
  const p = new Map([['https://www.treccani.it/vocabolario/specifica/', { titolo: 'Specìfica - Vocabolario - Treccani', estratto: 'significato', testo: 'definizione', letta: true }], ['https://negozio.example/ds223j', { titolo: 'Synology DS223j', estratto: 'NAS a 195,99 €' }]]);
  assert.equal(attinenti('| Synology DS223j | 170 € [treccani.it](https://www.treccani.it/vocabolario/specifica/) | 195,99 € [negozio.example](https://negozio.example/ds223j) |', p, 'quale NAS Synology?', comuni), '| Synology DS223j | 170 € | 195,99 € [negozio.example](https://negozio.example/ds223j) |');
});
test('una ricerca che ridà le stesse pagine lo dice, invece di lasciar cercare ancora', async () => {
  const http = await import('node:http'), { cfg } = await import('../server/config.js'), web = (await import('../server/strumenti/web.js')).default.find(t => t.name === 'cerca_web'), srv = http.createServer((q, r) => r.end(JSON.stringify({ results: Array.from({ length: 8 }, (_, i) => ({ title: 'P' + i, url: `https://esempio.it/${/nuova/.test(q.url) ? 'n' : 'p'}${i}`, content: 'x' })) }))).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const prima = cfg.searxng; cfg.searxng = 'http://127.0.0.1:' + srv.address().port; try { const g = { pagine: new Map() }, cerca = async d => { const r = await web.esegui({ domanda: d }, g); for (const p of r.pagine) g.pagine.set(p.indirizzo, p); return r.nota; };
    assert.match(await cerca('difetti'), /^Sono solo estratti/); assert.match(await cerca('problemi'), /le avevi già trovate \(8 su 8\)/); assert.match(await cerca('nuova'), /^Sono solo estratti/); } finally { cfg.searxng = prima; srv.close(); }
});
test('mostrare un contenuto non è promettere un\'azione', () => {
  assert.ok(!promessa('Fatto! Ho creato `lista.txt` con:\n```\nmela\nfine\n```', ['scrivi_file'])); assert.ok(!promessa('Ecco lo script:\n\n```js\nx()\n```')); assert.ok(promessa('Creo il file:\n```\nx\n```')); assert.ok(promessa('Ora faccio così:'));
});
test('gli annunci restano mentre lavora, non nella risposta finale', () => con((j, n) => n === 1 ? { testo: 'Ho due ipotesi. Ora leggo il file:', chiamate: [['elenca_cartella', { percorso: '.' }]] } : n === 2 ? { testo: 'Cerco ancora un momento.', chiamate: [['elenca_cartella', { percorso: '.' }]] } : { testo: 'La cartella è vuota.' }, async s => {
  for (const [a, b] of [['Ecco il codice da salvare in `media.py`:', ''], ['Trovati 3 file. Li apro uno alla volta.', 'Trovati 3 file.'], ['Il totale è 12.\n\nControllo anche il secondo foglio…', 'Il totale è 12.'], ['Il totale è 12.', 'Il totale è 12.'], ['', '']]) assert.equal(senzaAnnuncio(a), b);
  assert.equal((await s.chiedi('guarda')).testo, 'Ho due ipotesi.\n\nLa cartella è vuota.'); assert.equal(s.eventi.filter(e => e.tipo === 'testo').map(e => e.testo).join(''), 'Ho due ipotesi. Ora leggo il file:\n\nCerco ancora un momento.\n\nLa cartella è vuota.');
}));
test('una chiamata a uno strumento scritta male si rigenera da sola', async () => {
  let n = 0, storte = 1; const o = http.createServer(async (q, r) => { let b = ''; for await (const d of q) b += d; if (q.url === '/api/tags') return r.end('{"models":[{"name":"m:9b","size":6e9}]}'); if (q.url === '/api/show') return r.end('{"capabilities":["completion","tools"]}'); if (q.url === '/api/ps') return r.end('{"models":[]}');
    n++; const u = JSON.parse(b).messages.at(-1); if (n <= storte) { r.write(JSON.stringify({ message: { content: 'Allora ' } }) + '\n'); return r.end(JSON.stringify({ error: 'expected element type <function> but have <parameter>' }) + '\n'); }
    r.end(JSON.stringify({ message: { content: u.role === 'tool' ? 'Vuota.' : '', tool_calls: u.role === 'tool' ? [] : [{ function: { name: 'elenca_cartella', arguments: { percorso: '.' } } }] }, done: true }) + '\n'); }); await new Promise(r => o.listen(0, '127.0.0.1', r));
  const s = await avvia({ config: { provider: { ollama: { url: 'http://127.0.0.1:' + o.address().port } } } }); try { assert.equal((await s.chiedi('guarda')).testo, 'Vuota.'); assert.equal(n, 3); n = 0; storte = 99; await s.chiedi('guarda ancora'); assert.match(s.eventi.find(e => e.tipo === 'errore').errore, /continua a scrivere male/); assert.equal(n, 4); } finally { await s.chiudi(); o.closeAllConnections(); o.close(); }
});
test('spostare in una cartella che non c\'è ancora la crea, se il posto esiste', () => con(() => ({ testo: 'ok' }), async s => {
  const x = d => s.api('salva_automazione', { nome: 'PDF', evento: { tipo: 'file', cartella: casa + '/Downloads', schema: '*.pdf' }, azione: { tipo: 'sposta', dest: d } }); await x('~/Documenti/PDF'); assert.ok(fs.existsSync(casa + '/Documents/PDF')); await assert.rejects(x('~/Documenti/Nuova/Altra'), /non esiste/); assert.ok(!fs.existsSync(casa + '/Documents/Nuova'));
}));
test('i nomi dei file dettati da Gemini tornano esatti', () => {
  const n = ['conta.py', 'spese_2026-01.xlsx', 'note'], c = t => nomiEsatti(t, n); assert.equal(c('Salvata in conta py. Usa Conta punto py oggi.'), 'Salvata in conta.py. Usa conta.py oggi.'); assert.equal(c('Apri spese 2026 01 xlsx'), 'Apri spese_2026-01.xlsx'); assert.equal(c('Apri spese underscore 2026 trattino 01 punto xlsx'), 'Apri spese_2026-01.xlsx');
  assert.equal(c('Racconta pyramid, le note e `conta py`.'), 'Racconta pyramid, le note e `conta py`.'); assert.equal(c('Il file /tmp/conta.py va bene'), 'Il file /tmp/conta.py va bene'); assert.equal(nomiEsatti('ciao', []), 'ciao');
});
test('i codici di fonte sbagliati tornano al brano giusto o spariscono', () => {
  const t = [{ id: 2, nome: 'affitto.md', testo: 'disdetta con raccomandata almeno sei mesi prima' }, { id: 5, nome: 'auto.md', testo: 'la polizza scade a marzo' }], c = x => correggiCitazioni(x, t);
  assert.equal(c('Serve la raccomandata sei mesi prima [L8].'), 'Serve la raccomandata sei mesi prima [L2].'); assert.equal(c('La polizza scade a marzo ([L9](auto.md)).'), 'La polizza scade a marzo ([L5]).'); assert.equal(c('Va bene [L5], e anche [L2, L5].'), 'Va bene [L5], e anche [L2, L5].');
  assert.equal(c('Va data la disdetta con raccomandata almeno sei mesi prima [L5].'), 'Va data la disdetta con raccomandata almeno sei mesi prima [L2].'); assert.equal(c('La raccomandata [L5].'), 'La raccomandata [L5].'); assert.equal(c('Ciao ([L77]).'), 'Ciao.'); assert.equal(c('```\na[L77]\n```'), '```\na[L77]\n```'); assert.equal(correggiCitazioni('Nulla [L3].', []), 'Nulla.');
});
test('una cartella inventata non fa sparire i documenti; senza codice si mostra la fonte da cui viene la risposta', () => con((j, n) => {
  const u = j.messages.at(-1); if (u.role !== 'tool') return { chiamate: [['cerca_libreria', { domanda: 'disdetta affitto recedere', cartella: '/Sp4c3/Documentsi/contratti, ~/Fatture' }]] }; return { testo: 'Devi recedere con lettera raccomandata almeno sei mesi prima.' };
}, async (s, o) => {
  await s.api('libreria_aggiungi', { cartella: casa + '/Documents' }); for (let i = 0; i < 60 && (await s.api('libreria')).documenti < 1; i++) await new Promise(r => setTimeout(r, 50));
  const r = await s.chiedi('Quanto preavviso per l\'affitto?'), x = r.messaggi.at(-1).extra, letto = o.richieste.at(-1).messages.at(-1).content; assert.match(letto, /sei mesi prima/); assert.match(letto, /da tutta la libreria/); assert.equal(x.fonti[0].nome, 'affitto.md'); assert.equal(x.citate, false); assert.ok(!('testo' in x.fonti[0]));
}));
test('un file che non esiste dice qual è quello vicino', () => con(j => { const u = j.messages.at(-1); return u.role === 'tool' ? { testo: u.content } : { chiamate: [['leggi_file', { percorso: '~/Documenti/Contrati/affitto.md' }]] }; }, async s => assert.match((await s.chiedi('leggi')).testo, /non esiste .*Contrati.*Forse: .*Documents\/Contratti/)));
