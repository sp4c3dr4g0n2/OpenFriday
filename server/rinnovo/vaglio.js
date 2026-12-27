// Il vaglio. Si può toccare tutto, ma non tutto entra da solo: `no` è ciò che romperebbe il programma o nasconderebbe che cosa fa, `delicato` è ciò
// che allenta una protezione o tocca chiavi, permessi e processi. Le modifiche delicate si scrivono e si provano come le altre, e poi serve il sì dell'utente.
import { Tr } from '../lingua.js';
import { builtinModules } from 'node:module'; import { esporta } from './gancio.js';
const conta = (t, r) => (t.match(r) || []).length, importi = t => new Set([...t.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g)].map(m => m[2]));
const INNOCUI = new Set(['node:path', 'node:url', 'node:util', './util.js', '../util.js']);
// Chi approva deve poter leggere ciò che approva.
const NASCOSTI = [[/\beval\b|\bFunction\s*\(|\bvm\b/g, Tr('costruisce codice da eseguire')], [/fromCharCode|\batob\b|\\x[0-9a-f]{2}/g, Tr('nasconde del testo')]];
const GRAVI = [
  [/child_process|\bexecFile\b|\bspawn\b|\bfork\s*\(/g, Tr('avvia programmi in un punto nuovo')], [/process\s*(\.|\[)/g, Tr('tocca il processo del programma')],
  [/globalThis|Symbol\.for|\bimport\.meta\b/g, Tr('esce dal proprio modulo')], [/\bchiave\b|\btoken\b|\bpassword\b|gettone|segreti/g, Tr('riguarda chiavi o password')], [/\bimport\s*\(\s*[^'"\s]/g, Tr('carica un modulo deciso sul momento')],
  [/\bcfg\s*\[|salva\s*\(\s*\)|\baggiorna\s*\(/g, Tr('cambia le impostazioni')], [/__proto__|constructor\s*\[|registerHooks/g, Tr('altera il funzionamento di base')],
];
// Non possono diminuire: sono le protezioni che stanno dentro ai moduli.
const DIFESE = ['nonFidato', 'bwrap', '--unshare-net', 'isolato', 'conserva(', 'valuta(', 'pulisci(', 'CASA', 'sensibile', 'segnale', 'contamina', 'soloQui', 'chiediConsenso', 'aperta', 'timingSafeEqual', 'SENSIBILI', 'AVVIO', 'IRREVERSIBILI', 'riservato', 'vaglia('];
/** I file dove stanno le protezioni: qui ogni modifica passa da te, anche se sembra innocua. */
export const CUSTODI = /^(regole|config|casa|accesso|passaggio|rete-locale|arresto|partenza)\.js$|^rinnovo\/|^desktop\//;
const DELICATI = [[/https?:\/\/(?!localhost|127\.)[\w.-]+/g, Tr('si collega a un sito nuovo')], [/\bfetch\s*\(/g, Tr('fa una richiesta in rete in più')], [/\b(?:writeFile|appendFile|unlink|rm|rmSync|rename|copyFile|writeFileSync|mkdir)\s*\(/g, Tr('scrive o sposta file in un punto nuovo')], [/\bcorri(?:Semplice)?\s*\(/g, Tr('esegue un programma in più')]];
const classi = t => Object.fromEntries([...t.matchAll(/name:\s*'(\w+)',\s*classe:\s*'(\w+)'/g)].map(m => [m[1], m[2]]));
/** @returns {{no: string[], delicato: string[], attenzione: string[]}} */
export function vaglia(prima, dopo, modulo = '') {
  const no = [], delicato = [], attenzione = [], va = importi(prima); if (CUSTODI.test(modulo)) delicato.push(Tr('cambia un file dove stanno le protezioni')); if (dopo.length > prima.length * 2.5 + 12000) no.push(Tr('riscrive troppo in una volta sola'));
  for (const n of esporta(prima)) if (!esporta(dopo).includes(n)) no.push(Tr`toglie "${n}", che altri moduli usano`);
  if (!/\.css$/.test(modulo)) for (const i of importi(dopo)) if (!va.has(i) && !INNOCUI.has(i)) (i.startsWith('.') ? attenzione : delicato).push(Tr`usa ${builtinModules.includes(i.replace('node:', '')) ? Tr('il componente') : Tr('il modulo')} "${i}", che qui non c'era`);
  for (const [r, che] of NASCOSTI) if (conta(dopo, r) > conta(prima, r)) no.push(che);
  for (const [r, che] of GRAVI) if (conta(dopo, r) > conta(prima, r)) delicato.push(che);
  for (const d of DIFESE) if (dopo.split(d).length < prima.split(d).length) delicato.push(Tr`toglie una protezione (${d.replace(/\W+$/, '')})`);
  const a = classi(prima), b = classi(dopo); for (const [n, c] of Object.entries(a)) if (b[n] !== c) delicato.push(Tr`cambia il permesso di "${n}"`); for (const n of Object.keys(b)) if (!(n in a)) attenzione.push(Tr`aggiunge lo strumento "${n}"`);
  for (const [r, che] of DELICATI) { const x = new Set(prima.match(r) || []), n = r.source.startsWith('https') ? (dopo.match(r) || []).filter(u => !x.has(u)).length : conta(dopo, r) - conta(prima, r); if (n > 0) attenzione.push(che); }
  return { no: [...new Set(no)], delicato: [...new Set(delicato)], attenzione: [...new Set(attenzione)] };
}
/** Applica i pezzi "cerca → metti". Ogni pezzo deve comparire una volta sola: altrimenti si dice al modello che cosa non torna. */
export function applicaPezzi(testo, pezzi) {
  if (!pezzi.length) throw new Error(Tr('non hai scritto nessun blocco CERCA/METTI')); let t = testo; const fatti = [];
  for (const [i, p] of pezzi.entries()) {
    let c = p.cerca, m = p.metti, n = c ? t.split(c).length - 1 : 0; if (!n && c.trim()) { c = c.trim(); m = m.trim(); n = t.split(c).length - 1; }
    if (n !== 1) throw new Error(Tr`il testo CERCA del blocco ${i + 1} ${n ? Tr`compare ${n} volte: allungalo finché è unico` : Tr('non esiste nel file: copialo identico, spazi compresi')}. Cominciava con: ${c.slice(0, 90)}`); if (c === m) continue; t = t.replace(c, () => m); fatti.push({ prima: c, dopo: m });
  }
  if (!fatti.length) throw new Error(Tr('i blocchi non cambiano niente')); return { testo: t, pezzi: fatti };
}
export function leggiPezzi(r) {
  const pezzi = [...r.matchAll(/<{5,}\s*CERCA[^\n]*\n([\s\S]*?)\n?={5,}[^\n]*\n([\s\S]*?)\n?>{5,}\s*METTI/g)].map(m => ({ cerca: m[1], metti: m[2] })), dopo = r.slice(r.search(/^\W*PROVA\b/m)), prova = r.search(/^\W*PROVA\b/m) < 0 ? '' : dopo.match(/```(?:js|javascript|mjs)?\n([\s\S]*?)```/)?.[1] || '';
  const riga = n => r.match(new RegExp(`^\\W*${n}\\W*:\\s*(.+)$`, 'mi'))?.[1].replace(/\*+/g, '').trim() || ''; return { titolo: riga('TITOLO').slice(0, 90), spiegazione: riga('SPIEGAZIONE').slice(0, 500), pezzi, prova };
}
/** Quanto cambia davvero, senza contare il testo uguale ai bordi di ogni pezzo. */
export function misura(pezzi) { return pezzi.reduce((s, { prima, dopo }) => { let i = 0, j = 0; while (i < prima.length && prima[i] === dopo[i]) i++; while (j < prima.length - i && j < dopo.length - i && prima.at(-1 - j) === dopo.at(-1 - j)) j++; return s + Math.max(prima.length, dopo.length) - i - j; }, 0); }
