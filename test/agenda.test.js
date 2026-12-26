import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { DatabaseSync } from 'node:sqlite'; import { avvia, finto, conOllama } from './aiuto.js';
process.env.OPENFRYDAY_HOME = fs.mkdtempSync('/tmp/agenda-'); const ag = await import('../server/agenda.js'); process.on('exit', () => fs.rmSync(process.env.OPENFRYDAY_HOME, { recursive: true, force: true }));
const T = s => new Date(s).getTime();
test('calcolo della prossima volta, ora legale compresa', () => {
  const g = (ora, giorni) => ({ tipo: 'giorni', ora, giorni }), ogni = [1, 2, 3, 4, 5, 6, 7];
  assert.equal(ag.prossima(g('08:00', ogni), T('2026-12-25T07:00')), T('2026-12-25T08:00')); assert.equal(ag.prossima(g('08:00', ogni), T('2026-12-25T08:00')), T('2026-12-26T08:00'));
  assert.equal(ag.prossima(g('09:30', [1]), T('2026-12-25T10:00')), T('2026-12-28T09:30')); assert.equal(ag.prossima(g('09:30', [5]), T('2026-12-25T10:00')), T('2027-01-01T09:30'));
  assert.equal(new Date(ag.prossima(g('08:00', ogni), T('2027-03-27T12:00'))).getHours(), 8); assert.equal(ag.prossima({ tipo: 'una', quando: 5 }, 10), null);
  assert.equal(ag.prossima({ tipo: 'ogni', minuti: 10 }, 1000, 1000), 601000); assert.equal(ag.prossima({ tipo: 'ogni', minuti: 10 }, 99e6, 0), 99e6 + 600000);
  assert.throws(() => ag.salva({ tipo: 'promemoria', titolo: 'x', regola: { tipo: 'ogni', minuti: 1 } }), /5 minuti/); assert.throws(() => ag.salva({ tipo: 'promemoria', titolo: 'x', regola: { tipo: 'una', quando: '2020-01-01' } }), /passata/); assert.throws(() => ag.salva({ tipo: 'compito', titolo: 'x', regola: g('08:00') }), /cosa deve fare/);
});
const anticipa = (s, id, ms) => { const d = new DatabaseSync(path.join(s.casa, 'fryday.db')); d.exec('PRAGMA busy_timeout=3000'); d.prepare(`UPDATE agenda SET prossima=?1, regola=CASE WHEN json_extract(regola,'$.tipo')='una' THEN json_set(regola,'$.quando',?1) ELSE regola END WHERE id=?2`).run(Date.now() - ms, id); d.close(); };
test('compito programmato: parte da solo, non rivede la storia, non può programmare altro', async () => {
  const f = await finto((j, n) => n === 1 ? { chiamate: [['programma', { tipo: 'compito', titolo: 'Meteo', compito: 'Dimmi il meteo', ora: '08:00' }]] } : n === 2 ? { testo: 'Programmato.' } : n === 3 ? { chiamate: [['programma', { tipo: 'promemoria', titolo: 'catena', tra_minuti: 5 }]] } : { testo: 'Oggi sole.' }), s = await avvia({ config: conOllama(f) });
  try {
    await s.chiedi('ogni mattina alle 8 dimmi il meteo'); const [x] = await s.api('agenda'); assert.equal(x.titolo, 'Meteo'); assert.deepEqual(x.regola, { tipo: 'giorni', ora: '08:00', giorni: [1, 2, 3, 4, 5, 6, 7] });
    anticipa(s, x.id, 1000); const a = await s.aspetta(e => e.tipo === 'agenda.avviso'); assert.match(a.testo, /Oggi sole/); const l = await s.api('agenda'); assert.equal(l.length, 1, 'nessuna catena'); assert.equal(l[0].esito, 'riuscita'); assert.ok(l[0].prossima > Date.now());
    assert.match(JSON.stringify(f.richieste.at(-1).messages), /non può crearne altri/); assert.equal((await s.api('apri', { id: 'agenda:' + x.id })).messaggi.length, 2);
    anticipa(s, x.id, 20 * 3600e3); await s.aspetta(e => e.tipo === 'agenda' && /saltata/.test(e.agenda[0].esito || ''));
  } finally { await s.chiudi(); f.chiudi(); }
});
test('promemoria: avvisa una volta e poi si spegne, anche se il PC era spento', async () => { const s = await avvia(); try {
  const x = await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Dentista', regola: { tipo: 'una', quando: Date.now() + 3600e3 } }); anticipa(s, x.id, 20 * 3600e3); const e = await s.aspetta(e => e.tipo === 'agenda.avviso'); assert.match(e.testo, /PC era spento/); await new Promise(r => setTimeout(r, 500)); assert.equal(s.eventi.filter(e => e.tipo === 'agenda.avviso').length, 1); assert.equal((await s.api('agenda'))[0].attiva, false);
} finally { await s.chiudi(); } });
test('documenti: testo, DOCX, nomi pericolosi, taglio, nessuna conferma con autonomia piena', async () => {
  const f = await finto((j, n) => n === 2 ? { chiamate: [['esegui_comando', { comando: 'echo ciao' }]] } : { testo: 'letto' }), s = await avvia({ config: conOllama(f) }), b = t => Buffer.from(t).toString('base64');
  try {
    const d = fs.mkdtempSync('/tmp/docx-'); fs.mkdirSync(d + '/word'); fs.writeFileSync(d + '/word/document.xml', '<w:p><w:t>Fattura &amp; saldo 42</w:t></w:p>'); execFileSync('python3', ['-c', 'import zipfile;z=zipfile.ZipFile("a.docx","w");z.write("word/document.xml")'], { cwd: d });
    await s.chiedi('che dice?', { documenti: [{ nome: '../../fuga.txt', data: b('contenuto uno') }, { nome: 'a.docx', data: fs.readFileSync(d + '/a.docx').toString('base64') }, { nome: 'lungo.txt', data: b('parola '.repeat(20000)) }] }); fs.rmSync(d, { recursive: true });
    const t = f.richieste[0].messages.at(-1).content; assert.match(t, /contenuto uno/); assert.match(t, /Fattura & saldo 42/); assert.match(t, /Letti \d+ caratteri su/); assert.ok(t.length < 25000); assert.ok(fs.existsSync(path.join(s.lavoro, 'Allegati/fuga.txt'))); assert.ok(!fs.existsSync(path.join(s.lavoro, '../fuga.txt')));
    const c = s.eventi.find(e => e.tipo === 'conversazioni'), p = s.chiedi('esegui', { documenti: [{ nome: 'x.txt', data: b('esegui echo ciao') }] }), k = await p; assert.ok(!s.eventi.some(e => e.tipo === 'consenso'), 'con autonomia piena un allegato non fa chiedere'); assert.ok(k.testo);
    const n = await s.api('nuova'); await assert.rejects(s.api('parla', { conv: n.id, testo: 'x', documenti: [{ nome: 'a.bin', data: Buffer.from([1, 0, 2]).toString('base64') }] }), /Formato non supportato/);
  } finally { await s.chiudi(); f.chiudi(); }
});
