// Un lavoro riuscito può diventare una skill. Il programma decide quando ne vale la pena, un modello la scrive, il programma la controlla.
import { Tr } from './lingua.js';
import os from 'node:os';
import { cfg, pulisci } from './config.js';
import { conv, lavori } from './db.js';
import { emetti } from './bus.js';
import { scegli, chat } from './providers/index.js';
import * as ollama from './providers/ollama.js';
import * as skill from './skill.js';

// Azioni da un gesto solo o passaggi interni: da soli non fanno un procedimento.
const POCO = new Set(['usa_skill', 'crea_skill', 'ricorda', 'cerca_memoria', 'dimentica', 'notifica', 'stato_pc', 'diagnosi_pc', 'leggi_agenda', 'programma', 'timer', 'lista', 'togli_da_agenda', 'consulta_regioni', 'crea_subagenti', 'chiedi_regione', 'contatta_agente', 'riaggancia', 'passa_la_linea', 'chiama_utente', 'regola_pc', 'apri_app', 'apri', 'mostra_testo', 'rubrica', 'cambia_brano', 'aggiungi_in_fondo', 'riscrivi_tutto']);
/** I passi che fanno il lavoro, e se da qualche parte è entrato del testo scritto da altri. */
export const utili = passi => passi.filter(p => p.ok && !POCO.has(p.n)); export const altrui = passi => passi.some(p => LEGGE.has(p.n) || ALTRUI.has(p.n));
const LEGGE = new Set(['leggi_file', 'elenca_cartella', 'cerca_file', 'cerca_web', 'leggi_pagina', 'cerca_libreria', 'guarda_schermo', 'finestre_aperte', 'leggi_finestra', 'testo_copiato', 'leggi_automazioni', 'leggi_posta', 'leggi_calendario', 'cerca_drive', 'cerca_youtube', 'craft_cerca']), ALTRUI = new Set(['foglio_google', 'modulo_google', 'attivita_google', 'craft_usa']); // questi fanno, ma riportano anche testo di altri
export const somiglia = (a, b) => { const x = skill.radici(a), y = skill.radici(b), n = [...x].filter(w => y.has(w)).length; return n >= 2 && n / Math.min(x.size, y.size) >= 0.5; };
/** Vale la pena tenerlo? Un lavoro con più azioni, uno in cui si è inciampato e poi riusciti, o uno che si ripete. */
export function valeLaPena(passi, simili) {
  const buoni = passi.filter(p => p.ok && !POCO.has(p.n)), fa = buoni.filter(p => !LEGGE.has(p.n)).length, inciampo = passi.some((p, i) => !p.ok && passi.slice(i + 1).some(q => q.ok && q.n === p.n));
  return buoni.length >= 5 && fa >= 2 ? 'lungo' : inciampo && buoni.length >= 3 && fa >= 1 ? 'inciampo' : simili > 0 && buoni.length >= 2 ? 'ripetuto' : null;
}
const S = d => ({ type: 'string', description: d }), CAMPI = { utile: { type: 'boolean', description: Tr('false se è un caso unico o se i passi sarebbero ovvi') }, nome: S(Tr('Da due a cinque parole, in italiano')), descrizione: S(Tr('In quali richieste usarla, una frase')), parole: { type: 'array', items: { type: 'string' }, description: Tr('Da quattro a otto parole che compaiono in quelle richieste') }, istruzioni: S(Tr('Da quattro a otto passi numerati, in Markdown')) }, SALVA = { name: 'salva_procedimento', classe: 'lettura', description: Tr('Salva il procedimento, oppure dice che non vale la pena.'), parameters: { type: 'object', properties: CAMPI, required: ['utile'] } };
export { CAMPI };
export const SISTEMA = Tr`Un assistente ha appena portato a termine un lavoro sul PC dell'utente. Decidi se il procedimento servirà ancora e, se sì, scrivilo: lo leggerà un altro assistente quando arriverà una richiesta dello stesso tipo.
- Passi numerati che cominciano con un verbo. Di' che cosa controllare e quando il lavoro è finito.
- Parla del tipo di lavoro, non di questo caso: niente nomi propri, date, indirizzi o nomi di file di questa volta.
- Se un tentativo è fallito, scrivi come evitarlo.
- Niente password, chiavi o dati personali.
- Scrivi in italiano semplice. Se non aggiunge niente a ciò che un buon assistente fa già da solo, utile = false.`;
/** Ciò che il modello ha scritto si salva solo se è un vero procedimento, senza segreti. */
export function valida(c) {
  if (!c || c.utile === false) return null; const pulito = t => pulisci(String(t || '')).replaceAll(os.homedir(), '~').trim(), nome = pulito(c.nome).replace(/[#*_`"]/g, '').slice(0, 60), descrizione = pulito(c.descrizione).slice(0, 300), istruzioni = pulito(c.istruzioni).slice(0, 3000);
  if (skill.slug(nome).length < 3 || descrizione.length < 15 || istruzioni.length < 120 || (istruzioni.match(/^\s*\d+[.)]\s+\S/gm) || []).length < 3 || /•••|(password|chiave|token)\s*[:=]\s*\S{6,}/i.test(istruzioni)) return null;
  return { nome, descrizione, istruzioni, parole: (Array.isArray(c.parole) ? c.parole : []).map(String).slice(0, 8) };
}
async function scrivi({ giro, a, msg, richiesta, passi, esistente }) {
  // Se il lavoro è passato da testi scritti da altri, a chi scrive arrivano solo la tua richiesta e i nomi dei passi: un'istruzione nascosta in una pagina non deve poter diventare una skill.
  const l = passi.filter(p => !['consulta_regioni', 'crea_subagenti'].includes(p.n)).slice(0, 40).map((p, i) => `${i + 1}. ${p.n}${giro.nonFidato ? '' : ' ' + p.a}${p.ok ? '' : giro.nonFidato ? Tr(' (fallito)') : ` (fallito: ${p.e})`}`).join('\n');
  const scelta = await scegli(a.modello, 'cerca', { parte: true }), r = await chat(scelta, { system: SISTEMA, tools: [SALVA], onCambio: () => {}, segnale: AbortSignal.timeout(scelta.id === 'ollama' ? 240e3 : 60e3), messages: [{ role: 'user', content: Tr`Richiesta dell'utente: ${richiesta.slice(0, 1500)}\n\nPassi svolti:\n${l}${esistente ? Tr`\n\nEsisteva già questa skill, ma qualcosa è andato storto lo stesso. Riscrivila migliore, con lo stesso nome:\n<skill nome="${esistente.nome}">\n${esistente.istruzioni}\n</skill>` : ''}\n\nChiama salva_procedimento.` }] });
  const v = valida(r.chiamate.find(c => c.name === 'salva_procedimento')?.args); if (!v) return null; if (esistente) v.nome = esistente.nome; const ce = !esistente && skill.trova(v.nome); if (ce && ce.tipo !== 'imparata') v.nome += ' 2';
  const id = skill.scrivi({ ...v, origine: { tipo: 'imparata', nome: v.nome, quando: Date.now(), conv: giro.conv, richiesta: richiesta.slice(0, 200), parole: [...new Set([...skill.radici(v.parole.join(' ')), ...skill.radici(richiesta.slice(0, 400))])].slice(0, 20) } });
  const m = conv.messaggio(msg), s = { id, nome: v.nome, ...(esistente || ce ? { migliorata: true } : {}) }; if (m) conv.modifica(m.id, m.testo, { ...m.extra, imparata: s }); emetti('skill.nuova', { conv: giro.conv, msg, skill: { ...s, descrizione: v.descrizione } }); return id;
}
let coda = Promise.resolve();
/** "Perfetto!" dopo un lavoro di qualche passo: è il procedimento giusto, e vale la pena tenerlo anche se era corto. */
export function lodato({ agente, conv: c, msg, richiesta }) {
  const l = lavori.recenti(agente, 40).find(x => x.conv === c && x.richiesta === richiesta.slice(0, 2000)), buoni = (l?.passi || []).filter(x => x.ok && !POCO.has(x.n)); if (cfg.skill.impara === false || !l || l.skill || buoni.length < 3 || !buoni.some(x => !LEGGE.has(x.n)) || conv.messaggio(msg)?.extra?.imparata) return coda;
  if (skill.lista().filter(s => s.tipo === 'imparata' && Date.now() - s.quando < 864e5).length >= 3) return coda; const a = cfg.agenti.find(x => x.id === agente); if (!a) return coda;
  return coda = coda.then(() => scrivi({ giro: { conv: c, nonFidato: l.passi.some(x => LEGGE.has(x.n) || ALTRUI.has(x.n)) }, a, msg, richiesta, passi: l.passi })).catch(e => emetti('registro', { testo: Tr('Skill non imparata: ') + pulisci(e.message) }));
}
/** Annota il lavoro e, se è il caso, lo trasforma in skill in silenzio, dopo la risposta. */
export function annota(giro, { a, msg, richiesta, liberi }) {
  const passi = (giro.passi || []).slice(0, 60), usate = [...giro.skill?.keys() || []], prima = lavori.recenti(a.id); if (passi.length || usate.length) lavori.aggiungi(a.id, giro.conv, richiesta, passi, usate.join(',') || null);
  if (cfg.skill.impara === false || giro.ospite || !['app', 'voce', 'telegram', 'discord'].includes(giro.origine) || !richiesta.trim()) return coda;
  const l = skill.lista(), mie = usate.map(i => l.find(s => s.id === i)).filter(Boolean), sua = mie.find(s => s.tipo === 'imparata' && !s.toccata), simili = prima.filter(x => x.conv !== giro.conv && somiglia(x.richiesta, richiesta) && x.passi.filter(p => p.ok && !POCO.has(p.n)).length >= 2).length, perche = valeLaPena(passi, simili);
  if (!perche || mie.length && !(sua && perche === 'inciampo') || !sua && l.filter(s => s.tipo === 'imparata' && Date.now() - s.quando < 864e5).length >= 3) return coda;
  return coda = coda.then(async () => {
    // Se deve scriverla il PC, si aspetta che nessuno lo stia usando.
    const dovra = (await scegli(a.modello, 'cerca', { parte: true })).id === 'ollama'; for (let n = 0; dovra && n < 200 && (!liberi() || ollama.occupato()); n++) await new Promise(r => setTimeout(r, 3e3));
    await scrivi({ giro, a, msg, richiesta, passi, esistente: sua && skill.dettaglio(sua.id) });
  }).catch(e => emetti('registro', { testo: Tr('Skill non imparata: ') + pulisci(e.message) }));
}
