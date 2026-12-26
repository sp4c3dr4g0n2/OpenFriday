// Processo separato: se il riconoscitore nativo si blocca, il resto di OpenFriday continua.
import { crea, trascrivi } from './sveglia.js';
const [, , modo, a, b, c] = process.argv;
if (modo === 'ascolta') { const f = crea(+a, JSON.parse(b || '{}'), c ? c.split(',') : undefined); process.on('message', d => { const id = f(Buffer.from(d)); if (id) process.send({ agente: id }); }); }
else process.on('message', d => process.send({ pezzi: trascrivi(Buffer.from(d)) }));
process.send({ pronto: true }); process.on('disconnect', () => process.exit());
