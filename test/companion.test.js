// Il companion: che cosa resta di chi aveva gli avatar, e come si accende e si spegne.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { DatabaseSync } from 'node:sqlite'; import { spawnSync } from 'node:child_process'; import { avvia } from './aiuto.js';
test('chi arriva da una versione con gli avatar non ne trova più traccia e i suoi protocolli restano validi', () => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')); fs.writeFileSync(path.join(casa, 'config.json'), JSON.stringify({ cartella: casa, avatar: { desktop: 'sempre', altezza: 190 }, agenti: [{ id: 'friday', nome: 'Friday', avatar: { corpo: 'x' }, avatarPrima: {}, avatarDa: 'lui' }] }));
  const d = new DatabaseSync(path.join(casa, 'friday.db')); d.exec('CREATE TABLE protocolli(id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE COLLATE NOCASE, alias TEXT, passi TEXT NOT NULL, volte INTEGER DEFAULT 0, ultima INTEGER, esito TEXT)'); const metti = (n, p) => d.prepare('INSERT INTO protocolli(nome, passi) VALUES(?,?)').run(n, JSON.stringify(p));
  metti('Festa', [{ tipo: 'volume', volume: 50 }, { tipo: 'avatar', acceso: true }]); metti('Calma', [{ tipo: 'avatar', acceso: false }, { tipo: 'volume', volume: 10 }]); metti('Solo via', [{ tipo: 'avatar', acceso: false }]); d.close();
  const x = spawnSync(process.execPath, ['--input-type=module', '-e', `const p = await import(${JSON.stringify(new URL('../server/protocolli.js', import.meta.url).href)}), { cfg } = await import(${JSON.stringify(new URL('../server/config.js', import.meta.url).href)}); console.log('@@' + JSON.stringify({ l: p.lista().map(x => [x.nome, x.passi.map(y => y.che)]), avatar: 'avatar' in cfg, agenti: cfg.agenti.flatMap(a => Object.keys(a)).filter(k => /avatar/.test(k)) })); process.exit(0)`], { env: { ...process.env, OPENFRIDAY_HOME: casa, OPENFRIDAY_MUTO: '1' }, encoding: 'utf8' });
  const r = JSON.parse(x.stdout.split('@@')[1] || assert.fail(x.stderr)); fs.rmSync(casa, { recursive: true, force: true }); assert.equal(r.avatar, false); assert.deepEqual(r.agenti, []);
  const l = Object.fromEntries(r.l); assert.deepEqual(l.Festa, ['Porta il volume al 50%', 'Mostra il companion']); assert.deepEqual(l.Calma, ['Porta il volume al 10%']); assert.deepEqual(l['Solo via'], ['Nasconde il companion']);
});
test('un protocollo accende e spegne il companion, e la scelta resta', async () => {
  const s = await avvia({}); try {
    const f = async si => { const p = await s.api('salva_protocollo', { nome: si ? 'Mostra' : 'Nascondi', passi: [{ tipo: 'globo', acceso: si }] }); await s.api('avvia_protocollo', { id: p.id }); return (await s.api('avvio')).config.globo.attivo; };
    assert.equal(await f(false), false); assert.equal(await f(true), true); assert.ok(!(await s.api('strumenti')).some(t => ['indica', 'gesto', 'cambia_aspetto'].includes(t.nome))); await assert.rejects(s.api('salva_avatar', {}));
  } finally { await s.chiudi(); }
});
