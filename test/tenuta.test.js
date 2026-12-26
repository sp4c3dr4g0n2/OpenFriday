import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import os from 'node:os'; import { execFileSync, spawn } from 'node:child_process';
import { avvia, finto, conOllama } from './aiuto.js';
process.env.OPENFRYDAY_HOME = fs.mkdtempSync('/tmp/tenuta-'); process.env.OPENFRYDAY_MUTO = '1'; process.on('exit', () => fs.rmSync(process.env.OPENFRYDAY_HOME, { recursive: true, force: true }));
const dorme = ms => new Promise(r => setTimeout(r, ms)), tmp = n => fs.mkdtempSync('/tmp/' + n + '-');
const zip = (f, dentro) => execFileSync('python3', ['-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1],"w")\nfor k,v in json.loads(sys.argv[2]).items(): z.writestr(k,v)\nz.close()', f, JSON.stringify(dentro)]);

test('un connettore che non parte al primo colpo si ricollega da solo', async () => {
  const s = await avvia({ env: { OPENFRYDAY_FRETTA: '20' } }); try {
    const segno = path.join(s.lavoro, 'segno'); await s.api('salva_mcp', { nome: 'lento', comando: 'bash', args: ['-c', `if [ -f '${segno}' ]; then ELECTRON_RUN_AS_NODE=1 exec '${process.execPath}' '${fileURLToPath(new URL('./mcp-finto.js', import.meta.url))}'; else touch '${segno}'; exit 1; fi`] });
    await s.aspetta(e => e.tipo === 'mcp' && e.stato === 'errore'); await s.aspetta(e => e.tipo === 'mcp' && e.stato === 'collegato'); assert.equal((await s.api('mcp'))[0].strumenti.length, 3);
  } finally { await s.chiudi(); }
});
test('un programma lasciato in sottofondo non blocca la risposta e non viene chiuso', async () => {
  const f = await finto(r => r.messages.at(-1).role === 'tool' ? { testo: 'ok' } : { chiamate: [['esegui_comando', { comando: '(sleep 2; touch vivo) & echo avviato' }]] }), s = await avvia({ config: conOllama(f) }); try {
    const t = Date.now(); await s.chiedi('avvia'); assert.ok(Date.now() - t < 1900, String(Date.now() - t)); assert.match(s.eventi.find(e => e.tipo === 'strumento.fine').esito, /avviato[\s\S]*sottofondo[\s\S]*uscita 0/); await dorme(2200); assert.ok(fs.existsSync(path.join(s.lavoro, 'vivo')));
  } finally { await s.chiudi(); f.chiudi(); }
});
test('Excel allegato: testi condivisi, date, celle vuote, più fogli; si rilegge anche dal file', async () => {
  const d = tmp('foglio'), x = path.join(d, 'conti.xlsx'); zip(x, {
    'xl/workbook.xml': '<workbook><sheets><sheet name="Spese &amp; altro" sheetId="1" r:id="rId1"/><sheet name="Vuoto" sheetId="2" r:id="rId2"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Target="/xl/worksheets/sheet2.xml" Id="rId2"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Voce</t></si><si><r><t>Lu</t></r><r><t>ce</t></r></si></sst>', 'xl/styles.xml': '<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Data</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>82.3</v></c><c r="C2" s="1"><v>46366</v></c></row></sheetData></worksheet>', 'xl/worksheets/sheet2.xml': '<worksheet><sheetData/></worksheet>' });
  const f = await finto((r, n) => n === 2 ? { chiamate: [['leggi_file', { percorso: 'Allegati/conti.xlsx' }]] } : { testo: 'ok' }), s = await avvia({ config: conOllama(f) }); try {
    await s.chiedi('quanto spendo?', { documenti: [{ nome: 'conti.xlsx', data: fs.readFileSync(x).toString('base64') }] }); const t = f.richieste[0].messages.at(-1).content; assert.match(t, /Foglio "Spese & altro"\nVoce \|  \| Data\nLuce \| 82\.3 \| 2026-12-10/); assert.match(t, /Foglio "Vuoto"/);
    await s.chiedi('rileggi'); assert.match(f.richieste.at(-1).messages.at(-1).content, /Luce \| 82\.3/);
  } finally { await s.chiudi(); f.chiudi(); fs.rmSync(d, { recursive: true }); }
});
test('libreria: un disco scollegato non fa dimenticare i documenti', async () => {
  const d = tmp('disco'), c = path.join(d, 'archivio'); fs.mkdirSync(c); fs.writeFileSync(path.join(c, 'patto.txt'), 'Il patto scade a febbraio.'); const s = await avvia(); try {
    const fine = async n => { const k = s.eventi.length; await s.api('libreria_aggiorna'); await s.aspetta(e => s.eventi.indexOf(e) >= k && e.tipo === 'libreria' && !e.stato.inCorso); return s.api('libreria'); };
    await s.api('libreria_aggiungi', { cartella: c }); await s.aspetta(e => e.tipo === 'libreria' && !e.stato.inCorso && e.stato.documenti === 1); fs.renameSync(c, c + '-via'); const r = await fine(); assert.equal(r.documenti, 1); assert.deepEqual(r.assenti, [c]); assert.equal((await s.api('libreria_cerca', { testo: 'patto' })).length, 1);
    fs.renameSync(c + '-via', c); fs.rmSync(path.join(c, 'patto.txt')); assert.equal((await fine()).documenti, 0, 'un file cancellato davvero sparisce');
  } finally { await s.chiudi(); fs.rmSync(d, { recursive: true }); }
});
test('automazione: riprende a sorvegliare una cartella cancellata e rifatta', async () => {
  const s = await avvia({ env: { OPENFRYDAY_RONDA: '150' } }); try {
    const d = path.join(s.lavoro, 'arrivi'); fs.mkdirSync(d); await s.api('salva_automazione', { nome: 'Arrivo', evento: { tipo: 'file', cartella: d, schema: '*' }, azione: { tipo: 'avviso', testo: 'Arrivato' } }); fs.rmSync(d, { recursive: true }); await dorme(300); fs.mkdirSync(d); await dorme(400); fs.writeFileSync(path.join(d, 'a.txt'), 'x'); assert.match((await s.aspetta(e => e.tipo === 'agenda.avviso')).testo, /a\.txt/);
  } finally { await s.chiudi(); }
});
test('copie dei file sfoltite per età e per peso; chiamate in ritardo diventano avvisi', async () => {
  const f = await import('../server/strumenti/file.js'), { copie, db } = await import('../server/db.js'), ag = await import('../server/agenda.js'), { bus } = await import('../server/bus.js'), { cfg } = await import('../server/config.js'), d = tmp('copie'), x = path.join(d, 'a.txt');
  for (const n of [1, 2, 3]) { fs.writeFileSync(x, 'x'.repeat(1000) + n); await f.conserva(x); await dorme(3); } db.prepare('UPDATE copie SET quando=? WHERE id=1').run(Date.now() - 100 * 864e5); assert.equal(await f.sfoltisci(), 1); assert.equal(await f.sfoltisci(90, 1500), 1); assert.equal(copie.lista().length, 1); assert.equal(fs.readdirSync(path.join(process.env.OPENFRYDAY_HOME, 'copie')).length, 1); assert.match(await f.annulla(), /Ripristinato/); fs.rmSync(d, { recursive: true });
  const e = []; bus.on('evento', x => e.push(x)); cfg.provider.gemini.chiave = 'prova-prova'; const p = ag.salva({ tipo: 'promemoria', titolo: 'Sveglia', chiama: true, regola: { tipo: 'una', quando: Date.now() + 1000 } }); ag.controlla(p.prossima + 2 * 36e5); await dorme(200); assert.ok(!e.some(x => x.tipo === 'chiamata')); assert.match(e.find(x => x.tipo === 'agenda.avviso').testo, /PC era spento/); db.close();
});
test('se la finestra muore di colpo, il motore si chiude da solo e libera la porta', async () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'fryday-orfano-')), porta = 7300 + Math.floor(Math.random() * 300); fs.writeFileSync(path.join(casa, 'config.json'), JSON.stringify({ cartella: casa, porta, remoto: { rete: false }, backup: { attivo: false } }));
  const p = spawn(process.execPath, [new URL('../server/avvio.js', import.meta.url).pathname.replaceAll('%20', ' ')], { env: { ...process.env, OPENFRYDAY_HOME: casa, OPENFRYDAY_PORTA: String(porta), OPENFRYDAY_VECCHIO: '/no', OPENFRYDAY_MUTO: '1', OPENFRYDAY_FILO: '1' }, stdio: ['pipe', 'pipe', 'ignore'] });
  try { await new Promise((ok, no) => { p.stdout.on('data', d => /pronto/.test(d) && ok()); p.on('exit', c => no(new Error('uscito ' + c))); }); const fuori = new Promise(ok => p.on('exit', ok)); p.stdin.destroy(); assert.equal(await Promise.race([fuori, new Promise(r => setTimeout(() => r('ancora vivo'), 7000).unref())]), 0); } finally { p.kill('SIGKILL'); fs.rmSync(casa, { recursive: true, force: true }); }
});
