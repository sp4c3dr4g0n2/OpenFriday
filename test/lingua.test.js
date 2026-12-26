// La lingua: ogni testo ha la sua traduzione, i segnaposto combaciano, e in inglese il programma parte, capisce e risponde in inglese.
import { avvia, finto, conOllama } from './aiuto.js';
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { transformSync } from 'esbuild'; import { spawnSync } from 'node:child_process';
import { ordine, tempo } from '../server/inglese.js'; import { leggiTempo, durata, calendario } from '../server/tempo.js'; import { promessa, vuoleFonti, chiedePromemoria, vuoleChiamata, daRicordare, vantato } from '../server/agente.js'; import { decidi } from '../server/lingua.js';
const R = fileURLToPath(new URL('../', import.meta.url)), leggi = f => JSON.parse(fs.readFileSync(R + 'lingue/' + f, 'utf8')), DIZ = leggi('en.json'), UI = leggi('en-ui.json');
const file = d => fs.readdirSync(R + d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? file(d + '/' + e.name) : /\.c?js$/.test(e.name) && !/^lingua\./.test(e.name) ? [d + '/' + e.name] : []);
/** Il compilatore riscrive i modelli come elenchi di stringhe: così si leggono senza un'analisi del codice. */
const S = '(?:"(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')', chiavi = f => { const t = transformSync(fs.readFileSync(R + f, 'utf8'), { supported: { 'template-literal': false }, charset: 'utf8' }).code; return [...[...t.matchAll(new RegExp(`(?<![\\w$.])Tr\\((${S})\\)`, 'gs'))].map(m => Function('return ' + m[1])()), ...[...t.matchAll(new RegExp(`(?<![\\w$.])Tr\\(\\w+ \\|\\| \\(\\w+ = __template\\(\\[((?:${S}(?:, )?)*)\\]`, 'gs'))].map(m => Function(`return [${m[1]}]`)().reduce((a, b, i) => a + (i ? `{${i - 1}}` : '') + b, ''))].filter(k => k !== '…'); };

