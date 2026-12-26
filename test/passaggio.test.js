// Il nome del programma fino alla 3.22 era scritto con la y: chi aggiorna deve ritrovare tutto, sotto il nome giusto.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { DatabaseSync } from 'node:sqlite'; import { fileURLToPath } from 'node:url';
import { senzaNome, ordine } from '../server/inglese.js'; import { leggiTempo } from '../server/tempo.js';
const WIN = process.platform === 'win32', radice = f => new URL('../server/' + f, import.meta.url).href;
/** Una persona finta, con la sua cartella utente: niente di vero viene toccato. */
function persona() {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'passaggio-')), d = (...x) => { const p = path.join(h, ...x); fs.mkdirSync(path.dirname(p), { recursive: true }); return p; }, dati = n => WIN ? path.join(h, 'Roaming', n === 'openfryday' ? 'OpenFryday' : 'OpenFriday', 'dati') : path.join(h, 'share', n);
  const env = { ...process.env, HOME: h, USERPROFILE: h, APPDATA: path.join(h, 'Roaming'), XDG_DATA_HOME: path.join(h, 'share'), XDG_CONFIG_HOME: path.join(h, 'conf'), OPENFRIDAY_LINGUA: 'it', OPENFRIDAY_VECCHIO: '/inesistente', DBUS_SESSION_BUS_ADDRESS: 'unix:path=/inesistente' }; delete env.OPENFRIDAY_HOME;
  const apri = () => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const c = await import(${JSON.stringify(radice('casa.js'))}); if (c.bloccato) { console.log(JSON.stringify({ trasloco: c.trasloco })); process.exit(0); } const { cfg } = await import(${JSON.stringify(radice('config.js'))}), { db } = await import(${JSON.stringify(radice('db.js'))}); const t = (q) => db.prepare(q).all(); console.log(JSON.stringify({ trasloco: c.trasloco, casa: c.CASA, cfg, conv: t('SELECT * FROM conversazioni ORDER BY id'), msg: t('SELECT * FROM messaggi'), mem: t('SELECT * FROM memorie'), trovate: t("SELECT rowid FROM memorie_f WHERE memorie_f MATCH 'friday'"), copie: t('SELECT * FROM copie'), azioni: (() => { try { return t('SELECT * FROM azioni'); } catch { return []; } })(), versione: t('PRAGMA user_version')[0].user_version }));`], { env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout.trim().split('\n').at(-1)); };
  return { h, d, dati, env, apri, via: () => fs.rmSync(h, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }) };
}
function vecchia(p, dove) {
  const f = path.join(dove, 'fryday.db'); fs.mkdirSync(dove, { recursive: true }); const db = new DatabaseSync(f), lavoro = path.join(p.h, 'Fryday');
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE conversazioni(id TEXT PRIMARY KEY, agente TEXT NOT NULL, titolo TEXT, origine TEXT, creata INTEGER, aggiornata INTEGER); CREATE TABLE messaggi(id INTEGER PRIMARY KEY, conv TEXT NOT NULL REFERENCES conversazioni(id) ON DELETE CASCADE, ruolo TEXT, testo TEXT, extra TEXT, quando INTEGER); CREATE TABLE copie(id INTEGER PRIMARY KEY, percorso TEXT NOT NULL, copia TEXT, quando INTEGER, conv TEXT, annullata INTEGER DEFAULT 0); CREATE TABLE memorie(id INTEGER PRIMARY KEY, agente TEXT, testo TEXT NOT NULL, fissa INTEGER DEFAULT 0, origine TEXT, quando INTEGER); CREATE VIRTUAL TABLE memorie_f USING fts5(testo, content='memorie', content_rowid='id', tokenize='unicode61 remove_diacritics 2'); CREATE TRIGGER mi AFTER INSERT ON memorie BEGIN INSERT INTO memorie_f(rowid,testo) VALUES(new.id,new.testo); END; CREATE TRIGGER mu AFTER UPDATE OF testo ON memorie BEGIN INSERT INTO memorie_f(memorie_f,rowid,testo) VALUES('delete',old.id,old.testo); INSERT INTO memorie_f(rowid,testo) VALUES(new.id,new.testo); END; CREATE TABLE azioni(id INTEGER PRIMARY KEY, agente TEXT, conv TEXT, args TEXT, annulla TEXT);`);
  const m = (t, ...a) => db.prepare(`INSERT INTO ${t} VALUES(${a.map(() => '?').join()})`).run(...a);
  m('conversazioni', 'c1', 'fryday', 'Chat di prova', 'app', 1, 1); m('conversazioni', 'battito:fryday', 'fryday', 'Battito', 'battito', 1, 1); m('conversazioni', 'c2', 'friday', 'Con il mio agente', 'app', 1, 1); m('conversazioni', 'c3', 'jarvis', 'Altro', 'app', 1, 1);
  m('messaggi', 1, 'c1', 'user', 'Ciao Fryday, come va?', null, 1); m('messaggi', 2, 'battito:fryday', 'assistant', 'niente di nuovo', '{"da":"fryday"}', 1); m('memorie', 1, 'fryday', 'Fryday deve parlare piano la sera', 1, 'utente', 1);
  m('copie', 1, path.join(lavoro, 'nota.txt'), path.join(p.dati('openfryday'), 'copie', '1-nota.txt'), 1, 'c1', 0); m('azioni', 1, 'fryday', 'battito:fryday', '{"agente":"fryday"}', JSON.stringify({ file: path.join(lavoro, 'nota.txt') }));
  return db;
}
const impostazioni = p => ({ agente: 'fryday', cartella: path.join(p.h, 'Fryday'), autorizzati: [path.join(p.h, 'Fryday', 'sotto'), path.join(p.h, 'FrydayAltro')], agenti: [{ id: 'fryday', nome: 'Fryday', tema: 'fryday', voce: 'Kore', carattere: 'Ti chiami Fryday e parli chiaro.', metodo: 'equilibrio' }, { id: 'friday', nome: 'Friday', carattere: 'Un agente mio', metodo: 'equilibrio' }], scorciatoie: { attive: true, tasti: { 'agente-fryday': 'Ctrl+Alt+Y' } }, provider: { ollama: { url: 'http://127.0.0.1:1', modelli: { 'fryday_v2:latest': { contesto: 4096 } } } }, backup: { attivo: false } });

