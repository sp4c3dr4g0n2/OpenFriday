// Il diario dei rinnovi, su disco: che cosa è cambiato, da quando, e la versione a cui tornare.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { CASA } from '../config.js'; import { MODULI, AREE, esisteModulo } from './mappa.js'; import { raccolti } from './sopra.js'; import { originale } from './gancio.js';
export const DIR = path.join(CASA, 'rinnovo'); const F = path.join(DIR, 'stato.json'), ACCESO = path.join(DIR, 'acceso');
export const impronta = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);
const vuoto = { guardia: 'mani', cambi: [], coda: [], attivi: {}, buoni: 0, base: null };
export const stato = (() => { try { return { ...structuredClone(vuoto), ...JSON.parse(fs.readFileSync(F, 'utf8')) }; } catch { return structuredClone(vuoto); } })();
export function salva() { stato.caldi = MODULI; fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); fs.writeFileSync(F + '.tmp', JSON.stringify(stato, null, 1), { mode: 0o600 }); fs.renameSync(F + '.tmp', F); }
export const cambio = id => { const c = stato.cambi.find(x => x.id === id); if (!c) throw new Error(Tr('Questa modifica non esiste più')); return c; };
const cartella = id => path.join(DIR, id);
export function deposita(id, file) { fs.mkdirSync(cartella(id), { recursive: true, mode: 0o700 }); for (const [n, t] of Object.entries(file)) fs.writeFileSync(path.join(cartella(id), n), t, { mode: 0o600 }); }
export const leggi = (id, n) => { try { return fs.readFileSync(path.join(cartella(id), n), 'utf8'); } catch { return ''; } };
/** Il testo del modulo in uso adesso: quello del pacchetto o l'ultima modifica accettata. */
export const corrente = m => stato.attivi[m] ? leggi(stato.attivi[m], 'nuovo.js') : originale(m);
export const inOsservazione = () => stato.cambi.find(c => c.stato === 'osservazione');
/** Torna alla versione precedente di quella modifica, sul registro. */
export function stacca(c, nuovo, motivo) { if (stato.attivi[c.modulo] === c.id) { if (c.su && leggi(c.su, 'nuovo.js')) stato.attivi[c.modulo] = c.su; else delete stato.attivi[c.modulo]; } Object.assign(c, { stato: nuovo, motivo, fine: Date.now() }); salva(); }
/** All'avvio: quali versioni caricare. Una modifica scritta per un programma diverso, o in osservazione quando tutto si è chiuso male, resta fuori. */
export function allAvvio() {
  const r = new Map(), male = fs.existsSync(ACCESO), o = inOsservazione(); if (o && male) stacca(o, 'annullata', Tr('il programma si era chiuso male mentre era in osservazione'));
  // Ciò che il paracadute ha lasciato fuori: l'avvio di prima non era finito.
  for (const x of raccolti()) { const c = stato.cambi.find(c => c.id === x.id); if (c && stato.attivi[c.modulo] === c.id) stacca(c, 'annullata', Tr('il programma non partiva: ') + (x.perche || Tr('si è chiuso mentre si accendeva'))); }
  for (const [m, id] of Object.entries(stato.attivi)) {
    const c = stato.cambi.find(x => x.id === id), t = leggi(id, 'nuovo.js'), b = esisteModulo(m) && impronta(originale(m));
    if (!c || !t || c.base !== b || impronta(t) !== c.impronta) { delete stato.attivi[m]; for (const x of stato.cambi) if (x.modulo === m && ['attiva', 'osservazione', 'pronta', 'fila'].includes(x.stato)) Object.assign(x, { riportare: ['attiva', 'osservazione'].includes(x.stato) ? 'uso' : 'attesa', stato: 'superata', motivo: Tr('il programma è stato aggiornato') }); salva(); continue; } if (MODULI.includes(m)) r.set(m, t);
  }
  if (!AREE[stato.guardia]) stato.guardia = 'mani'; if (inOsservazione()) segna(); else spegni(); return r;
}
export const segna = () => { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); fs.writeFileSync(ACCESO, ''); }, spegni = () => fs.rmSync(ACCESO, { force: true });
/** Il motore non è partito con le modifiche: si tolgono, prima quella in osservazione. Vero se qualcosa è cambiato e vale la pena ripartire. */
export function colpa(e) { const o = inOsservazione(), l = o ? [o] : Object.values(stato.attivi).map(id => stato.cambi.find(c => c.id === id)).filter(Boolean); if (!l.length) return false; for (const c of l) stacca(c, 'annullata', Tr('il programma non partiva: ') + String(e?.message || e).slice(0, 160)); return true; }
