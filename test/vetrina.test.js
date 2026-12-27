import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { cfg } from '../server/config.js'; import { valuta } from '../server/regole.js'; import { esegui as lancia } from '../server/strumenti/file.js'; import { esegui, catalogo } from '../server/strumenti/index.js';
const G = (x = {}) => ({ origine: 'app', ...x });
test('"2 passi su 7" non è un comando da amministratore; su vero sì', () => {
  cfg.autonomia = 'piena'; const chiede = c => valuta({ classe: 'comando', comando: c }, G()).chiedi;
  for (const c of ['echo "2 passi su 7"', "python3 - <<'EOF'\nt='''8,1 GB su 31 GB'''\nEOF", 'grep -r "su " .', "python3 -c \"print('su rosso')\"", 'cat <<E\nsu questo file ci sono dati\nE']) assert.equal(chiede(c), false, c);
  for (const c of ['su', 'su -', 'su root', 'su -c "id"', 'echo x | su -c id', 'ls; su root -c id', 'bash -c "su root -c id"', "bash -c 'su'", 'bash -c "su"', '/bin/su mario', 'env su root', 'su mario -c id', 'x=$(su -c id)', 'true && su', 'su --login', 'sudo ls', '"su" root', 'if true; then su -; fi', 'echo ciao\nsu root']) assert.equal(chiede(c), true, c);
});
const conBwrap = await lancia('true', { cartella: '/', isolato: 'vetrina' }).then(r => / 0\]/.test(r));
test('un comando in vetrina legge, non scrive, non esce e non vede le credenziali', { skip: !conBwrap && 'qui bwrap non c\'è' }, async () => {
  const d = fs.mkdtempSync(path.join(os.homedir(), '.prova-vetrina-')), f = path.join(d, 'dati.txt'), usa = c => lancia(c, { cartella: '/', isolato: 'vetrina' }); fs.writeFileSync(f, '3\n4\n');
  try {
    assert.match(await usa(`awk '{s+=$1} END {print "somma " s}' '${f}'`), /somma 7/); assert.match(await usa(`rm '${f}'; echo rotto > '${f}'; echo fine`), /fine/); assert.equal(fs.readFileSync(f, 'utf8'), '3\n4\n', 'il file è rimasto com\'era');
    assert.match(await usa('getent hosts example.com || echo senza rete'), /senza rete/); assert.match(await usa('ls -A ~/.ssh ~/.openfryday 2>/dev/null | grep -v : | wc -w'), /^0\b/m, 'le cartelle riservate sono vuote');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
test('chi rilegge rifà i conti anche se nel testo c\'è "su"; ciò che chiede un permesso resta chiuso', async () => {
  cfg.autonomia = 'piena'; fs.mkdirSync(cfg.cartella, { recursive: true }); const usa = comando => esegui({ nodo: 'critico', origine: 'app', conv: 'x' }, { id: '1', name: 'esegui_comando', args: { comando } }, catalogo());
  const r = await usa('echo "8,1 GB su 31 GB: $((81 * 100 / 310))%"'); assert.ok(r.ok, r.content); assert.match(r.content, /26%/); for (const c of ['su root -c id', 'rm -rf /tmp/qualcosa', 'cat ~/.ssh/id_ed25519']) { const x = await usa(c); assert.equal(x.ok, false, c); assert.match(x.content, /Chi rilegge/); }
});
