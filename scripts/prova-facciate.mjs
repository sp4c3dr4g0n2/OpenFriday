// Ogni modulo sostituibile deve esportare proprio i nomi che il gancio legge: altrimenti il programma non parte.
import { esporta, originale, BASE } from '../server/rinnovo/gancio.js'; import { MODULI } from '../server/rinnovo/mappa.js';
let male = 0; for (const m of MODULI) { const letti = esporta(originale(m)).sort(), veri = Object.keys(await import(BASE + m)).sort(), no = veri.filter(x => !letti.includes(x)), piu = letti.filter(x => !veri.includes(x)); if (no.length || piu.length) { male++; console.log(m, 'mancano:', no.join(), 'in più:', piu.join()); } }
console.log(male ? `${male} moduli da sistemare` : `${MODULI.length} moduli a posto`); process.exit(male ? 1 : 0);
