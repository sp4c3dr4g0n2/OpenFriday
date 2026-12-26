import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process';
import { avvia, finto, conOllama } from './aiuto.js';
const { blocchi, inRiga, piano } = await import('../server/markdown.js'), { crea, posa, misure } = await import('../server/crea/index.js'), { valore, formula, calcola, csv } = await import('../server/crea/fogli.js'), { dividi } = await import('../server/crea/slide.js'), { testoDi } = await import('../server/documenti.js');
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fryday-doc-')); process.on('exit', () => fs.rmSync(d, { recursive: true, force: true }));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGNkYPj/n4GBgQEACgcCAN1fJ3IAAAAASUVORK5CYII=', 'base64'); fs.writeFileSync(d + '/logo.png', PNG);
const fai = async (nome, contenuto, extra = {}) => { const r = await crea({ percorso: path.join(d, nome), contenuto, ...extra }); await posa(r.f, r.dati); return { ...r, testo: r.f.endsWith('.pdf') ? '' : await testoDi(r.f) }; };
/** Ogni parte del pacchetto deve essere XML ben formato: un "&" di troppo e Word dice che il file è rovinato. */
// Su Windows non c'è unzip, ma il tar di sistema apre anche questi file.
const VIN = process.platform === 'win32', dentro = (f, n) => VIN ? execFileSync('tar', ['-xOf', f, n.replace(/([[\]])/g, '\\$1')], { maxBuffer: 1 << 26 }) : execFileSync('unzip', ['-p', f, n.replace(/([[\]])/g, '\\$1')], { maxBuffer: 1 << 26 });
const sani = f => {
  for (const n of execFileSync(...VIN ? ['tar', ['-tf', f]] : ['unzip', ['-Z1', f]]).toString().trim().split(/\r?\n/).filter(n => /\.(xml|rels)$/.test(n))) { const x = dentro(f, n).toString(), pila = []; for (const [t, chiude, nome, sola] of x.replace(/<\?.*?\?>/g, '').matchAll(/<(\/?)([\w:]+)(?:\s+[\w:]+="[^"<]*")*\s*(\/?)>/g)) chiude ? assert.equal(pila.pop(), nome, `${n}: ${t}`) : sola || pila.push(nome); assert.deepEqual(pila, [], n); assert.doesNotMatch(x.replace(/<[^>]*>/g, ''), /[<>]|&(?!(amp|lt|gt|quot|#\d+);)/, n); } };

test('Markdown: elenchi annidati, tabelle, codice e formati nella riga', () => {
  const B = blocchi('# Titolo\n\nCiao **mondo** e `a|b`\n\n1. uno\n   - dentro\n2. due\n\n| A | B |\n|---|--:|\n| x \\| y | 3 |\n\n```js\nif (a < b) {}\n```\n\n> detto\n\n- [x] fatto\n');
  assert.deepEqual(B.map(b => b.k), ['h', 'p', 'lista', 'tab', 'cod', 'cita', 'lista']); assert.deepEqual(B[2].voci.map(v => [v.liv, !!v.ord, piano(v.in)]), [[0, true, 'uno'], [1, false, 'dentro'], [0, true, 'due']]); assert.deepEqual(B[3].righe, [['x | y', '3']]); assert.equal(B[3].lati[1], 'right'); assert.equal(B[4].testo, 'if (a < b) {}'); assert.equal(B[6].voci[0].fatto, true);
  assert.equal(piano(blocchi('Mario Rossi\nVia Roma 1\nQuesta invece è una riga lunga che qualcuno ha spezzato a mano per stare\nnei limiti.')[0].in), 'Mario Rossi\nVia Roma 1\nQuesta invece è una riga lunga che qualcuno ha spezzato a mano per stare nei limiti.');
  assert.deepEqual(inRiga('un **bel *testo*** qui').map(q => [q.t, !!q.b, !!q.i]), [['un ', false, false], ['bel ', true, false], ['testo', true, true], [' qui', false, false]]); assert.equal(piano(inRiga('snake_case_name e 2*3*4')), 'snake_case_name e 2*3*4');
});
test('Word: il testo si rilegge, i caratteri speciali non rovinano il file, le immagini ci sono', async () => {
  const r = await fai('a.docx', `# Prova & "controllo" <uno>\n\nTesto con [un sito](https://a.it/?x=1&y=2) e **forza**.\n\n[indice]\n\n## Dati\n\n| Voce | Euro |\n|---|--:|\n| Pane & latte | 3,50 € |\n| Totale | =SOMMA(B2:B2)*2 |\n\n1. primo\n2. secondo\n\nPausa\n\n1. riparte\n\n![Il logo](logo.png)\n\n![manca](nulla.png)\n`);
  sani(r.f); for (const t of ['Prova & "controllo" <uno>', 'un sito', 'Pane & latte', '3,50 €', '7,00 €', 'secondo', 'Il logo']) assert.ok(r.testo.includes(t), t); assert.match(r.note.join(), /nulla\.png/); assert.ok(dentro(r.f, 'word/media/image1.png').equals(PNG)); const num = dentro(r.f, 'word/numbering.xml').toString(); assert.equal((num.match(/<w:num /g) || []).length, 3, 'ogni elenco numerato riparte da uno');
});
test('Excel: numeri, date e formule all\'italiana diventano celle vere, con il risultato già calcolato', async () => {
  for (const [t, v, s] of [['1.234,56 €', 1234.56, 'euro'], ['€ 12', 12, 'euro'], ['12,5%', 0.125, 'perc2'], ['1.500', 1500, 'num'], ['26/12/2026', 46382, 'data'], ['-3', -3, 'num']]) assert.deepEqual(valore(t), { v, s }, t); for (const t of ['0039', '31/02/2026', '+39 333 1234567', '3 mele', '333 123 4567', '12/2026']) assert.equal(valore(t).t, t, t); assert.equal(valore('1.500', true).v, 1.5);
  assert.equal(formula('=SOMMA(B2:B5;0,5)*SE(A1="x;y";1;2)'), 'SUM(B2:B5,0.5)*IF(A1="x;y",1,2)'); assert.equal(calcola('IF(A1>=2,"alto","basso")', () => 3), 'alto'); assert.equal(calcola('-2^2+10/4', () => 0), 6.5); assert.throws(() => calcola('A1/0', () => 1), /zero/);
  const r = await fai('b.xlsx', '## Dicembre\n\n| Voce | Euro | Quota |\n|---|--:|--:|\n| Affitto | 620,00 € | =B2/B4 |\n| Spesa & altro | 188,50 € | =B3/B4 |\n| Totale | =SOMMA(B2:B3) | =C2+C3 |\n\n## Scadenze\n\n| Che cosa | Data |\n|---|---|\n| Bollo | 31/01/2027 |\n'); sani(r.f);
  assert.match(r.note.join(), /B4 = 808\.5/); assert.match(r.testo, /Foglio "Dicembre"[\s\S]*Totale \| 808\.5 \| 1[\s\S]*Foglio "Scadenze"[\s\S]*Bollo \| 2027-01-31/); const x = dentro(r.f, 'xl/worksheets/sheet1.xml').toString(); assert.match(x, /<f>SUM\(B2:B3\)<\/f><v>808\.5<\/v>/);
  const e = await fai('err.xlsx', '| A | B |\n|---|---|\n| 1 | =A2/0 |\n| 2 | =B3 |\n'); assert.match(e.note.join(), /B2: divisione per zero/); assert.match(e.note.join(), /rimanda a sé stessa/);
  fs.writeFileSync(d + '/dati.csv', 'nome;importo\n"Rossi; Anna";1.200,50\nBianchi;300\n'); const c = await fai('c.xlsx', undefined, { da: d + '/dati.csv' }); assert.match(c.testo, /Rossi; Anna \| 1200\.5/); assert.deepEqual(csv('a,b\n1,"x ""y"""').righe[1], ['1', 'x "y"']); await assert.rejects(fai('v.xlsx', 'solo testo'), /tabelle/);
});
test('PowerPoint: copertina, una diapositiva per sezione, quelle piene si dividono', async () => {
  const lungo = Array.from({ length: 22 }, (_, i) => `- punto ${i + 1}`).join('\n'), r = await fai('p.pptx', `# Il piano\n\nPer il 2027 & oltre\n\n## Numeri\n\n| Anno | Euro |\n|---|--:|\n| 2026 | 10 |\n\n## Marchio\n\n- semplice\n\nNote: mostrare il logo & spiegarlo\n\n![logo](logo.png)\n\n## Tanti\n\n${lungo}\n`); sani(r.f);
  const s = r.testo.split('\f'); assert.equal(s.length, r.quante ?? s.length); assert.match(s[0], /Il piano[\s\S]*2027 & oltre/); assert.match(s[1], /Numeri[\s\S]*2026/); assert.match(s[2], /semplice[\s\S]*Note: mostrare il logo & spiegarlo/); assert.match(s.at(-1), /Tanti \(segue\)[\s\S]*punto 22/); assert.equal((r.testo.match(/punto \d+/g) || []).length, 22, 'nessun punto si perde'); assert.deepEqual(dividi(blocchi('# A\n\nx\n\n# B\n\ny'), 't').map(q => q.t), ['A', 'B']);
});
test('misure delle immagini e formati sbagliati', async () => {
  assert.deepEqual(misure(PNG), { est: 'png', w: 2, h: 1 }); assert.deepEqual(misure(Buffer.from('ffd8ffe000104a46494600010100000100010000ffc0000b080020004001011100', 'hex')), { est: 'jpg', w: 64, h: 32 }); assert.equal(misure(Buffer.from('ciao a tutti quanti voi')), null); await assert.rejects(fai('x.odt', 'ciao'), /\.docx/); await assert.rejects(fai('x.docx', '  '), /vuoto/); await assert.rejects(fai('x.docx', undefined, { da: '~/.ssh/id_rsa' }), /riservati|non esiste|ENOENT/);
});
test('l\'agente crea il documento, dice dov\'è, e la versione di prima si recupera', async () => {
  let n = 0; const f = await finto(j => j.messages.at(-1).role === 'tool' ? { testo: 'Ecco: ' + j.messages.at(-1).content.split('\n')[0] } : { chiamate: [['crea_documento', { percorso: 'Verbale.docx', contenuto: `# Verbale ${++n}\n\nDeciso.` }]] }), s = await avvia({ config: conOllama(f, { modalita: 'singolo', autonomia: 'cartella' }) });
  try {
    const r = await s.chiedi('fammi un verbale in Word'), g = path.join(s.lavoro, 'Verbale.docx'); assert.match(r.testo, /Creato .*Verbale\.docx: Word/); assert.match(await testoDi(g), /Verbale 1/); const e = s.eventi.find(e => e.tipo === 'strumento.fine' && e.nome === 'crea_documento'); assert.equal(e.file, g); assert.equal(e.ok, true); assert.ok(s.eventi.some(e => e.tipo === 'strumento' && e.che === 'Crea Verbale.docx')); assert.ok(!s.eventi.some(e => e.tipo === 'consenso'));
    await s.chiedi('rifallo'); assert.match(await testoDi(g), /Verbale 2/); const l = s.eventi.filter(e => e.tipo === 'strumento.fine').at(-1); assert.equal(l.annulla.tipo, 'copia'); assert.deepEqual(fs.readdirSync(s.lavoro).filter(x => /tmp/.test(x)), []);
  } finally { await s.chiudi(); f.chiudi(); }
});
test('le avvertenze di rito spariscono, ma non quando si parla di salute', async () => {
  const { senzaRito } = await import('../server/util.js'), coda = ' Le informazioni fornite non costituiscono consulenza medica o diagnosi; per qualsiasi dubbio consulta un professionista sanitario.';
  assert.equal(senzaRito('Fai un tiramisù.' + coda, 'un dolce per stasera'), 'Fai un tiramisù.'); assert.match(senzaRito('Riposo.' + coda, 'ho la febbre, che faccio?'), /professionista/); assert.equal(senzaRito('Il contratto non sostituisce quello vecchio.', 'x'), 'Il contratto non sostituisce quello vecchio.'); assert.equal(senzaRito(coda.trim(), 'x'), coda.trim());
});
test('le pagine di un PDF si vedono come immagini, a gruppi di sei', { skip: spawnSync('pdftoppm', ['-v']).error && 'manca poppler-utils' }, async () => {
  // Otto pagine vuote scritte a mano: basta per contare e per sfogliare.
  const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count 8/Kids[${Array.from({ length: 8 }, (_, i) => `${i + 3} 0 R`).join(' ')}]>>`, ...Array(8).fill('<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 280]>>')]; let t = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = t.length; t += `${i + 1} 0 obj${x}endobj\n`; return p; }), via = t.length;
  t += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${via}\n%%EOF`; const f = d + '/otto.pdf'; fs.writeFileSync(f, t);
  const { pagine } = await import('../server/anteprima.js'), a = await pagine(f), b = await pagine(f, a.resta); assert.deepEqual([a.pagine.length, a.tutte, a.resta, b.pagine.map(p => p.n), b.resta], [6, 8, 7, [7, 8], null]); assert.equal(misure(Buffer.from(a.pagine[0].img, 'base64')).w, 1000); await assert.rejects(pagine(d + '/logo.png'), /pagine/);
});
test('una tabella subito sotto il titolo della presentazione ha la sua diapositiva', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fd-slide-')); try { const r = await crea({ percorso: d + '/c.pptx', contenuto: '# Spesa\n\n| Voce | Euro |\n|---|---|\n| Pane | 3 |' }); await posa(r.f, r.dati); const t = (await (await import('../server/documenti.js')).testoDi(r.f)).split('\f'); assert.equal(t.length, 2); assert.match(t[0], /Spesa/); assert.match(t[1], /Pane/); } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
