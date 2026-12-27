// La mappa neurale: i fili non sono un disegno, decidono chi può lavorare con chi.
import test from 'node:test'; import assert from 'node:assert/strict';
import { avvia, finto, conOllama } from './aiuto.js';
import { db } from '../server/db.js'; import { catalogo } from '../server/strumenti/index.js'; import * as cervello from '../server/cervello.js'; import * as rete from '../server/rete.js'; import { emetti } from '../server/bus.js'; import { LIBERI } from '../server/agente.js';
const f = (a, b) => rete.fili().find(x => x.a === a && x.b === b || x.a === b && x.b === a);
const strumenti = r => rete.dote(r).strumenti, pulita = () => { db.exec('DELETE FROM rete_fili; DELETE FROM rete_moduli; DELETE FROM rete_storia'); try { rete.annulla(-1); } catch {} };

test('in partenza ogni parte ha i suoi strumenti e Friday li ha tutti', () => {
  assert.ok(catalogo().length > 30); for (const [r, d] of Object.entries(cervello.DOTI)) assert.deepEqual([...strumenti(r)].sort(), d.strumenti.filter(n => catalogo().some(t => t.name === n)).sort(), r);
  assert.deepEqual(rete.dote('ragione').chiede.sort(), ['codice', 'memoria', 'ricerca']); assert.deepEqual(rete.dote('memoria').chiede || [], [], 'chi risponde non fa domande'); assert.equal(rete.chiamabili().length, 6); assert.equal(LIBERI().length, catalogo().length);
});
test('un filo tirato a mano dà davvero lo strumento, uno tolto lo toglie, e si torna indietro', () => {
  pulita(); assert.ok(!strumenti('memoria').includes('cerca_web')); const r = rete.collega('memoria', 'strumento:cerca_web'); assert.match(r.effetto, /può usare/); assert.ok(strumenti('memoria').includes('cerca_web')); assert.ok(f('memoria', 'strumento:cerca_web').f < 0.35, 'nasce sottile');
  assert.ok(rete.scollega('memoria', 'strumento:cerca_web')); assert.ok(!strumenti('memoria').includes('cerca_web'));
  assert.ok(rete.scollega('ricerca', 'strumento:cerca_web')); assert.ok(!strumenti('ricerca').includes('cerca_web')); rete.annulla(rete.cambiamenti(1)[0].id); assert.ok(strumenti('ricerca').includes('cerca_web')); assert.throws(() => rete.annulla(1e6));
});
test('staccare una parte da Friday la toglie dal lavoro; staccare uno strumento lo toglie a Friday', () => {
  pulita(); rete.scollega('coordinatore', 'critico'); assert.ok(!rete.chiamabili().some(r => r.id === 'critico')); assert.ok(!cervello.strumentiCervello()[0].parameters.properties.compiti.items.properties.regione.enum.includes('critico'));
  assert.throws(() => cervello.prepara([{ regione: 'critico', titolo: 'x', compito: 'x' }], { metodo: 'verifica' }, { origine: 'app', richiesta: 'x' })); const l = cervello.prepara([{ regione: 'ricerca', titolo: 'x', compito: 'cerca x' }], { metodo: 'verifica' }, { origine: 'app', richiesta: 'x' }); assert.equal(l.length, 1, 'non torna da solo come controllo automatico');
  rete.scollega('coordinatore', 'strumento:cestina'); assert.ok(!LIBERI().some(t => t.name === 'cestina')); rete.collega('coordinatore', 'strumento:cestina'); assert.ok(LIBERI().some(t => t.name === 'cestina'));
  for (const r of ['ragione', 'codice', 'ricerca', 'memoria', 'visione']) rete.scollega('coordinatore', r); assert.deepEqual(cervello.strumentiCervello(), []); pulita();
});
test('ciò che lavora insieme si lega di più, ciò che non serve torna indietro, un filo bloccato non cambia', () => {
  pulita(); rete.avvia(); const prima = f('ricerca', 'strumento:leggi_pagina').f; for (let i = 0; i < 5; i++) { emetti('strumento.fine', { giro: 'g1', nodo: 'ricerca', nome: 'cerca_web', ok: true }); emetti('strumento.fine', { giro: 'g1', nodo: 'ricerca', nome: 'leggi_pagina', ok: true }); }
  assert.ok(f('ricerca', 'strumento:leggi_pagina').f > prima + 0.1); assert.ok(f('strumento:cerca_web', 'strumento:leggi_pagina'), 'nasce un filo tra due strumenti usati di seguito'); emetti('strumento.fine', { giro: 'g1', nodo: 'ricerca', nome: 'cerca_drive', ok: false }); assert.ok(!f('strumento:cerca_drive', 'strumento:leggi_pagina'), 'un errore non insegna niente');
  emetti('strumento.fine', { giro: 'g2', nodo: 'sub:Prova', nome: 'inesistente', ok: true }); const forte = f('ricerca', 'strumento:leggi_pagina').f; db.exec(`UPDATE rete_fili SET visto=visto-${21 * 864e5}, quando=quando-${21 * 864e5}`); const dopo = f('ricerca', 'strumento:leggi_pagina').f; assert.ok(Math.abs(dopo - (prima + (forte - prima) / 2)) < 0.01, 'metà dopo tre settimane');
  db.exec(`UPDATE rete_fili SET visto=visto-${400 * 864e5}`); assert.ok(!f('strumento:cerca_web', 'strumento:leggi_pagina')); assert.ok(Math.abs(f('ricerca', 'strumento:leggi_pagina').f - prima) < 0.01, 'la base resta');
  rete.blocca('ricerca', 'strumento:cerca_web'); const b = f('ricerca', 'strumento:cerca_web'); emetti('strumento.fine', { giro: 'g3', nodo: 'ricerca', nome: 'cerca_web', ok: true }); assert.equal(f('ricerca', 'strumento:cerca_web').f, b.f); assert.throws(() => rete.scollega('ricerca', 'strumento:cerca_web', 'friday'), /bloccato/); rete.blocca('ricerca', 'strumento:cerca_web', false); assert.ok(!f('ricerca', 'strumento:cerca_web').bloccato);
});
test('un filo tirato da te non sparisce col tempo, uno di Friday sì', () => {
  pulita(); const a = rete.crea({ nome: 'Uno', compito: 'x', con: ['coordinatore'] }), b = rete.crea({ nome: 'Due', compito: 'x', con: ['coordinatore'] }, 'friday'); db.exec(`UPDATE rete_fili SET visto=visto-${500 * 864e5}, quando=quando-${500 * 864e5}`); assert.ok(!rete.sciolto(a.id)); assert.ok(f('coordinatore', a.id).f >= 0.29); assert.ok(rete.sciolto(b.id), 'torna sciolto: qualcuno deciderà'); pulita();
});
test('Friday non rimette ciò che hai tolto tu, e i fili senza effetto non si possono tirare', () => {
  pulita(); rete.scollega('codice', 'strumento:esegui_comando'); assert.throws(() => rete.collega('codice', 'strumento:esegui_comando', 'friday'), /tolto l'utente/); rete.collega('codice', 'strumento:esegui_comando'); assert.ok(strumenti('codice').includes('esegui_comando')); assert.throws(() => rete.scollega('coordinatore', 'ricerca', 'friday')); assert.throws(() => rete.collega('codice', 'codice')); assert.throws(() => rete.collega('codice', 'strumento:non_esiste')); const s = rete.tutti().filter(x => x.tipo === 'skill'); assert.throws(() => rete.collega(s[0].id, s[1].id), /aiutarsi/);
});
test('un modulo nasce sciolto, collegato lavora, e la mappa lo mostra', () => {
  pulita(); const m = rete.crea({ nome: 'Prisma', compito: 'Guarda un problema da un lato che nessuno considera.' }, 'friday'); assert.equal(m.id, 'modulo:prisma'); assert.ok(rete.sciolto(m.id)); assert.ok(!rete.chiamabili().some(r => r.id === m.id)); const mp = rete.mappa(); assert.ok(mp.pezzi.some(x => x.id === m.id)); assert.ok(mp.pezzi.length <= 44 && mp.fili.every(x => mp.pezzi.some(y => y.id === x.a) && mp.pezzi.some(y => y.id === x.b)));
  rete.collega('coordinatore', m.id); rete.collega(m.id, 'strumento:cerca_web'); assert.deepEqual(strumenti(m.id), ['cerca_web']); assert.ok(rete.chiamabili().some(r => r.id === m.id)); assert.match(cervello.istruzioniCervello('sempre', {}), /modulo:prisma/); const d = rete.dettagli(m.id); assert.equal(d.fili.length, 2); assert.ok(d.fili.every(x => x.effetto));
  assert.throws(() => rete.crea({ nome: 'prisma', compito: 'x' })); assert.throws(() => rete.crea({ nome: 'Codice', compito: 'x' })); rete.togli(m.id, 'friday'); assert.ok(!rete.modulo(m.id)); rete.annulla(rete.cambiamenti(1)[0].id); assert.equal(rete.dettagli(m.id).fili.length, 2, 'torna con i suoi fili');
  const mio = rete.crea({ nome: 'Mio', compito: 'x' }); assert.throws(() => rete.togli(mio.id, 'friday')); pulita();
});
test('dal programma: il modulo collegato risponde davvero, con le sue istruzioni e solo i suoi strumenti', async () => {
  const f = await finto(j => { const s = j.messages[0].content, u = j.messages.at(-1); if (s.includes('Sei la regione "Prisma"')) return { testo: 'Visto di lato, il problema è la durata: 12 giorni.' }; if (u.role === 'tool') return { testo: 'Risposta finale' }; if (/titolo/i.test(s) && !j.tools) return { testo: 'T' }; return { chiamate: [['consulta_regioni', { compiti: [{ regione: 'modulo:prisma', titolo: 'Di lato', compito: 'Guarda il problema' }] }]] }; });
  const m = await avvia({ config: conOllama(f, { cervello: { modo: 'sempre' } }) }); try {
    await m.api('rete_crea', { nome: 'Prisma', compito: 'Guarda i problemi di lato.', con: ['coordinatore', 'strumento:cerca_web'], modello: 'ollama:veloce:9b' }); await m.aspetta(e => e.tipo === 'rete' && e.cosa.fa === 'crea'); await m.chiedi('Guarda questo problema di lato');
    const r = f.richieste.find(x => x.messages[0].content.includes('Sei la regione "Prisma"')); assert.ok(r, 'il modulo ha lavorato'); assert.match(r.messages[0].content, /Guarda i problemi di lato/); assert.deepEqual(r.tools.map(t => t.function.name).filter(n => n !== 'chiedi_regione'), ['cerca_web']);
    assert.ok((await m.api('rete')).pezzi.some(x => x.id === 'modulo:prisma')); assert.ok((await m.api('avvio')).assegnazione['modulo:prisma']);
  } finally { await m.chiudi(); f.chiudi(); }
});
test('fermare tutto: niente parte da solo finché non si riparte, ma a te risponde ancora', async () => {
  const f = await finto(() => ({ testo: 'Eccomi' })), m = await avvia({ config: conOllama(f) }); try {
    await m.api('arresto'); await m.aspetta(e => e.tipo === 'arresto' && e.fermo); assert.ok((await m.api('avvio')).config.fermo); await m.chiedi('ciao'); assert.ok(f.richieste.length); await assert.rejects(m.api('prova_chiamata')); assert.equal(await m.api('riparti'), true); await m.aspetta(e => e.tipo === 'arresto' && e.fermo === false); assert.ok(!(await m.api('avvio')).config.fermo);
  } finally { await m.chiudi(); f.chiudi(); }
});
test('un modulo si chiama per nome, si propone per il lavoro suo, impara e tiene il conto di come va', () => {
  pulita(); const m = rete.crea({ nome: 'Bolletta', compito: 'Legge le bollette di luce e gas, confronta i consumi con i mesi prima e trova gli aumenti.', con: ['coordinatore', 'strumento:leggi_file'] });
  assert.deepEqual(rete.nominati('chiedi a Bolletta se questo mese ho speso di più').map(x => x.id), [m.id]); assert.deepEqual(rete.nominati('ho ricevuto la bolletta della luce'), [], 'la parola da sola non è un ordine'); assert.deepEqual(rete.adatti('confronta i consumi di gas con i mesi scorsi').map(x => x.id), [m.id]); assert.deepEqual(rete.adatti('che ore sono'), []);
  rete.ritocca(m.id, { istruzioni: 'Riporta sempre i kWh.' }, 'entropia', 'prova'); assert.match(rete.dote(m.id).prompt, /Legge le bollette.*Riporta sempre i kWh/); assert.equal(rete.cambiamenti(1)[0].chi, 'entropia'); assert.throws(() => rete.ritocca(m.id, { compito: 'altro' }, 'friday'), /dell'utente/); rete.annulla(rete.cambiamenti(1)[0].id); assert.doesNotMatch(rete.dote(m.id).prompt, /kWh/);
  rete.esito(m.id, true); rete.esito(m.id, false); rete.esito('ricerca', true); const d = rete.dettagli(m.id); assert.deepEqual([d.usi, d.bene, d.male], [2, 1, 1]); for (let i = 0; i < 4; i++) rete.esito(m.id, false); assert.deepEqual(rete.adatti('confronta i consumi di gas con i mesi scorsi'), [], 'chi sbaglia quasi sempre non si propone più');
  const l = rete.suggerisci('Cerca sul web i prezzi dei voli e li confronta'); assert.equal(l[0].id, 'coordinatore'); assert.ok(l.length > 1 && l.length <= 5 && l.some(x => /cerca_web|ricerca/.test(x.id)), JSON.stringify(l)); for (const x of l.slice(1)) assert.ok(rete.effetto('codice', x.id) || x.id === 'codice'); assert.deepEqual(rete.suggerisci('  '), []); pulita();
});
test('chiamato per nome un modulo lavora anche con il cervello su Singolo', async () => {
  const f = await finto(j => { const s = j.messages[0].content, u = j.messages.at(-1); if (s.includes('Sei la regione "Prisma"')) return { testo: 'Di lato si vede che mancano 12 giorni.' }; if (u.role === 'tool') return { testo: 'Mancano 12 giorni' }; if (/titolo/i.test(s) && !j.tools) return { testo: 'T' }; return j.tools?.some(t => t.function.name === 'consulta_regioni') ? { chiamate: [['consulta_regioni', { compiti: [{ regione: 'modulo:prisma', titolo: 'Di lato', compito: 'Guarda il problema' }] }]] } : { testo: 'da solo' }; });
  const m = await avvia({ config: conOllama(f, { cervello: { modo: 'singolo' } }) }); try {
    await m.api('rete_crea', { nome: 'Prisma', compito: 'Guarda i problemi di lato.', con: ['coordinatore'], modello: 'ollama:veloce:9b' }); await m.chiedi('ciao, tutto bene?'); assert.ok(!f.richieste.some(r => r.tools?.some(t => t.function.name === 'consulta_regioni')), 'su Singolo il cervello resta chiuso'); await m.chiedi('chiedi a Prisma quanto manca');
    const p = f.richieste.find(r => /chiedi a Prisma/.test(r.messages.at(-1).content)); assert.match(p.messages.at(-1).content, /ha chiamato per nome "Prisma"/); assert.ok(f.richieste.some(x => x.messages[0].content.includes('Sei la regione "Prisma"'))); const d = await m.api('rete_pezzo', { id: 'modulo:prisma' }); assert.deepEqual([d.usi, d.bene], [1, 1]); assert.deepEqual((await m.api('avvio')).moduli.map(x => x.nome), ['Prisma']);
  } finally { await m.chiudi(); f.chiudi(); }
});
