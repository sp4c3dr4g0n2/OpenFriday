// Processo separato per la parola di attivazione personale: addestramento e ascolto non devono mai bloccare la chat.
import fs from 'node:fs';
import { addestra, ascolta, impacchetta, spacchetta, daPcm } from './orecchio.js';
const [, , modo, dati] = process.argv; const via = process.send.bind(process);
if (modo === 'ascolta') {
  const o = JSON.parse(dati), f = await ascolta(Object.fromEntries(o.parole.map(p => [p.id, spacchetta(fs.readFileSync(p.file))])), o.soglia); let coda = Promise.resolve(), attesa = 0;
  process.on('message', d => { if (attesa > 40) return; attesa++; coda = coda.then(async () => { const e = await f(daPcm(Buffer.from(d))); if (e) via({ parola: e.id, sicurezza: e.sicurezza }); }).catch(e => via({ errore: e.message })).finally(() => attesa--); });
} else process.on('message', async d => { try { const r = await addestra(d.registrazioni.map(x => Buffer.from(x)), d.lettura && Buffer.from(d.lettura), q => via({ avanza: q })); via({ fatto: { ...r, modello: impacchetta(r.modello) } }); } catch (e) { via({ errore: e.message }); } });
via({ pronto: true }); process.on('disconnect', () => process.exit());