test('ogni testo del programma ha la traduzione inglese', () => {
  const manca = new Set(); for (const f of [...file('server'), ...file('desktop')]) for (const k of chiavi(f)) if (!Object.hasOwn(DIZ, k)) manca.add(f + ': ' + k.slice(0, 80)); for (const f of file('ui/src')) for (const k of chiavi(f)) if (!Object.hasOwn(UI, k)) manca.add(f + ': ' + k.slice(0, 80)); assert.deepEqual([...manca], []);
  // I moduli del motore che finiscono anche nella pagina leggono il dizionario della pagina.
  for (const f of new Set(file('ui/src').flatMap(f => [...fs.readFileSync(R + f, 'utf8').matchAll(/from '\.\.\/\.\.\/(server\/[^']+)'/g)].map(m => m[1])))) for (const k of chiavi(f)) if (!Object.hasOwn(UI, k)) manca.add(f + ' nella pagina: ' + k); assert.deepEqual([...manca], []);
});
test('le traduzioni tengono gli stessi valori dell\'originale', () => {
  for (const d of [DIZ, UI]) for (const [k, v] of Object.entries(d)) { assert.ok(typeof v === 'string' && (v.trim() || !k.trim()), k); assert.deepEqual([...new Set(v.match(/\{\d+\}/g))].sort(), [...new Set(k.match(/\{\d+\}/g))].sort(), k.slice(0, 100)); }
});
test('chi installa adesso parte in inglese, chi c\'era già resta in italiano', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lingua-')), f = path.join(d, 'config.json'); try {
    assert.equal(decidi(d, ''), 'en'); fs.writeFileSync(f, '{"porta":7780}'); assert.equal(decidi(d, ''), 'it'); fs.writeFileSync(f, '{"lingua":"en"}'); assert.equal(decidi(d, ''), 'en'); fs.writeFileSync(f, '{"lingua":"xx"}'); assert.equal(decidi(d, ''), 'it'); assert.equal(decidi(d, 'it'), 'it'); fs.writeFileSync(f, 'rotto'); assert.equal(decidi(d, ''), 'en');
  } finally { fs.rmSync(d, { recursive: true }); }
});
test('gli ordini in inglese diventano quelli che il programma conosce; il resto resta com\'è', () => {
  const N = ['Friday', 'Jarvis']; for (const [en, it] of Object.entries({ 'Set a timer for 10 minutes': 'metti un timer di 10 minuti', 'start a timer for an hour and a half': "metti un timer di un'ora e mezza", 'add 5 minutes to the timer': 'aggiungi altri 5 minuti', 'stop all timers': 'annulla tutti i timer', "what's on my shopping list?": "cosa c'è nella lista di spesa", 'Add milk and eggs to the shopping list': 'aggiungi milk, eggs alla lista di spesa', 'switch to Jarvis': 'passa a Jarvis', 'call me Boss': 'chiamami Boss', 'make the interface green': "metti l'interfaccia verde", 'no, move it to 4pm': 'spostalo alle 16:00', 'run the cinema protocol': 'attiva il protocollo cinema', 'start the minutes': 'inizia il verbale', 'take it apart': 'smontalo' })) assert.equal(ordine(en, N), it);
  for (const x of ['call me tomorrow at 9', 'what does the cinema protocol do?', 'write me an email to the boss', 'How do I add a timer to my website?', 'Metti un timer di 5 minuti', 'fai un giro in centro alle 9', 'chi ha vinto ieri?']) assert.equal(ordine(x, N), x); assert.equal(tempo('non toccare at.js, è on line'), 'non toccare at.js, è on line');
});
test('date, durate e calendario si leggono anche in inglese', () => {
  const o = new Date(2026, 11, 26, 10, 0); // sabato
  assert.deepEqual(leggiTempo('remind me tomorrow at 9am to call mum', o), { data: '2026-12-27T09:00', giorni_prima: 0 }); assert.deepEqual(leggiTempo('remind me in 20 minutes to check the oven', o), { tra_minuti: 20 }); assert.deepEqual(leggiTempo('every Monday and Thursday at 7:30 pm take out the bins', o), { ora: '19:30', giorni: [1, 4] });
  assert.deepEqual(leggiTempo('every weekday at 8 give me the news', o), { ora: '8:00'.padStart(5, '0'), giorni: [1, 2, 3, 4, 5] }); assert.equal(leggiTempo('on March 5th at noon', o).data, '2027-03-05T12:00'); assert.equal(leggiTempo('next Friday at 5pm', o).data, '2027-01-01T17:00'); assert.equal(durata("an hour and a half"), 5400); assert.match(calendario('how many days until Easter?', o), /92 giorni/);
});
test('le promesse a vuoto si riconoscono anche in inglese', () => {
  assert.ok(promessa("I'll set the reminder now.")); assert.ok(promessa("Sure, let me search for that.")); assert.ok(promessa("I'll remind you tomorrow at 9.")); assert.ok(!promessa('Here is the summary you asked for. Let me know if you need anything else.')); assert.ok(!promessa('Paris is the capital of France.')); assert.ok(!promessa("I'll remind you tomorrow at 9.", ['programma']));
  assert.ok(vuoleFonti('Who won the latest Champions League?', [])); assert.ok(!vuoleFonti('What does my latest file say?', [])); assert.ok(chiedePromemoria('Remind me to buy bread')); assert.ok(vuoleChiamata('call me tomorrow at 9')); assert.match(daRicordare('Remember that my cat is called Pixel'), /my cat is called Pixel/); assert.match(daRicordare('From now on answer briefly'), /answer briefly/); assert.equal(daRicordare('Do you remember my cat?'), null);
  assert.equal(vantato('Set a timer for ten minutes', 'Done, the timer is set.', [], ['timer', 'programma']), 'timer'); assert.equal(vantato('Set a timer for ten minutes', 'Done, the timer is set.', ['timer'], ['timer']), null);
});
test('in inglese il programma parte, si presenta e risponde in inglese', async () => {
  const o = await finto(() => ({ testo: 'Hello' })), f = await avvia({ config: { lingua: 'en', ...conOllama(o) }, env: { OPENFRIDAY_LINGUA: '' } }); try {
    const js = await (await fetch(f.url + '/lingua.js')).text(); assert.match(js, /"lingua":"en"/); assert.match(js, /New chat/); assert.equal((await (await fetch(f.url + '/app.webmanifest')).json()).shortcuts[0].name, 'New chat'); assert.match(await (await fetch(f.url + '/')).text(), /src="\/lingua\.js"/);
    const { config } = await f.api('avvio'); assert.equal(config.lingua, 'en'); assert.match(config.agenti.find(a => a.id === 'friday').carattere, /^You are Friday/); assert.equal(config.provider.gemini.lingua || 'en-US', 'en-US');
    const di = async x => (await f.chiedi(x)).testo;
    assert.match(await di('Set a timer for 10 minutes'), /^Timer started: 10 minutes/); assert.match(await di('How much time is left?'), /left|remaining/i); assert.match(await di('Add milk and bread to the shopping list'), /shopping list: milk, bread/); assert.match(await di('forget everything'), /memor/i); await di('Hello there, how are you?');
    const feste = spawnSync(process.execPath, ['--input-type=module', '-e', "const { festa } = await import('./server/tempo.js'); console.log([new Date(2026, 11, 26), new Date(2026, 7, 15), new Date(2027, 2, 28)].map(d => festa(d)).join('|'))"], { cwd: R, env: { ...process.env, OPENFRIDAY_LINGUA: 'en' }, encoding: 'utf8' }); assert.equal(feste.stdout.trim(), 'Boxing Day||Easter', feste.stderr);
    const sys = JSON.stringify(o.richieste.at(-1)); assert.doesNotMatch(sys, /l'utente|perché|Rispondi |quando serve|gli strumenti|è già/); await assert.rejects(f.api('salva_lingua', { lingua: 'xx' }), /not available/);
  } finally { await f.chiudi(); o.chiudi?.(); }
});
