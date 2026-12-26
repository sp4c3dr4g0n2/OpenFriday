import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import WebSocket from 'ws'; import { avvia, finto, gemini, dice, conOllama } from './aiuto.js';
process.env.OPENFRIDAY_HOME = fs.mkdtempSync('/tmp/chiamate-'); process.on('exit', () => fs.rmSync(process.env.OPENFRIDAY_HOME, { recursive: true, force: true }));
const { silenzio } = await import('../server/chiamate.js'), { chiedePromemoria, vuoleChiamata, promessa } = await import('../server/agente.js');
const T = s => new Date('2026-12-25T' + s), dorme = ms => new Promise(r => setTimeout(r, ms));
const con = async (copione, f, extra = {}) => { const g = await gemini(copione), s = await avvia({ config: { provider: { gemini: { chiave: 'prova-prova', ragionamento: 'MINIMAL' } }, ...extra.config }, env: { OPENFRIDAY_GEMINI_WS: g.url, ...extra.env } }); try { await f(s, g); } finally { await s.chiudi(); g.chiudi(); } };
const voce = (s, conv, id) => { const ws = new WebSocket(`${s.url.replace('http', 'ws')}/ws/voce?conv=${conv}${id ? '&chiamata=' + id : ''}`, { headers: { cookie: s.cookie(), origin: s.url } }), tipi = []; ws.on('message', (d, b) => b || tipi.push(JSON.parse(d).tipo)); return { ws, tipi }; };
const sq = stato => e => e.tipo === 'chiamata' && e.stato === stato;
test('ore di silenzio, anche a cavallo della mezzanotte; parole che chiedono una chiamata', () => {
  const n = { da: '23:00', a: '07:30' }; assert.ok(silenzio(n, T('23:10'))); assert.ok(silenzio(n, T('03:00'))); assert.ok(!silenzio(n, T('07:30'))); assert.ok(!silenzio(n, T('12:00'))); assert.ok(silenzio({ da: '13:00', a: '15:00' }, T('14:00'))); assert.ok(!silenzio({ da: '', a: '07:00' }, T('03:00')));
  for (const t of ['chiamami alle 18 per la palestra', 'svegliami domani alle 7', 'fammi uno squillo tra 10 minuti']) assert.ok(chiedePromemoria(t), t); for (const t of ['chiamami Luca', 'come ti chiami?', 'chiama la funzione alle righe 3']) assert.ok(!chiedePromemoria(t), t); assert.ok(!vuoleChiamata('si chiama Mario'));
  assert.ok(promessa('Va bene, ti chiamo subito.')); assert.ok(!promessa('Fatto, ti chiamo alle 18.', ['programma']));
});
test('chiamata: squilla, risponde un solo dispositivo, parla per primo, chiude da solo ai saluti', () => con({ msg(j, m) {
  if (/Hai telefonato tu/.test(j.realtimeInput?.text || '')) dice(m, 'Ciao, è ora della palestra.'); if (j.realtimeInput?.audio && !this.f) { this.f = 1; m({ serverContent: { inputTranscription: { text: 'grazie, ciao' } } }); m({ toolCall: { functionCalls: [{ id: 'x', name: 'riaggancia', args: {} }] } }); } if (j.toolResponse) dice(m, 'A dopo!');
} }, async (s, g) => {
  await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Palestra', compito: 'Porta le scarpe', chiama: true, regola: { tipo: 'una', quando: Date.now() + 300 } }); const e = await s.aspetta(sq('squilla')); assert.equal(e.motivo, 'Palestra'); assert.equal(e.nome, 'Friday'); assert.equal((await s.api('chiamata')).id, e.id);
  const c = await s.api('rispondi', { id: e.id }); await assert.rejects(s.api('rispondi', { id: e.id }), /già finita/); assert.equal(await s.api('chiamata'), null);
  const v = voce(s, c.conv, e.id); await s.aspetta(e => e.tipo === 'messaggio' && /palestra/.test(e.messaggio.testo)); const t = g.log.find(x => x.realtimeInput?.text).realtimeInput.text; assert.match(t, /Motivo: Palestra/); assert.match(t, /Porta le scarpe/);
  v.ws.send(JSON.stringify({ tipo: 'testo', testo: 'arrivo' })); await s.aspetta(e => e.tipo === 'messaggio' && e.messaggio.ruolo === 'user' && e.messaggio.testo === 'arrivo');
  v.ws.send(Buffer.alloc(3200)); await s.aspetta(e => e.tipo === 'messaggio' && e.messaggio.testo === 'A dopo!'); await dorme(100); assert.ok(v.tipi.includes('riaggancia')); v.ws.close(); await s.aspetta(e => e.tipo === 'voce' && !e.attiva); assert.ok(!s.eventi.some(sq('persa'))); assert.ok(!(await s.api('apri', { id: c.conv })).messaggi.some(m => /Avviso automatico/.test(m.testo)));
}));
test('nessuna risposta: chiamata persa con il motivo; rifiuto con richiamo; una chiamata alla volta', () => con({ msg() {} }, async s => {
  await s.api('prova_chiamata'); await assert.rejects(s.api('prova_chiamata'), /già una chiamata/); await s.aspetta(sq('persa')); assert.match((await s.aspetta(e => e.tipo === 'agenda.avviso')).titolo, /Chiamata persa da Friday/);
  const n = s.eventi.length; await s.api('prova_chiamata'); const e = await s.aspetta(e => s.eventi.indexOf(e) >= n && sq('squilla')(e)); await s.api('rifiuta', { id: e.id, minuti: 10 }); const [x] = await s.api('agenda'); assert.ok(x.chiama); assert.ok(Math.abs(x.prossima - Date.now() - 6e5) < 5000);
}, { env: { OPENFRIDAY_SQUILLO: '700' } }));
test('rifiutata dalla notifica del PC: ciò che voleva dire resta in una notifica', async () => {
  const d = fs.mkdtempSync('/tmp/finto-'), log = d + '/log'; fs.writeFileSync(d + '/notify-send', `#!/bin/sh\necho "$@" >> ${log}\n`, { mode: 0o755 });
  try { await con({ msg() {} }, async s => {
    await s.api('salva_agenda', { tipo: 'promemoria', titolo: 'Palestra', compito: 'Porta le scarpe', chiama: true, regola: { tipo: 'una', quando: Date.now() + 200 } }); const e = await s.aspetta(sq('squilla')); await s.api('rifiuta', { id: e.id, fuori: true }); assert.match((await s.aspetta(e => e.tipo === 'agenda.avviso')).testo, /scarpe/);
    for (let i = 0; i < 40 && !fs.existsSync(log); i++) await dorme(50); assert.match(fs.readFileSync(log, 'utf8'), /Palestra Porta le scarpe/);
  }, { env: { OPENFRIDAY_MUTO: '', PATH: d + ':' + process.env.PATH } }); } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
test('in ore di silenzio un\'automazione avvisa e basta', () => con({ msg() {} }, async s => {
  await s.api('impostazioni', { chiamate: { da: '00:00', a: '23:59' } }); const a = await s.api('salva_automazione', { nome: 'Rientro', evento: { tipo: 'sblocco' }, azione: { tipo: 'avviso', testo: 'Bentornato', chiama: true } }); assert.match(a.descrizione, /chiamami/);
  const d = s.lavoro + '/arrivi'; fs.mkdirSync(d); await s.api('salva_automazione', { nome: 'Arrivo', evento: { tipo: 'file', cartella: d, schema: '*' }, azione: { tipo: 'avviso', testo: 'Arrivato', chiama: true } }); fs.writeFileSync(d + '/a.txt', 'x'); await s.aspetta(e => e.tipo === 'agenda.avviso' && e.titolo === 'Arrivo'); assert.ok(!s.eventi.some(sq('squilla')));
  await s.api('impostazioni', { chiamate: { da: '', a: '' } }); fs.writeFileSync(d + '/b.txt', 'x'); assert.equal((await s.aspetta(sq('squilla'))).motivo, 'Arrivo');

  await s.api('impostazioni', { chiamate: { attive: false } }); await assert.rejects(s.api('prova_chiamata'), /spente/);
}));
test('dalla chat: orario deciso dal codice, squilla solo se richiesto', async () => {
  const f = await finto((j, n) => j.format ? { testo: JSON.stringify({ tipo: 'promemoria', titolo: 'Forno' }) } : n === 1 ? { chiamate: [['programma', { tipo: 'promemoria', titolo: 'Forno', tra_minuti: 50 }]] } : { testo: 'Ti chiamo tra 5 minuti.' }), s = await avvia({ config: conOllama(f) });
  try { await s.chiedi('chiamami tra 5 minuti per il forno'); const [x] = await s.api('agenda'); assert.ok(x.chiama); assert.ok(Math.abs(x.prossima - Date.now() - 3e5) < 8000); } finally { await s.chiudi(); f.chiudi(); }
});
test('telefono: la notifica squilla più volte, si rifiuta senza aprire l\'app e lascia il posto all\'esito', async () => {
  const su = {}, viste = [], chieste = [], aperte = [], schede = [], attese = []; const self = { addEventListener: (n, f) => su[n] = f, skipWaiting() {}, clients: { matchAll: async () => schede, openWindow: async u => aperte.push(u), claim() {} }, registration: { getNotifications: async () => viste.slice(-1), showNotification: async (t, o) => viste.push({ t, ...o, close() { this.chiusa = true; } }) } };
  new Function('self', 'fetch', 'caches', 'Response', fs.readFileSync(new URL('../ui/dist/sw.js', import.meta.url), 'utf8'))(self, async (u, o) => { chieste.push([u, JSON.parse(o.body)]); }, {}, Response); const fai = async (n, e) => { su[n]({ ...e, waitUntil: p => attese.push(p) }); await Promise.all(attese); }, spinge = d => fai('push', { data: { json: () => d } }), tocca = (n, action = '') => fai('notificationclick', { notification: n, action });
  const c = { tipo: 'chiamata', id: 'abc', titolo: 'Friday ti chiama', testo: 'Forno' }; await spinge(c); await spinge(c); assert.equal(viste.length, 2); assert.ok(viste.every(v => v.renotify && v.requireInteraction && v.tag === 'chiamata')); await tocca(viste[1], 'rifiuta'); assert.deepEqual(chieste, [['/api/rifiuta', { id: 'abc' }]]); assert.equal(aperte.length, 0);
  await tocca(viste[0]); assert.deepEqual(aperte, ['/']); await spinge({ tipo: 'finita', titolo: 'Chiamata rifiutata', testo: 'Forno', apri: 'c0' }); assert.ok(viste.at(-1).silent); assert.equal(viste.at(-1).data, 'c0'); await spinge({ tipo: 'persa', titolo: 'Chiamata persa', testo: 'Forno', apri: 'c1' }); assert.equal(viste.at(-1).tag, 'chiamata'); assert.ok(!viste.at(-1).requireInteraction); await tocca(viste.at(-1)); assert.equal(aperte[1], '/?chat=c1');
  const messaggi = []; schede.push({ visibilityState: 'visible', focus: async () => {}, postMessage: m => messaggi.push(m) }); const n = viste.length; await spinge(c); assert.equal(viste.length, n, 'con la pagina davanti squilla la pagina'); await tocca({ data: { chiamata: 'abc' }, close() {} }); assert.deepEqual(messaggi, [{ squilla: 'abc' }]);
});
