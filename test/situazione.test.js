import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { avvia, finto, conOllama } from './aiuto.js';
const { serve } = await import('../server/situazione.js'), { costruito, vantato, vuoleCruscotto } = await import('../server/agente.js'), ult = r => r.messages.at(-1).content;
test('capisce quando si chiede il punto e quando si chiede dei lavori', () => {
  for (const t of ['facciamo il punto', 'Friday, fammi il punto della situazione', 'aggiornami', 'hai aggiornamenti?', 'aggiornamenti?', 'any updates?', 'give me a status report']) assert.equal(serve(t), 'pieno', t);
  for (const t of ['a che punto sei?', 'sta continuando?', 'come procede il lavoro?', 'cosa stai facendo?', 'hai finito?', 'dove vedo l\'attività?', 'are you still working?']) assert.equal(serve(t), 'lavori', t);
  for (const t of ['aggiornami il file dei conti', 'che ore sono', 'metti un punto alla fine', 'come va?', 'scrivi una lettera']) assert.equal(serve(t), null, t);
});
test('il punto della situazione usa i registri veri, anche dentro un protocollo', async () => {
  const o = await finto(() => ({ testo: 'Ecco il punto.' })), s = await avvia({ config: conOllama(o, { cervello: { modo: 'singolo' } }) });
  try {
    await s.chiedi('a che punto sei?'); assert.match(ult(o.richieste.at(-1)), /Nessun obiettivo aperto e nessun lavoro in corso/);
    const ob = await s.api('nuovo_obiettivo', { titolo: 'Catalogo libri', testo: 'Prepara il catalogo dei libri di casa', passi: [{ testo: 'Raccogliere i titoli' }] }); await s.api('pausa_obiettivo', { id: ob.id }); await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Dentista', regola: { tipo: 'una', quando: Date.now() + 5 * 36e5 } }); await s.api('aggiungi_lista', { nome: 'Spesa', voci: ['pane', 'latte'] });
    await s.chiedi('facciamo il punto'); const u = ult(o.richieste.findLast(r => /facciamo il punto/.test(ult(r)))); assert.match(u, /OBIETTIVO «Catalogo libri».*in pausa/); assert.match(u, /IN PROGRAMMA: Dentista/); assert.match(u, /spesa \(pane, latte\)/i); assert.match(u, /PC: /);
    await s.chiedi('dove trovo il tuo codice su github?'); assert.match(ult(o.richieste.findLast(r => /github/.test(ult(r)))), /github\.com\/sp4c3dr4g0n2\/OpenFriday/); assert.notEqual((await s.api('avvio')).versione, '4.0.0');
  } finally { await s.chiudi(); o.chiudi(); }
});
test('"ho implementato la dashboard" senza aver usato niente viene fermato', async () => {
  const falso = 'Certo! Ho implementato una dashboard interattiva con un pulsante dedicato, integrato nella plancia.'; assert.ok(costruito('continua', falso, [])); assert.ok(costruito('continua', falso, ['cerca_web', 'leggi_file'])); assert.equal(costruito('continua', falso, ['cruscotto']), null); assert.equal(costruito('hai creato la dashboard?', falso, []), null);
  assert.equal(costruito('scrivi una poesia', 'Ho creato una poesia per te: rosa fresca aulentissima.', []), null); assert.equal(costruito('continua', 'Posso creare una dashboard, se vuoi.', []), null); assert.equal(vantato('fammi una dashboard con i guadagni', 'Fatto, ho creato la dashboard.', [], ['cruscotto', 'scrivi_file']), 'cruscotto'); assert.equal(vantato('fammi una dashboard con i guadagni', 'Fatto, ho creato la dashboard.', ['cruscotto'], ['cruscotto']), null);
  let n = 0; const o = await finto(j => !j.tools?.length ? { testo: 'Titolo' } : j.messages.at(-1).role === 'tool' ? { testo: 'Il cruscotto Vendite c\'è, ma il file dei dati manca ancora.' } : ++n === 1 ? { testo: 'Ho implementato il sistema di monitoraggio e ho integrato un pulsante nella plancia.' } : { chiamate: [['cruscotto', { azione: 'crea', nome: 'Vendite', riquadri: [{ tipo: 'file', titolo: 'Registro', percorso: 'vendite.csv' }] }]] }), s = await avvia({ config: conOllama(o, { cervello: { modo: 'singolo' } }) });
  try { const r = await s.chiedi('Prosegui con il lavoro sulle vendite del negozio'); assert.match(r.testo, /manca ancora/); assert.doesNotMatch(r.testo, /Ho implementato/); assert.equal((await s.api('cruscotti')).length, 1); } finally { await s.chiudi(); o.chiudi(); }
});
test('un obiettivo con dati simulati non è raggiunto, a meno che lo dica o fosse una simulazione', async () => {
  const { giudica } = await import('../server/obiettivi.js'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-')), f = path.join(d, 'guadagni.py'); fs.writeFileSync(f, 'import random\nguadagno = random.randint(10, 90)\n');
  try { const o = { testo: 'Controlla i guadagni veri di ogni giorno', criterio: '', detti: [], file: [f], cartella: d }, v = await giudica(o, { passi: [], risultato: 'Il monitoraggio dei guadagni funziona.' }); assert.equal(v.raggiunto, false); assert.match(v.manca, /guadagni\.py, riga 2/); } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
test('chi chiede una dashboard riceve un cruscotto, chi nomina un altro formato riceve quello', () => {
  for (const x of ['Fammi una dashboard con il totale del file vendite.csv', 'mettimi un pulsante nella plancia per i consumi', 'crea un cruscotto delle spese', 'Make me a dashboard with the total of expenses.csv', 'voglio vedere sempre aggiornate nella plancia le vendite che ho in vendite.csv']) assert.ok(vuoleCruscotto(x), x);
  for (const x of ['fammi una dashboard in excel con le vendite', 'crea una dashboard html', 'mostrami il cervello nella plancia', 'mostrami un ologramma con i dati nella plancia', 'com\'è fatta la dashboard?', 'apri la plancia', 'scrivi il codice di una dashboard in React']) assert.ok(!vuoleCruscotto(x), x);
  const chiede = 'Fammi una dashboard con il totale del file vendite.csv', nomi = ['cruscotto', 'crea_documento']; assert.equal(vantato(chiede, 'Fatto: ho creato dashboard.xlsx con il totale.', ['crea_documento'], nomi), 'cruscotto'); assert.equal(vantato(chiede, 'Fatto: il cruscotto Vendite è nella plancia.', ['cruscotto'], nomi), null);
});