test('chi aggiorna ritrova chat, memoria, impostazioni e file sotto il nome giusto', () => {
  const p = persona(), v = p.dati('openfryday'), n = p.dati('openfriday'); try {
    const db = vecchia(p, v); fs.writeFileSync(path.join(v, 'config.json'), JSON.stringify(impostazioni(p))); fs.writeFileSync(path.join(v, 'gettone-locale'), 'g'.repeat(43)); fs.writeFileSync(p.d('Fryday', 'nota.txt'), 'mia'); if (!WIN) fs.writeFileSync(p.d('conf', 'OpenFryday', 'Preferences'), '{}');
    // Chi la chiude di colpo lascia le ultime scritture nel file di appoggio: devono seguire l'archivio. Su Windows un archivio aperto non si sposta.
    if (WIN) db.close(); const a = p.apri(); if (!WIN) db.close();
    assert.equal(a.trasloco, 'fatto'); assert.equal(a.casa, n); assert.equal(fs.existsSync(v), false); assert.equal(fs.readFileSync(path.join(n, 'gettone-locale'), 'utf8'), 'g'.repeat(43)); if (!WIN) { assert.ok(fs.existsSync(path.join(p.h, 'conf/OpenFriday/Preferences'))); assert.equal(fs.existsSync(path.join(p.h, 'conf/OpenFryday')), false); }
    assert.equal(a.cfg.agente, 'friday'); assert.deepEqual(a.cfg.agenti.map(x => x.id), ['friday', 'friday-2', 'jarvis', 'ultron']); assert.equal(a.cfg.agenti[0].nome, 'Friday'); assert.equal(a.cfg.agenti[0].tema, 'friday'); assert.equal(a.cfg.agenti[0].carattere, 'Ti chiami Friday e parli chiaro.'); assert.equal(a.cfg.agenti[1].carattere, 'Un agente mio');
    assert.equal(a.cfg.scorciatoie.tasti['agente-friday'], 'Ctrl+Alt+Y'); assert.ok(a.cfg.provider.ollama.modelli['fryday_v2:latest'], 'il nome di un modello tuo resta com\'è');
    assert.equal(a.cfg.cartella, path.join(p.h, 'Friday')); assert.equal(fs.readFileSync(path.join(p.h, 'Friday/nota.txt'), 'utf8'), 'mia'); assert.deepEqual(a.cfg.autorizzati, [path.join(p.h, 'Friday', 'sotto'), path.join(p.h, 'FrydayAltro')]);
    assert.deepEqual(a.conv.map(x => [x.id, x.agente]), [['battito:friday', 'friday'], ['c1', 'friday'], ['c2', 'friday-2'], ['c3', 'jarvis']]); assert.equal(a.msg.length, 2); assert.equal(a.msg[0].testo, 'Ciao Fryday, come va?', 'una chat resta come l\'hai scritta'); assert.equal(a.msg[1].conv, 'battito:friday'); assert.equal(a.msg[1].extra, '{"da":"friday"}');
    assert.deepEqual([a.mem[0].agente, a.mem[0].testo, a.trovate.length], ['friday', 'Friday deve parlare piano la sera', 1]); assert.equal(a.copie[0].percorso, path.join(p.h, 'Friday', 'nota.txt')); assert.equal(a.copie[0].copia, path.join(n, 'copie', '1-nota.txt')); assert.equal(JSON.parse(a.azioni[0].annulla).file, path.join(p.h, 'Friday', 'nota.txt')); assert.equal(a.azioni[0].args, '{"agente":"friday"}');
    const b = p.apri(); assert.equal(b.trasloco, ''); assert.deepEqual([b.conv, b.msg, b.mem, b.copie, b.cfg.agenti, b.versione], [a.conv, a.msg, a.mem, a.copie, a.cfg.agenti, 1], 'la seconda volta non cambia più nulla');
  } finally { p.via(); }
});
test('una cartella di lavoro scelta da te non si sposta, e se quella nuova c\'è già non si mescolano', () => {
  const p = persona(), v = p.dati('openfryday'); try {
    vecchia(p, v).close(); fs.writeFileSync(path.join(v, 'config.json'), JSON.stringify(impostazioni(p))); fs.writeFileSync(p.d('Fryday', 'nota.txt'), 'mia'); fs.writeFileSync(p.d('Friday', 'altro.txt'), 'altro');
    const a = p.apri(); assert.equal(a.cfg.cartella, path.join(p.h, 'Fryday')); assert.equal(a.copie[0].percorso, path.join(p.h, 'Fryday', 'nota.txt')); assert.deepEqual(fs.readdirSync(path.join(p.h, 'Friday')), ['altro.txt']); assert.equal(a.cfg.agente, 'friday');
  } finally { p.via(); }
});
test('mentre la versione di prima è aperta i dati non si toccano', { skip: WIN }, async () => {
  const p = persona(), v = p.dati('openfryday'), k = spawn(process.execPath, ['-e', 'process.title="openfryday-desktop";console.log(1);setInterval(()=>{},1e3)'], { stdio: ['ignore', 'pipe', 'inherit'] }); try {
    await new Promise(r => k.stdout.once('data', r)); vecchia(p, v).close(); fs.writeFileSync(path.join(v, 'config.json'), JSON.stringify(impostazioni(p))); fs.symlinkSync(`${os.hostname()}-${k.pid}`, p.d('conf', 'OpenFryday', 'SingletonLock'));
    assert.deepEqual(p.apri(), { trasloco: 'aperta' }); assert.ok(fs.existsSync(path.join(v, 'fryday.db'))); assert.equal(fs.existsSync(p.dati('openfriday')), false);
    const r = spawnSync(process.execPath, [fileURLToPath(radice('avvio.js'))], { env: { ...p.env, OPENFRIDAY_PORTA: '1' }, encoding: 'utf8', timeout: 15000 }); assert.equal(r.status, 1); assert.match(r.stderr, /ancora aperta/);
    const fine = new Promise(r => k.once('exit', r)); k.kill(); await fine; assert.equal(p.apri().trasloco, 'fatto');
  } finally { k.kill(); p.via(); }
});
test('una copia di sicurezza fatta con il nome di prima si ripristina ancora', () => {
  const p = persona(), n = p.dati('openfriday'), R = path.join(n, 'ripristino'); try {
    p.apri(); vecchia(p, R).close(); fs.writeFileSync(path.join(R, 'config.json'), JSON.stringify(impostazioni(p))); fs.writeFileSync(path.join(R, 'pronto'), '');
    const a = p.apri(); assert.equal(a.conv.length, 4); assert.equal(a.cfg.agente, 'friday'); assert.equal(a.conv[0].agente, 'friday'); assert.ok(!fs.existsSync(path.join(n, 'fryday.db'))); assert.ok(fs.readdirSync(n).some(x => x.startsWith('prima-del-ripristino')));
  } finally { p.via(); }
});
test('Friday l\'agente e Friday il giorno', () => {
  const o = new Date(2026, 11, 26, 10, 0), q = t => leggiTempo(t, o)?.data; // sabato
  for (const t of ['Friday, wake me up at 8', 'Friday wake me up at 8', 'Hey Friday, wake me up at 8', 'Friday, svegliami alle 8', 'svegliami alle 8 Friday', 'Ciao Friday, svegliami alle 8']) assert.equal(q(t), '2026-12-27T08:00', t);
  for (const t of ['Friday at 8 wake me up', 'wake me up on Friday at 8', 'Friday, wake me up on Friday at 8', 'svegliami venerdì alle 8', 'Friday, svegliami venerdì alle 8']) assert.equal(q(t), '2027-01-01T08:00', t);
  assert.equal(leggiTempo('Friday, I love pizza', o), null); assert.deepEqual(leggiTempo('every Friday at 9', o), { ora: '09:00', giorni: [5] }); assert.equal(senzaNome('Friday I have a meeting'), 'Friday I have a meeting');
  assert.equal(ordine('Friday set a timer for 10 minutes', ['Friday']), 'Friday, metti un timer di 10 minuti'); assert.equal(ordine('Friday at 5 I have a meeting', ['Friday']), 'Friday at 5 I have a meeting');
});
