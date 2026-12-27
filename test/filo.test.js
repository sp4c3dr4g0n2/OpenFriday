import { test } from 'node:test'; import assert from 'node:assert/strict';
import { avvia, finto, conOllama } from './aiuto.js';
const { seguito, rimanda } = await import('../server/filo.js');
const ult = r => r.messages.at(-1).content, tutti = r => r.messages.filter(m => m.role !== 'system').map(m => m.content).join('\n');

test('riconosce chi continua un discorso e chi ne comincia uno', () => {
  for (const x of ['continua pure a lavorarci', 'riprendi adesso', 'spiega quindi cosa fa', 'e hai sistemato tutto tu?', 'dove vedo i risultati?', 'si vai', 'sì', 'fallo', 'l\'hai finito?', 'a che punto sei?', 'cosa fa?', 'cambialo in blu', 'perché non va?', 'quello di prima', 'no, il secondo', 'continue', 'have you finished?', 'make it bigger', 'and now?']) assert.ok(seguito(x), x);
  for (const x of ['che ore sono?', 'che tempo fa domani a Roma?', 'crea un documento sulla storia di Roma', 'metti un timer di 5 minuti', 'perché il cielo è blu?', 'si può fare la pizza senza lievito?', 'cosa fa un cardiologo?', 'cambio argomento: e la cena?', 'quanto fa 12 per 9?', 'ciao', 'is it raining in Rome?']) assert.ok(!seguito(x) && !rimanda(x), x);
  for (const x of ['la cosa delle piante di cui parlavamo prima', 'come si chiamava il film dell\'altra volta?', 'ti ricordi la ricetta?', 'what we talked about yesterday']) assert.ok(rimanda(x), x);
});
test('in una chat nuova "riprendi" trova il discorso di prima, e tre chat di fila sono un discorso solo', async () => {
  let n = 0; const o = await finto(() => ({ testo: ['Il progetto Girasole è una serra con tre sensori.', 'Riprendo dai sensori.', 'Li vedi nella cartella serra.', 'Roma è nel Lazio.'][n++] || 'Va bene.' })), s = await avvia({ config: conOllama(o, { cervello: { modo: 'singolo' } }) });
  try {
    const a = await s.chiedi('Descrivi il progetto Girasole'), b = await s.chiedi('ok riprendi'); assert.notEqual(a.conv, b.conv); let r = o.richieste.at(-1); assert.match(tutti(r), /Girasole/); assert.match(tutti(r), /tre sensori/); assert.equal(b.messaggi[0].testo, 'ok riprendi', 'nella chat resta ciò che hai scritto'); assert.equal(b.messaggi[0].extra.filo.conv, a.conv); assert.match(b.messaggi[0].extra.filo.titolo, /Girasole/);
    const c = await s.chiedi('e dove li vedo?'); r = o.richieste.at(-1); assert.match(tutti(r), /tre sensori/); assert.match(tutti(r), /Riprendo dai sensori/); assert.equal(c.messaggi[0].extra.filo.conv, b.conv);
    await s.chiedi('Descrivi la città di Roma in una frase'); r = o.richieste.at(-1); assert.ok(!r.messages.some(m => m.role === 'assistant'), 'un discorso nuovo comincia vuoto'); assert.doesNotMatch(ult(r), /Girasole/);
    await s.chiedi('e poi?', { conv: c.conv }); r = o.richieste.at(-1); assert.match(tutti(r), /tre sensori/, 'il filo resta anche ai messaggi dopo'); assert.equal((await s.api('apri', { id: c.conv })).messaggi.at(-2).extra.filo, undefined, 'la chat già avviata non si riaggancia altrove');
    await s.chiedi('Come si chiamava il progetto della serra di cui parlavamo?'); r = o.richieste.at(-1); assert.match(tutti(r), /Descrivi il progetto Girasole|serra con tre sensori/, 'ciò di cui si parlava si cerca nelle chat');
  } finally { await s.chiudi(); o.chiudi(); }
});
test('cerca_memoria guarda anche nelle chat passate', async () => {
  let chiedi = true; const o = await finto(j => { const u = j.messages.at(-1); if (u.role === 'tool') return { testo: 'Trovato: ' + u.content.slice(0, 400) }; return /armadio/.test(u.content) && chiedi ? { chiamate: [['cerca_memoria', { testo: 'armadio larice misure' }]] } : { testo: 'Largo 180 e alto 240 centimetri, in larice.' }; }), s = await avvia({ config: conOllama(o, { cervello: { modo: 'singolo' } }) });
  try { chiedi = false; await s.chiedi('Segna le misure: armadio in larice 180 per 240'); chiedi = true; const r = await s.chiedi('Quali erano le misure per l\'armadio?'); assert.match(r.testo, /Dalle chat passate/); assert.match(r.testo, /180 per 240/); } finally { await s.chiudi(); o.chiudi(); }
});
test('una chat già avviata resta la sua; Telegram, che ne ha una sola, riprende quella dell\'app', async () => {
  const { conv, db } = await import('../server/db.js'), { riprende } = await import('../server/filo.js'), t = Date.now(), k = t.toString(36), sposta = (id, ms) => db.prepare('UPDATE messaggi SET quando=? WHERE conv=?').run(t - ms, id), nuova = (origine, id, ...m) => { const c = conv.nuova('friday', origine, id, 'Chat ' + id).id; m.forEach((x, i) => conv.aggiungi(c, i % 2 ? 'assistant' : 'user', x)); return c; };
  const vecchia = nuova('app', 'v' + k, 'Parliamo di mele', 'Le mele sono buone.'), tg = nuova('telegram', 'telegram:' + t, 'ciao', 'Ciao!'), ob = nuova('obiettivo', 'obiettivo:' + t, 'Tappa 1', 'Fatto.'); for (const x of [vecchia, tg, ob]) sposta(x, 50 * 6e4); const app = nuova('app', 'a' + k, 'Parliamo di pere e ' + k, 'Le pere sono verdi.'); sposta(app, 5 * 6e4);
  assert.equal(riprende(vecchia, 'continua'), null); assert.equal(riprende(ob, 'continua'), null); assert.equal(riprende(tg, 'continua').conv, app); assert.equal(riprende(tg, 'che ore sono?'), null); const n = nuova('app', 'n' + k); assert.equal(riprende(n, 'e poi?').conv, app); sposta(app, 4 * 36e5); sposta(vecchia, 5 * 36e5); sposta(tg, 5 * 36e5); assert.equal(riprende(n, 'e poi?'), null, 'dopo ore non è più lo stesso discorso'); assert.equal(riprende(n, 'la cosa delle pere di cui parlavamo, ' + k).conv, app); assert.equal(riprende(conv.nuova('friday', 'discord', 'discord:' + t).id, 'e poi?'), null);
});
