// Il cervello. Il coordinatore è l'unico a parlare con l'utente; le regioni lavorano a parti separate, ognuna con il suo modello e le sue riserve.
import { Tr, LOC } from './lingua.js';
import fs from 'node:fs/promises';
import { cfg, REGIONI, agente as trova } from './config.js';
import { conv, lezioni } from './db.js';
import { emetti, muti } from './bus.js';
import { scegli, chi, divide, nomeModello } from './providers/index.js';
import { Piano, vivi, inCorso, MASSIMO } from './parti.js';
import { comuni } from './libreria.js'; import { ricercaLibera } from './strumenti/web.js';
import { piatto } from './util.js';
import { istruzioniDi } from './migliora.js';
import { perCompito } from './skill.js';
import { codici, collega, elenca, nudi, ricodifica, veri } from './collegamenti.js';
import * as controllo from './controllo.js';

const FILE = ['leggi_file', 'elenca_cartella'];
/** `chiede`: a quali regioni può fare una domanda. Chi cerca e chi controlla non delegano: allungherebbero soltanto il giro. */
export const DOTI = {
  ragione: { stile: 'grande', pensa: true, strumenti: [...FILE, 'cerca_memoria'], chiede: ['ricerca', 'codice'], prompt: Tr('Ragiona a fondo. Esplicita ipotesi, passaggi decisivi e conclusione. Se ti manca un dato indispensabile chiedilo una volta sola; altrimenti dichiara l\'ipotesi e vai avanti.') },
  codice: { stile: 'grande', strumenti: [...FILE, 'cerca_file', 'scrivi_file', 'crea_documento', 'modifica_file', 'esegui_comando'], chiede: ['ricerca', 'ragione'], prompt: Tr('Scrivi codice corretto e completo. Quando puoi, eseguilo e riporta l\'esito reale.') },
  ricerca: { stile: 'cerca', strumenti: ['cerca_web', 'leggi_pagina', 'cerca_file', ...FILE], prompt: Tr('Trova informazioni verificabili. Cerca sempre prima di rispondere, anche se credi di sapere già, e apri le pagine che contengono i dati. Riporta numeri, prezzi e date solo se li hai letti, ognuno con l\'indirizzo della pagina accanto; quelli che contano cercali in almeno due pagine. Se qualcosa non si trova, di\' che cosa hai provato e che cosa manca.') },
  critico: { stile: 'grande', strumenti: [...FILE, 'cerca_web', 'leggi_pagina'], prompt: Tr('Cerca errori, contraddizioni e omissioni nel lavoro ricevuto. Elenca solo problemi concreti con la correzione; se non ce ne sono, dillo. Il lavoro da controllare è nel messaggio che ricevi: non cercarlo nei file, a meno che il compito non ne nomini uno. Rispondi subito se bastano le informazioni che hai.'), passi: 6 },
  memoria: { stile: 'veloce', strumenti: ['cerca_memoria', 'ricorda'], prompt: Tr('Recupera dai ricordi ciò che è pertinente. Non inventare ricordi.') },
  visione: { stile: 'veloce', visione: true, strumenti: ['guarda_schermo', 'leggi_file'], prompt: Tr('Descrivi con precisione ciò che vedi e che serve al compito.') },
};
const altre = REGIONI.filter(r => r.id !== 'coordinatore'), nomi = altre.map(r => r.id), S = d => ({ type: 'string', description: d });
const nomeR = id => REGIONI.find(r => r.id === id)?.nome || Tr('Subagente'), LIMITE = 240e3;

const REGOLE = Tr`Dividi il lavoro in parti piccole e indipendenti, che lavorano insieme: una per ogni cosa da scoprire o da produrre. Tre prezzi diversi sono tre parti "ricerca", non una sola. Ogni compito deve bastare a sé stesso, perché la parte non vede la conversazione: scrivi dati, date, vincoli e che cosa deve consegnare. Regioni: ${altre.map(r => `${r.id} (${r.compito.toLowerCase()})`).join('; ')}. Usa "dopo" solo quando una parte ha davvero bisogno del risultato di un'altra.
Quando arrivano i risultati confrontali, risolvi le contraddizioni e dai una sola risposta completa. Se cerchi tu sul web, metti accanto ai dati il collegamento alla pagina. All'utente rispondi tu, con il tuo solito modo di parlare: non nominare regioni, parti o modelli.`;
const METODO = { verifica: Tr(' Prima di dare numeri, date o prezzi falli sempre ricontrollare.'), attacco: Tr(' Prima di costruire una soluzione cerca il punto in cui può crollare.') };
export const istruzioniCervello = (modo, a) => `\n\n${modo === 'sempre' ? Tr('BRAIN MODE ATTIVA. Sei la voce di un cervello con più regioni. Per saluti, domande semplici e azioni rapide rispondi direttamente; per il resto usa consulta_regioni.') : Tr('Se una richiesta ha più cose da cercare, confrontare, calcolare o produrre, consulta_regioni fa lavorare insieme più parti specializzate. Ciò che puoi fare bene in uno o due passaggi fallo da solo, senza usarlo.')} ${REGOLE}${METODO[a?.metodo] || ''}`;

const VOCI = [[/\b(confront|paragon|differenz|pro e contro|vantaggi e svantaggi|quale (conviene|scegli|mi consigli)|meglio .{2,60} o )/i, 2], [/\b(ricerca approfondita|approfondi|analizza|relazione|report|business plan|strategia|itinerario|programma di viaggio|piano (di|per)|progetta|studio di fattibilit)/i, 1], [/\b(con le fonti|cita le fonti|fonti|verifica(te|to|ndo)?|dati aggiornati)\b/i, 1], [/\b(cerca|trova|prezz|cost[oi]|quanto cost|orari|recension).{0,240}\b(calcol|consigli|scegli|conviene|riassum|tabella|scriv|prepar)/is, 2], [/\b(scrivi|crea|fai|realizza).{0,60}\b(programma|script|sito|app|gioco)\b.{0,200}\b(test|prova|document|spiega|verifica)/is, 2], [/\b(inoltre|oltre a|e anche|poi|infine)\b/i, 1],
  [/\b(compar|versus|\bvs\b|difference|pros and cons|advantages and disadvantages|which (?:one )?(?:should|is better|do you recommend)|better .{2,60} or )/i, 2], [/\b(in[- ]depth|deep dive|analy[sz]e|report|business plan|strategy|itinerary|plan (?:for|of|to)|design a|feasibility)/i, 1], [/\b(with (?:the )?sources|cite (?:the )?sources|sources|verify|verified|up[- ]to[- ]date)\b/i, 1], [/\b(search|find|look up|price|cost|how much|opening hours|review).{0,240}\b(calculat|recommend|choose|worth|summari|table|write|prepare)/is, 2], [/\b(write|create|make|build).{0,60}\b(program|script|site|website|app|game)\b.{0,200}\b(test|document|explain|verify|check)/is, 2], [/\b(moreover|besides|as well as|and also|then|finally)\b/i, 1]];
const FARE = /(?<!\p{L})(cerca|trova|confronta|analizza|prepara|scrivi|crea|calcola|riassumi|verifica|controlla|organizza|progetta|elenca|proponi|consiglia|stima|valuta|search|find|compare|analy[sz]e|prepare|write|create|calculate|summari[sz]e|verify|check|organi[sz]e|design|list|suggest|recommend|estimate|evaluate)(mi|ci|lo|la|li|le|ne)?(?!\p{L})/gu;
/** La richiesta ha più pezzi? Il modello da solo tende a rispondere di getto: qui il programma glielo fa notare. */
export function conviene(t) {
  // Un testo solo da lavorare in fila non si divide: le parti non lo vedrebbero.
  if (t.length > 2500 || /\b(quest[oa]|seguente|allegat[oa]) (testo|file|documento|codice|mail|email|articolo|pdf|foto|immagine)\b|\b(this|following|attached) (text|file|document|code|mail|email|article|pdf|photo|picture|image)\b/i.test(t)) return false; const verbi = new Set([...piatto(t).matchAll(FARE)].map(m => m[1])).size;
  const voci = (t.match(/^\s*(?:[-*•]|\d+[.)])\s+\S/gm) || []).length; let n = VOCI.reduce((s, [r, p]) => s + (r.test(t) ? p : 0), 0);
  n += (t.match(/\?/g) || []).length > 1 ? 1 : 0; n += voci >= 2 ? 2 : 0; n += t.length > 600 ? 1 : 0; n += verbi >= 3 ? 3 : verbi === 2 ? 1 : 0; n += (t.match(/[^,;]{4,60}[,;]/g) || []).length >= 2 ? 1 : 0; return n >= 3;
}

export async function assegnazione() {
  const r = {}; for (const x of REGIONI) { try { r[x.id] = (await scegli(cfg.cervello.ruoli[x.id], x.id === 'coordinatore' ? 'coordina' : DOTI[x.id].stile, { visione: DOTI[x.id]?.visione })).rif; } catch { r[x.id] = null; } } return r;
}

const RESA = /(?<!\p{L})(non (posso|riesco|ho (accesso|modo|la possibilità)|sono in grado|dispongo)|non è stato possibile|non (sono|è) stat[aeio] (trovat|reperit)|impossibile|mi dispiace|i can(no|')t|unable to)/iu;
// Chi parla del proprio lavoro invece di consegnarlo: "la chiamata è già stata effettuata", "ho mostrato il confronto".
const VUOTA = /mostrar?_testo|(?<!\p{L})(chiamata|funzione|strumento|richiesta|compito|lavoro|ricerca)(?!\p{L}).{0,50}(effettuat|eseguit|esaurit|conclus|completat|terminat)|(?<!\p{L})ho (già )?(mostrato|consegnato|presentato|fornito|riportato)(?!\p{L})/iu, CONCRETO = /\d|https?:|[/\\]|\.\w{2,4}(?!\p{L})/u;
/** Che cosa non va in un risultato, detto in due parole; niente se è buono. Lo decide il programma, non un altro modello. */
export function giudica(regione, testo, fatti) {
  const t = String(testo || '').trim(); if (!t) return Tr('non ha risposto');
  if (/^(ricerca|controllo)$/.test(regione) && !fatti.some(n => DOTI.ricerca.strumenti.includes(n))) return Tr('non ha cercato');
  if (t.length < 300 && !CONCRETO.test(t) && (regione === 'ricerca' || regione !== 'controllo' && VUOTA.test(t)) || t.length < 200 && /mostrar?_testo/.test(t)) return Tr('non ha consegnato dati');
  if (regione === 'ricerca' && (t.match(/non (è )?(reperibil|trovat|disponibil|specificat|verificabil)/giu) || []).length > 2 && (t.replace(/https?:\/\/\S+/g, '').match(/\d+[.,]?\d*\s*(€|euro|w|kg|km|%|ore|h)(?!\p{L})/giu) || []).length < 2) return Tr('non ha trovato i dati');
  return t.length < 500 && RESA.test(t) ? Tr('si è arresa') : null;
}
/** Le pagine da cui viene il risultato: quelle citate, poi quelle aperte, poi gli estratti che dicono le stesse cose. */
export function fontiWeb(testo, pagine, max = 6) {
  const tema = p => comuni(testo, `${p.titolo} ${p.estratto || ''}`), l = [...pagine?.values() || []], citate = l.filter(p => testo.includes(p.indirizzo.replace(/\/$/, ''))), r = new Map(); for (const p of [...citate, ...l.filter(p => p.letta && (!p.estratto && !p.testo || tema(p) >= 2)), ...(citate.length ? [] : l.filter(p => tema(p) >= 4))]) if (r.size < max) r.set(p.indirizzo, { titolo: p.titolo, indirizzo: p.indirizzo });
  return [...r.values()];
}

/** Fa lavorare una regione. Una domanda tra regioni è un solo livello: non possono rincorrersi all'infinito. */
async function attiva({ regione, compito, noto = '', scelta, giro, segnale = giro.segnale, livello = 0, parte, onCambio, images = [], prova, passi, attrezzi = [], dubbio }) {
  const { Giro, ciclo } = await import('./agente.js'); const { scegliStrumenti } = await import('./strumenti/index.js');
  const d = DOTI[regione]; if (!d) throw new Error(Tr('Regione inesistente: ') + regione);
  const g = new Giro({ conv: giro.conv, agente: giro.agente, origine: giro.origine, segnale, padre: prova ? null : giro, nodo: regione, parte }), dice = () => emetti('modello', { giro: g.id, conv: giro.conv, nodo: regione, modello: scelta.rif, parte }); if (prova) { g.muto = true; muti.add(g.id); } dice();
  const tools = scegliStrumenti(prova ? d.strumenti.filter(n => SOLO_LETTURA.has(n)) : d.strumenti).concat(attrezzi), oggi = new Date().toLocaleDateString(LOC, { dateStyle: 'full' }); let chiesto = false;
  if (!livello && d.chiede && !prova) tools.push({ name: 'chiedi_regione', classe: 'lettura', description: Tr('Fa una domanda precisa a un\'altra regione del cervello. Una sola volta, e solo per un dato indispensabile.'), parameters: { type: 'object', properties: { regione: { type: 'string', enum: d.chiede }, domanda: S(Tr('Domanda autosufficiente')) }, required: ['regione', 'domanda'] },
    esegui: async a => {
      if (!d.chiede.includes(a.regione)) throw new Error(Tr('Questa regione non si può interrogare')); if (chiesto) throw new Error(Tr('Hai già fatto la tua domanda: vai avanti con ciò che hai')); chiesto = true;
      segnala(giro.conv, regione, a.regione, a.domanda); const r = await attiva({ regione: a.regione, compito: a.domanda, giro: g, segnale, livello: 1, parte, scelta: await scegli(cfg.cervello.ruoli[a.regione], DOTI[a.regione].stile, { parte: true, dentro: true, visione: DOTI[a.regione].visione }) }); segnala(giro.conv, a.regione, regione, r.testo); return r.testo;
    } });
  const system = Tr`Sei la regione "${regione}" di un cervello formato da più modelli. ${d.prompt} ${prova ? prova.istruzioni && prova.istruzioni + ' ' : istruzioniDi(regione)}Il tuo testo lo legge il coordinatore, non l'utente: niente saluti, solo contenuto utile e compatto. Rispondi in italiano. Oggi è ${oggi}. Cartella di lavoro: ${cfg.cartella}.${perCompito(compito, regione, prova ? null : g)}${prova ? Tr('\nQuesta è una prova interna: non puoi modificare file né eseguire comandi. Se il compito lo prevede, scrivi nel testo ciò che avresti prodotto.') : ''}`;
  let spinta = false; const metro = attrezzi.length ? 'controllo' : regione; if (attrezzi.length) g.testi = [];
  try {
    const r = await ciclo(g, { scelta, system, pensa: d.pensa && cfg.cervello.riflessione, messages: [{ role: 'user', content: compito + noto, images }], tools, passi: passi || (livello ? 6 : d.passi || 12), consegna: true, onCambio: (...x) => { dice(); onCambio?.(...x); },
      rivedi: (t, fatti) => { const m = giudica(metro, t, fatti), d = !m && dubbio?.(t); if (!m && !d || spinta) return null; spinta = true; if (d) return Tr`[Controllo automatico] ${d}`; return Tr`[Controllo automatico] ${m === Tr('non ha cercato') ? Tr('Non hai cercato nulla, quindi non puoi sapere se è vero. Usa adesso cerca_web (o cerca_file se riguarda i file dell\'utente), apri le pagine utili e poi rispondi.') : m === Tr('non ha consegnato dati') ? Tr('Il risultato non è arrivato: si legge solo ciò che consegni, non ciò che hai fatto. Scrivilo adesso per intero, con i dati trovati e gli indirizzi delle pagine.') : Tr('Così il compito non è svolto. Usa gli strumenti che hai: prova altre parole o un\'altra strada, poi rispondi con ciò che hai trovato davvero.')}`; } });
    g.stato('fatto'); if (regione !== 'codice') r.testo = veri(r.testo, visti(g, compito + noto)); return { testo: r.testo, fatti: r.fatti, debole: giudica(metro, r.testo, r.fatti), fonti: giudica(metro, r.testo, r.fatti) ? [] : fontiWeb(r.testo, g.pagine), modello: scelta.rif, spinta };
  } catch (e) { g.stato(segnale?.aborted ? 'fermato' : 'errore'); throw e; } finally { muti.delete(g.id); }
}
const visti = (g, t) => [...g.visti || [], ...g.pagine?.keys() || [], ...elenca(t)];
const SOLO_LETTURA = new Set(['leggi_file', 'elenca_cartella', 'cerca_file', 'cerca_web', 'leggi_pagina', 'cerca_memoria', 'cerca_libreria']);
/** Una parte che lavora a vuoto: legge e cerca, ma non tocca nulla, non chiede consensi e non compare da nessuna parte. Serve a confrontare due istruzioni. */
export const aVuoto = ({ regione, compito, istruzioni, scelta, segnale }) => attiva({ regione, compito, scelta, segnale, giro: { agente: cfg.agente, origine: 'app' }, onCambio: () => {}, prova: { istruzioni } });
const segnala = (c, da, a, testo, ok) => emetti('segnale', { conv: c, da, a, ok, testo: String(testo).slice(0, 240) });

/** Un subagente è una parte come le altre: ha tutti gli strumenti e il carattere dell'agente. */
async function subagente(p, piano, scelta, segnale, noto, onCambio) {
  const { Giro, ciclo, carattere, LIBERI } = await import('./agente.js'), a = trova(piano.agente), g = new Giro({ conv: piano.conv, agente: a.id, origine: piano.origine, segnale, padre: piano.giro, nodo: 'sub:' + p.titolo, parte: `${piano.id}:${p.n}` });
  const dati = { giro: g.id, padre: piano.giro.id, conv: piano.conv, agente: a.id, nome: p.titolo, parte: `${piano.id}:${p.n}` }; emetti('subagente', { ...dati, compito: p.compito });
  try {
    const x = await ciclo(g, { scelta, system: carattere(a, Tr('\n\nSei un subagente: svolgi solo il compito affidato e riferisci il risultato in modo completo e compatto.')), messages: [{ role: 'user', content: p.compito + noto }], tools: LIBERI(), passi: 14, consegna: true, onCambio });
    if (!x.testo.trim()) throw new Error(Tr('Nessun risultato')); x.testo = veri(x.testo, visti(g, p.compito + noto)); emetti('subagente.fine', { ...dati, ok: true, esito: x.testo.slice(0, 600) }); return { testo: x.testo, fonti: fontiWeb(x.testo, g.pagine), modello: scelta.rif, fatti: x.fatti, debole: null };
  } catch (e) { emetti('subagente.fine', { ...dati, ok: false, errore: e.message }); throw e; }
}

/** Svolge una parte. Se il risultato è vuoto o la regione si arrende, la rifà un altro modello della fila. */
async function svolgi(p, piano) {
  const sub = p.regione === 'sub', d = DOTI[p.regione] || { stile: 'coordina' }, provati = new Set(), tempo = new AbortController(), segnale = AbortSignal.any([piano.segnale(p), tempo.signal]), giro = piano.giro, a = trova(piano.agente), ruolo = p.scelto || (sub ? a.modello : cfg.cervello.ruoli[p.regione]), fisso = cfg.cervello.riserve === false && ruolo && ruolo !== 'auto';
  let orologio; const arma = id => { clearTimeout(orologio); orologio = setTimeout(() => tempo.abort(new Error(Tr('Ha superato il tempo massimo'))), +process.env.OPENFRIDAY_LIMITE || (p.sfondo ? 100e3 : id === 'ollama' ? 4 * LIMITE : LIMITE)); };
  const prec = p.dopo.map(n => piano.parti[n]), risposta = p.sfondo ? conv.messaggio(piano.msg)?.testo || '' : '', noto = [
    p.sfondo ? Tr`\n\nRisposta da controllare:\n<risposta>\n${risposta}\n</risposta>` : '',
    prec.length ? `\n\n${p.sfondo ? Tr('Appunti di chi ha cercato') : Tr('Risultati già disponibili')}:\n${prec.map(x => `### ${x.titolo} (${nomeR(x.regione).toLowerCase()})\n${x.stato === 'fatta' ? x.esito.slice(0, 6000) : Tr('Non disponibile: ') + (x.errore || Tr('parte fermata dall\'utente'))}`).join('\n\n')}` : '',
    piano.richiesta && !sub ? Tr`\n\n<contesto>L'utente ha chiesto: ${piano.richiesta.slice(0, 1200)}\nTu svolgi solo il compito qui sopra.</contesto>` : '',
    p.prima?.esito && !p.sfondo ? Tr`\n\nTentativo precedente, da migliorare:\n${p.prima.esito.slice(0, 4000)}` : '',
    p.note.length ? Tr`\n\nIndicazioni aggiunte dall'utente, più importanti del resto:\n${p.note.map(x => '- ' + x).join('\n')}` : '',
    p.sfondo ? controllo.contiSbagliati([risposta, ...prec.map(x => x.esito || '')].join('\n')) : ''].join(''); p.noto = prec.length ? noto : '';
  for (const x of prec) segnala(piano.conv, x.regione, p.regione, x.esito || x.errore || ''); segnala(piano.conv, 'coordinatore', p.regione, p.compito);
  // Chi controlla non deve essere chi ha cercato: due modelli diversi sbagliano in modi diversi.
  const cercate = piano.parti.filter(x => x.regione === 'ricerca' && x !== p), altri = p.sfondo && (!ruolo || ruolo === 'auto') && cercate.map(x => x.modello).filter(Boolean); if (altri) for (const x of ['ollama', ...altri.map(m => divide(m)[0])]) provati.add(x);
  let scorso, errore, largo = !altri; const errori = [], caduti = new Set();
  // Se l'altro servizio manca o è caduto va bene un altro modello dello stesso: più lento, ma qui nessuno aspetta.
  const allarga = e => { if (largo) throw e; largo = true; for (const m of altri) { provati.delete(divide(m)[0]); provati.add(m); } for (const x of caduti) provati.add(x); return scegli('auto', d.stile, { parte: true }, provati); };
  const esito = async r => {
    const fuori = await controllo.convalida(errori, { modello: r.modello || p.modello, richiesta: piano.richiesta, risposta, segnale: piano.segnale(p) }); if (fuori.length && !errori.length) r.testo = Tr`Dubbi scartati, perché non sono errori:\n${fuori.map(e => Tr`- ${e.dato}: ${e.giusto} invece di ${e.sbagliato}. ${e.perche}`).join('\n')}`; r.conferma = !errori.length; if (errori.length) { r.errori = errori; r.testo = r.errori.map(controllo.riga).join('\n'); sbagliata(cercate, r.testo); } return r; };
  try { for (let n = 0; n < (fisso ? 1 : 3); n++) {
    const scelta = await scegli(n ? 'auto' : ruolo, d.stile, { visione: d.visione, parte: true }, provati).catch(allarga).catch(e => { if (scorso || errore) return null; throw e; }); if (!scelta) break; arma(scelta.id);
    p.modello = scelta.rif; if (caduti.size && !scorso) p.riserva = Tr`${[...caduti].map(x => chi(x).replace(/^i/, 'I')).join(' e ')} non rispondeva, ha continuato ${chi(scelta.id)}`; if (scorso) p.riserva = scorso.id === scelta.id ? Tr`il primo modello ${scorso.debole}, rifatta con uno più capace` : Tr`${chi(scorso.id)} ${scorso.debole}, rifatta da ${chi(scelta.id).replace(Tr('il PC'), Tr('quello sul PC'))}`; piano.dice(p);
    const onCambio = (da, s, motivo, vecchio) => { p.modello = s.rif; if (!motivo) { arma(s.id); return piano.dice(p); } p.riserva = /dettava a voce|dictating aloud/.test(motivo) ? Tr`${motivo}, ha scritto ${nomeModello(s.modello)}` : /limite del minuto|per-minute limit/.test(motivo) ? Tr`${nomeModello(vecchio)} al limite del minuto, ha continuato ${da === s.id ? nomeModello(s.modello) : chi(s.id)}` : Tr`${chi(da).replace(/^i/, 'I')} non rispondeva, ha continuato ${chi(s.id)}`; p.motivo = [p.motivo, `${da === s.id ? nomeModello(vecchio) : chi(da).replace(/^i/, 'I')}: ${motivo}`].filter(Boolean).join(' · '); provati.add(da === s.id || /limite del minuto|per-minute limit/.test(motivo) ? `${da}:${vecchio}` : da); arma(s.id); piano.dice(p); };
    try {
      const r = sub ? await subagente(p, piano, scelta, segnale, noto, onCambio) : await attiva({ regione: p.regione, compito: p.compito, noto, scelta, giro, segnale, parte: `${piano.id}:${p.n}`, onCambio, images: d.visione ? piano.immagini || [] : [], ...(p.sfondo ? { passi: 10, attrezzi: [controllo.segnalatore(errori, risposta, prec.map(x => x.esito || '').join('\n'))], dubbio: t => controllo.dubbio(errori, t) } : {}) });
      if (p.sfondo && (errori.length || !r.debole)) { r.debole = null; await esito(r); }
      if (r.debole && n < 2) { scorso = { ...r, id: scelta.id }; provati.add(scelta.rif); continue; }
      if (scorso && !r.debole) lezioni.aggiungi(p.regione, { compito: p.compito + p.noto, problema: Tr`Il primo tentativo ${scorso.debole}`, prima: scorso.testo, dopo: r.testo });
      segnala(piano.conv, p.regione, 'coordinatore', r.testo, true); return r;
    } catch (e) { if (piano.segnale(p).aborted) throw e; if (errori.length) return esito({ testo: Tr('Controllo interrotto.'), fonti: [], modello: p.modello }); errore = segnale.aborted ? new Error(Tr('Ha superato il tempo massimo')) : e; if (segnale.aborted) break; provati.add(scelta.id); caduti.add(scelta.id); p.motivo = [p.motivo, `${chi(scelta.id).replace(/^i/, 'I')}: ${e.message}`].filter(Boolean).join(' · '); }
  } } finally { clearTimeout(orologio); }
  if (scorso?.testo) { segnala(piano.conv, p.regione, 'coordinatore', scorso.testo, true); return scorso; }
  segnala(piano.conv, p.regione, 'coordinatore', Tr('NON RIUSCITO: ') + (errore?.message || Tr('nessun risultato')), false); throw errore || new Error(Tr('Nessun modello ha dato un risultato'));
}

/** Ricontrollare i dati ha senso se può farlo qualcuno che non è il modello locale: quello è uno solo e terrebbe occupato il PC dopo ogni risposta. */
const altroModello = () => { const r = cfg.cervello.ruoli.critico; return r && r !== 'auto' ? !r.startsWith('ollama:') : !!(cfg.provider.nvidia?.chiave && cfg.provider.nvidia.auto !== false || cfg.provider.gemini?.chiave); };
/** Un errore trovato dal controllo è una lezione per chi ha cercato. Il testo del controllo viene da pagine altrui, quindi nella lezione non entra. */
function sbagliata(prec, trovato) { const p = [...prec].filter(x => x.stato === 'fatta').sort((a, b) => comuni(trovato, b.esito) - comuni(trovato, a.esito))[0]; if (p) lezioni.aggiungi(p.regione, { compito: p.compito, problema: Tr('Un altro modello ha ricontrollato i dati sulle pagine e ne ha trovato di sbagliati'), prima: p.esito, dopo: '' }); }
/** 4 Live a volte infila una parola cinese in un titolo italiano. Se chi scrive non usa quei caratteri, si tolgono. */
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, latino = (t, richiesta) => { t = String(t || ''); if (CJK.test(richiesta || '')) { CJK.lastIndex = 0; return t; } CJK.lastIndex = 0; return t.replace(CJK, '').replace(/\s+(e|o|ed|and|&)\s*$/i, '').replace(/\s+/g, ' ').trim(); };
/** Il piano com'è scritto dal coordinatore, con ciò che il programma pretende sempre: chi controlla aspetta il lavoro da controllare. */
export function prepara(compiti, a, giro) {
  const l = compiti.slice(0, MASSIMO).map((c, i) => ({ ...c, titolo: latino(c.titolo, giro.richiesta), compito: String(c.compito || ''), dopo: (Array.isArray(c.dopo) ? c.dopo : []).filter(n => Number.isInteger(n) && n >= 0 && n < i) }));
  for (const c of l) if (c.regione !== 'sub' && !nomi.includes(c.regione)) throw new Error(Tr('Regione inesistente: ') + c.regione);
  // Un critico senza niente da leggere va a cercarselo tra i file: se il piano non lo dice, aspetta tutti quelli prima di lui.
  for (const [i, c] of l.entries()) if (c.regione === 'critico' && !c.dopo.length) c.dopo = l.slice(0, i).map((_, k) => k).filter(k => l[k].regione !== 'critico');
  const ha = r => l.some(c => c.regione === r), tutti = () => l.map((_, i) => i), gia = ha('critico'), chieste = l.length;
  // Un controllo sui dati può seguire la risposta invece di trattenerla. Jarvis no: per carattere verifica prima di parlare.
  const dietro = cfg.cervello.revisione && ha('ricerca') && giro.pazienza && a.metodo !== 'verifica' && altroModello();
  if (dietro && !ha('codice')) for (const [i, c] of l.entries()) if (c.regione === 'critico' && !l.some(x => x.dopo.includes(i)) && /(?<!\p{L})(dat[io]|numer|prezz|cifr|font[ei]|calcol)/iu.test(c.compito) && !/punti deboli|obiezion|attacca|rischi/i.test(c.compito)) Object.assign(c, { sfondo: true, compito: `${c.compito}\n\n${controllo.ISTRUZIONI}` });
  if (l.length >= MASSIMO) return l;
  if (cfg.cervello.revisione && ha('codice') && !ha('critico')) l.push({ regione: 'critico', titolo: Tr('Rilettura del codice'), compito: Tr('Controlla il lavoro della regione codice rispetto a questo compito: ') + l.find(c => c.regione === 'codice').compito, dopo: tutti(), auto: true });
  // Il metodo dell'agente: Jarvis fa ricontrollare i dati, Ultron attacca l'idea mentre gli altri la costruiscono.
  else if (a.metodo === 'verifica' && ha('ricerca') && !ha('critico')) l.push({ regione: 'critico', titolo: Tr('Verifica dei dati'), compito: Tr('Verifica i dati raccolti: numeri, date e prezzi devono comparire nelle pagine indicate e non contraddirsi. Per ogni dato dubbio di\' quale e perché. Controlla al massimo i tre più importanti riaprendo la pagina.'), dopo: tutti().filter(i => l[i].regione === 'ricerca'), auto: true });
  else if (dietro && !ha('critico') && l.length < MASSIMO) l.push({ regione: 'critico', titolo: Tr('Controllo dei dati'), compito: controllo.ISTRUZIONI, dopo: tutti().filter(i => l[i].regione === 'ricerca'), auto: true, sfondo: true });
  if (a.metodo === 'attacco' && !gia && !l.some(c => c.auto && !c.sfondo) && l.length < MASSIMO && chieste > 1 && giro.richiesta) l.push({ regione: 'critico', titolo: Tr('Punti deboli dell\'idea'), compito: Tr`Attacca l'idea dietro questa richiesta prima che venga realizzata: ${giro.richiesta.slice(0, 1500)}\n\nElenca al massimo tre motivi concreti per cui può fallire o costare più del previsto, e per ognuno la contromossa. Non serve cercare file.`, dopo: [], auto: true });
  return l;
}
/** Quello che il coordinatore legge: solo i risultati che non ha ancora visto, con le pagine da cui vengono. A voce i collegamenti non servono. */
export function racconta(piano, locale, aVoce = piano.origine === 'voce') {
  const cod = t => aVoce ? nudi(t) : codici(piano, t);
  const l = piano.novita, quanto = Math.max(1500, Math.min(12000, Math.floor((locale ? 18000 : 70000) / Math.max(1, l.length)))), manca = piano.mancano; piano.vedi(l);
  return [...l.map(p => `## ${p.titolo} (${p.regione === 'sub' ? Tr('subagente') : p.regione})\n${p.stato === 'fatta' ? cod(p.esito).slice(0, quanto) + (p.debole ? Tr('\n(Risultato incompleto: non darlo per certo.)') : '') + (p.fonti.length && !aVoce ? Tr`\nPagine usate: ${p.fonti.map(f => cod(`[${f.titolo}](${f.indirizzo})`)).join('; ')}` : '') : p.stato === 'ferma' ? Tr('Fermata dall\'utente: non usarla e non rifarla.') : Tr('NON RIUSCITO: ') + p.errore}`),
    l.some(p => p.regione === 'ricerca') && l.filter(p => p.regione === 'ricerca').every(p => p.debole || p.stato !== 'fatta') && Tr('Le ricerche non hanno trovato i dati. Dillo subito all\'utente, con che cosa si potrebbe provare. Puoi aggiungere ciò che sai in generale, presentandolo come tale, ma nessun prezzo, consumo o altra cifra e nessuna fonte. Non rifare le stesse ricerche.'),
    !ricercaLibera() && Tr('Il motore di ricerca è al limite per circa un minuto: non avviare altre ricerche, usa ciò che c\'è.'),
    piano.note.length && Tr`L'utente ha aggiunto mentre lavoravi: ${piano.note.join(' / ')}`,
    manca.length && Tr`Stanno ancora lavorando: ${manca.map(p => `"${p.titolo}"`).join(', ')}. Scrivi adesso la risposta vera, non un annuncio: tutti i dati utili qui sopra, con cifre e collegamenti, e il consiglio che se ne ricava. Non inventare ciò che manca: chiudi con una frase che dica che cosa aggiungerai. Non chiamare altri strumenti.`,
    piano.parti.some(p => p.sfondo && p.stato !== 'fatta' && p.stato !== 'fallita' && p.stato !== 'ferma') && Tr('Dopo la tua risposta un altro modello la ricontrolla e la corregge se serve: rispondi adesso, senza parlarne.'),
    !aVoce && piano.pagine?.size && RIMANDI].filter(Boolean).join('\n\n');
}
export async function consulta(compiti, giro) {
  const a = trova(giro.agente); let piano = giro.piano; if (!piano || piano.msg) piano = giro.piano = new Piano({ conv: giro.conv, agente: a.id, origine: giro.origine, richiesta: giro.richiesta || '', giro, fai: svolgi }); piano.immagini = giro.immagini;
  const l = prepara(compiti, a, giro), nuove = piano.aggiungi(l); if (!nuove.length) return Tr('Hai già usato tutte le parti disponibili per questa risposta: concludi con ciò che hai.');
  if (l.some(c => c.regione === 'critico')) giro.rivisto = true; if (!giro.nodo && !l.every(c => c.regione === 'sub')) { giro.nodo = 'coordinatore'; giro.ultimo = null; giro.stato('strumento'); }
  piano.annuncia(); piano.avanza(); await piano.aspetta(giro.pazienza || 0); return racconta(piano, giro.scelta?.id === 'ollama');
}
export const strumentiCervello = () => [{
  name: 'consulta_regioni', classe: 'lettura', lento: true, description: Tr('Fa lavorare insieme più regioni del cervello, ognuna su una parte distinta, e restituisce i loro risultati.'),
  parameters: { type: 'object', properties: { compiti: { type: 'array', items: { type: 'object', properties: { regione: { type: 'string', enum: nomi }, titolo: S(Tr('Due o tre parole che dicono di che cosa si occupa, es. "Prezzo del treno"')), compito: S(Tr('Istruzioni complete e autosufficienti')), dopo: { type: 'array', items: { type: 'integer' }, description: Tr('Indici (da 0) dei compiti precedenti di cui serve il risultato') } }, required: ['regione', 'titolo', 'compito'] } } }, required: ['compiti'] },
  esegui: ({ compiti }, giro) => { if (!Array.isArray(compiti) || !compiti.length) throw new Error(Tr('Serve almeno un compito')); return consulta(compiti, giro); },
}];

const CODICE = /\.(js|mjs|cjs|ts|tsx|jsx|py|sh|bash|c|h|cpp|hpp|rs|go|java|kt|cs|php|rb|sql|css|html?|lua|pl|r|swift)$/i;
/** Se il coordinatore ha scritto codice da solo, il critico lo rilegge comunque. Restituisce che cosa correggere, oppure niente. */
export async function rileggi(giro, richiesta, testo) {
  if (!cfg.cervello.revisione || giro.rivisto) return null;
  const file = [...giro.file || []].filter(f => CODICE.test(f)).slice(0, 4), pezzi = file.length ? await Promise.all(file.map(async f => `File ${f}:\n\`\`\`\n${(await fs.readFile(f, 'utf8').catch(() => '')).slice(0, 12000)}\n\`\`\``)) : [...testo.matchAll(/```[^\n]*\n[\s\S]*?```/g)].map(m => m[0]).filter(b => b.split('\n').length >= 8); if (!pezzi.length) return null;
  giro.rivisto = true; let esito; segnala(giro.conv, 'coordinatore', 'critico', Tr('Rileggi il codice: ') + richiesta);
  try { esito = (await attiva({ regione: 'critico', scelta: await scegli(cfg.cervello.ruoli.critico, 'grande', { parte: true }), giro, compito: Tr`Controlla questo codice rispetto alla richiesta dell'utente: ${richiesta}\n\n${pezzi.join('\n\n')}\n\nConta solo ciò che lo fa sbagliare o fallire, non lo stile. Se non trovi problemi concreti rispondi soltanto: OK.` })).testo.trim(); } catch (e) { if (giro.segnale?.aborted) throw e; return null; }
  segnala(giro.conv, 'critico', 'coordinatore', esito); if (!esito || /^\W*ok\b/i.test(esito) && esito.length < 80) return null;
  return Tr`[Controllo automatico, non è l'utente] Un revisore ha riletto il codice e segnala:\n${esito.slice(0, 6000)}\n\nCorreggi con gli strumenti solo ciò che è davvero sbagliato, poi di' in una o due frasi che cosa hai cambiato, senza ripetere il resto. Se non c'è nulla da cambiare rispondi soltanto: Ho ricontrollato il codice, va bene così.`;
}

// ---------- Dopo la risposta: si corregge un pezzo e il resto non si muove.
const sommario = piano => piano.pubblica().parti;
/** Lega il piano al messaggio salvato. Da qui in poi, quando arriva qualcosa di nuovo, la risposta si aggiorna da sola. */
export function aggancia(piano, msg) {
  piano.msg = msg; piano.giro.pazienza = 0;
  segui(piano); scriviParti(piano); if (piano.mancano.length) piano.segna('continua'); else piano.finite();
}
function segui(piano) {
  piano.finite = () => { if (piano.ctl.signal.aborted) return; piano.coda = piano.coda.then(async () => { if (piano.mancano.length) return; const l = piano.novita, utili = l.filter(p => !(p.sfondo && (p.stato !== 'fatta' || p.debole || p.conferma))); if (!utili.length) piano.vedi(l); else if (!piano.dilla?.()) { piano.vedi(l); await ricomponi(piano, utili); } piano.ricontrolla(); if (piano.inCorso) piano.segna(piano.mancano.length ? 'continua' : 'controlla'); chiudi(piano); }).catch(e => { piano.segna(null); emetti('avviso', { testo: Tr('La risposta non si è aggiornata: ') + e.message }); chiudi(piano); }); };
}
function chiudi(piano) { if (piano.inCorso) return; if (piano.fase) piano.segna(null); piano.salva(); scriviParti(piano); vivi.delete(piano.id); }
function scriviParti(piano) { piano.salva(); const m = conv.messaggio(piano.msg); if (!m) return; m.extra.parti = sommario(piano); conv.modifica(m.id, m.testo, m.extra); }
const compatta = t => t.replace(/\s+/g, ' ').trim();
/** Sostituisce un brano esatto; se gli spazi non coincidono lo cerca lo stesso. */
export function sostituisci(testo, vecchio, nuovo) {
  const n = testo.split(vecchio).length - 1; if (vecchio && n === 1) return testo.replace(vecchio, () => nuovo); if (n > 1) throw new Error(Tr('Questo brano compare più volte: riportane uno più lungo'));
  const re = new RegExp(compatta(vecchio).split(' ').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g'), m = compatta(vecchio) ? [...testo.matchAll(re)] : []; if (m.length !== 1) throw new Error(Tr('Non trovo questo brano nella risposta: ricopialo esattamente')); return testo.slice(0, m[0].index) + nuovo + testo.slice(m[0].index + m[0][0].length);
}
/** Chi tiene le fila: con il cervello sempre acceso il coordinatore scelto nelle impostazioni, altrimenti il modello dell'agente. */
export const capo = (a, modo = 'sempre') => modo === 'sempre' && cfg.cervello.ruoli.coordinatore !== 'auto' ? cfg.cervello.ruoli.coordinatore : a.modello;
const RIMANDI = Tr('Accanto a ogni dato preso da una pagina scrivi il suo codice tra parentesi quadre, per esempio [W2], anche nelle tabelle: diventa un collegamento. Non scrivere indirizzi.');
/** Gli appunti di una parte incollati così come sono non sono una risposta: quanto del testo viene, riga per riga, da lì? */
export function incollato(testo, parti) {
  const appunti = compatta(nudi(parti.map(p => p.esito).join('\n'))), righe = nudi(testo).split('\n').map(compatta).filter(r => r.length >= 30), tot = righe.reduce((s, r) => s + r.length, 0);
  return tot >= 700 && righe.reduce((s, r) => s + (appunti.includes(r) ? r.length : 0), 0) / tot >= 0.6;
}
/** Aggiorna la risposta già scritta con le sole parti nuove. Le frasi che non cambiano restano quelle, parola per parola: le tocca solo uno strumento che sostituisce brani. */
export async function ricomponi(piano, nuove) {
  const m = conv.messaggio(piano.msg); if (!m) return null; piano.segna('compone'); const { Giro, ciclo, carattere } = await import('./agente.js');
  const a = trova(piano.agente), giro = new Giro({ conv: piano.conv, agente: a.id, origine: piano.origine, segnale: piano.ctl.signal, padre: piano.giro, nodo: 'coordinatore' }); let bozza = ricodifica(piano, m.testo), tocchi = 0, avvertito = false, finito = false; const gia = new Set();
  // Se c'è solo qualche dato da correggere il resto non si tocca: niente riscritture, e le fonti dei dati giusti restano dove sono.
  const errori = nuove.flatMap(p => p.errori || []), solo = nuove.every(p => p.errori?.length);
  const suo = t => { if (!avvertito && incollato(t, piano.parti)) { avvertito = true; throw new Error(Tr('Questi sono gli appunti di lavoro, non una risposta. Scrivi all\'utente con parole tue: prima il consiglio, poi solo i dati che servono alla sua richiesta, con i collegamenti')); } return t; };
  const tools = [{ name: 'cambia_brano', classe: 'lettura', description: Tr('Sostituisce un brano della risposta. Usalo più volte se cambiano punti diversi.'), parameters: { type: 'object', properties: { vecchio: S(Tr('Il brano da togliere, ricopiato esattamente dalla risposta')), nuovo: S(Tr('Il testo che prende il suo posto')) }, required: ['vecchio', 'nuovo'] }, esegui: ({ vecchio, nuovo }) => {
      // Alcuni modelli, fatta la modifica, la chiedono di nuovo all'infinito: alla prima ripetizione il lavoro è finito.
      const k = compatta(vecchio) + '\0' + compatta(nuovo); if (gia.has(k)) { finito = true; return Tr('Questa sostituzione è già stata fatta.'); } bozza = sostituisci(bozza, String(vecchio), solo ? controllo.misurato(String(vecchio), String(nuovo), errori) : suo(String(nuovo))); gia.add(k); tocchi++; return Tr`Sostituito. Ora la risposta è questa:\n<risposta>\n${bozza}\n</risposta>\nSe non c'è altro da cambiare rispondi soltanto: fatto.`; } },
    { name: 'aggiungi_in_fondo', classe: 'lettura', description: Tr('Aggiunge un pezzo alla fine della risposta.'), parameters: { type: 'object', properties: { testo: S(Tr('Il pezzo da aggiungere, in Markdown')) }, required: ['testo'] }, esegui: ({ testo }) => { bozza = bozza.trimEnd() + '\n\n' + suo(String(testo)).trim(); tocchi++; return Tr('Aggiunto.'); } },
    { name: 'riscrivi_tutto', classe: 'lettura', description: Tr('Sostituisce l\'intera risposta. Solo se cambia quasi tutto.'), parameters: { type: 'object', properties: { testo: S(Tr('La nuova risposta completa, in Markdown')) }, required: ['testo'] }, esegui: ({ testo }) => { if (String(testo).trim().length < 20) throw new Error(Tr('Testo troppo corto')); bozza = suo(String(testo)).trim(); tocchi++; return Tr('Riscritta.'); } }].filter(t => !solo || t.name === 'cambia_brano');
  const esiti = nuove.map(p => `### ${p.titolo}\n${p.stato === 'fatta' ? codici(piano, p.esito).slice(0, 9000) + (p.fonti.length && !solo ? Tr`\nPagine usate: ${p.fonti.map(f => codici(piano, `[${f.titolo}](${f.indirizzo})`)).join('; ')}` : '') : p.stato === 'ferma' ? Tr('L\'utente ha fermato questa parte: togli la promessa di completarla, se c\'è.') : Tr('Non è riuscita: ') + p.errore + Tr('. Se la risposta prometteva questi dati, di\' che non si sono trovati.')}${p.note.length ? Tr`\nL'utente aveva chiesto: ${p.note.join(' / ')}` : ''}`).join('\n\n');
  const r = await ciclo(giro, { scelta: await scegli(capo(a), 'coordina', { parte: true }), tools, passi: 12, consegna: true, liberta: a.liberta, pensa: solo, basta: () => finito, rivedi: () => { const l = solo ? controllo.restano(errori, bozza) : []; return l.length ? Tr`[Controllo automatico] Nella risposta c'è ancora ${l.map(e => Tr`"${e.sbagliato}" (${e.dato}: il valore giusto è ${e.giusto})`).join(', ')}. Correggilo adesso con cambia_brano, insieme alle frasi che ne dipendono.` : null; }, system: carattere(a, solo ? Tr('\n\nHai già risposto, poi un altro modello ha ricontrollato i dati sulle pagine: quelli elencati sono sbagliati. Correggili nella risposta con cambia_brano, una riga o una frase alla volta. Se un totale o una differenza dipende da un dato corretto, rifai il conto per intero (prezzo × persone × tratte) prima di scriverlo, e controlla se il consiglio vale ancora. Accanto al dato corretto metti il codice della pagina indicata. Tutto il resto deve restare identico, collegamenti compresi. Se un dato sbagliato non compare nella risposta, ignoralo. Non scrivere che hai corretto qualcosa. Quando hai finito rispondi soltanto: fatto.') : Tr('\n\nHai già risposto e ora sono arrivati risultati nuovi. Aggiorna la risposta con gli strumenti: cambia solo ciò che i risultati nuovi modificano o completano, conclusioni e totali compresi, e lascia il resto com\'è. I risultati sono appunti: ricavane solo ciò che serve alla richiesta, con parole tue. Se la risposta diceva che mancava qualcosa e ora c\'è, togli quella frase. Non scrivere che hai aggiornato qualcosa. Se non cambia nulla, non usare strumenti. Quando hai finito rispondi soltanto: fatto.')),
    messages: [{ role: 'user', content: Tr`Richiesta dell'utente: ${piano.richiesta}${piano.note.length ? Tr`\nHa aggiunto: ${piano.note.join(' / ')}` : ''}\n\n<risposta>\n${bozza}\n</risposta>\n\nRisultati nuovi:\n${esiti}${piano.pagine?.size ? '\n\n' + RIMANDI : ''}` }] });
  // Qualcuno riscrive tutto senza chiamare lo strumento: se è chiaramente la risposta intera, vale lo stesso.
  if (!solo && !tocchi && r.testo.length > Math.max(120, bozza.length * 0.6) && !incollato(r.testo, piano.parti)) { bozza = r.testo.replace(/^<risposta>\s*|\s*<\/risposta>$/g, '').trim(); tocchi++; } giro.stato('fatto'); const ora = conv.messaggio(m.id); if (!ora) return null;
  // Un errore trovato arriva sempre all'utente: se nel testo è rimasto, lo dice una nota in fondo.
  for (const e of controllo.restano(errori, bozza)) { bozza += '\n\n' + controllo.nota(e); tocchi++; }
  bozza = tocchi ? veri(collega(ricodifica(piano, bozza), piano), [...piano.giro?.visti || [], ...giro.visti || [], ...piano.pagine?.keys() || [], ...elenca(m.testo)]) : m.testo;
  const extra = { ...ora.extra, parti: sommario(piano) }, web = fontiWeb(bozza, new Map([...(extra.web || []), ...piano.parti.flatMap(p => p.fonti)].map(f => [f.indirizzo, { ...f, letta: true }]))); if (web.length) extra.web = web; if (tocchi && bozza !== ora.testo) { extra.prima = ora.testo; extra.aggiornata = Date.now(); }
  conv.modifica(m.id, bozza, extra); emetti('messaggio.aggiornato', { conv: piano.conv, messaggio: conv.messaggio(m.id) }); return bozza;
}
/** Il piano di una risposta, anche vecchia: se il programma è stato riaperto si ricostruisce da ciò che è salvato. */
export async function apriPiano({ piano: id, msg }) {
  let p = id && vivi.get(id) || msg && [...vivi.values()].find(x => x.msg === msg); if (p) return p; if (!msg) throw new Error(Tr('Questo lavoro non è più in corso'));
  const { Giro } = await import('./agente.js'); p = Piano.riapri(msg, svolgi); if (!p.giro) { p.giro = new Giro({ conv: p.conv, agente: p.agente, origine: p.origine, segnale: p.ctl.signal, nodo: 'coordinatore' }); p.giro.richiesta = p.richiesta; p.giro.contamina(); segui(p); } return p;
}
/** Un comando dell'utente su una parte sola. */
export async function comanda({ piano: id, msg, n, fa, nota, modello }) {
  const piano = await apriPiano({ piano: id, msg }), p = piano.parte(+n); vivi.set(piano.id, piano);
  if (fa === 'ferma') piano.ferma(p); else if (fa === 'cambia') piano.cambia(p, String(modello || 'auto')); else if (fa === 'rifai') { if (nota && p.esito) lezioni.aggiungi(p.regione, { compito: p.compito + (p.noto || ''), problema: Tr('L\'utente ha chiesto di correggere: ') + nota, prima: p.esito }); piano.rifai(p, { nota, modello }); } else throw new Error(Tr('Comando sconosciuto'));
  if (piano.msg && piano.inCorso) piano.segna('continua'); return piano.pubblica();
}
const INDIRIZZA = { name: 'indirizza', classe: 'lettura', description: Tr('Dice quali parti del lavoro vanno rifatte con la nuova indicazione.'), parameters: { type: 'object', properties: { parti: { type: 'array', items: { type: 'integer' }, description: Tr('I numeri delle parti toccate. Vuoto se nessuna.') }, nuova: { type: 'object', description: Tr('Solo se serve un lavoro che nessuna parte sta facendo'), properties: { regione: { type: 'string', enum: nomi }, titolo: S(Tr('Due o tre parole')), compito: S(Tr('Istruzioni complete')) } } }, required: ['parti'] } };
/** Un'indicazione arrivata mentre il cervello lavora: riparte solo ciò che tocca. Se non si capisce, la usa il coordinatore nella risposta. */
export async function indica(idConv, testo) {
  const piano = inCorso(idConv); if (!piano || piano.msg) return null; const { chat } = await import('./providers/index.js'), t = String(testo).trim(); let scelta = null;
  try {
    const l = piano.parti.filter(p => !p.auto), r = await chat(await scegli('auto', 'cerca', { parte: true, dentro: true }), { system: Tr('Un lavoro diviso in parti è in corso e l\'utente aggiunge un\'indicazione. Chiama indirizza con i soli numeri delle parti il cui risultato cambierebbe. Se l\'indicazione riguarda solo come presentare la risposta finale, lascia vuoto.'), messages: [{ role: 'user', content: Tr`Richiesta: ${piano.richiesta}\n\nParti:\n${l.map(p => `${p.n}. ${p.titolo}: ${p.compito.slice(0, 400)}`).join('\n')}\n\nNuova indicazione: ${t}` }], tools: [INDIRIZZA], segnale: AbortSignal.any([piano.ctl.signal, AbortSignal.timeout(12000)]), onCambio: () => {} });
    const c = r.chiamate.find(x => x.name === 'indirizza')?.args; if (c && Array.isArray(c.parti)) scelta = { parti: [...new Set(c.parti.map(Number))].filter(n => piano.parti[n] && !piano.parti[n].auto), nuova: c.nuova?.compito && nomi.includes(c.nuova.regione) ? c.nuova : null };
  } catch { if (piano.ctl.signal.aborted) return null; }
  // Senza un modello che decida bastano le parole in comune.
  if (!scelta) { const v = piano.parti.filter(p => !p.auto).map(p => [comuni(t, `${p.titolo} ${p.compito}`), p.n]).sort((a, b) => b[0] - a[0]); scelta = { parti: v[0]?.[0] ? v.filter(([k]) => k === v[0][0]).slice(0, 2).map(([, n]) => n) : [], nuova: null }; }
  if (piano.msg || piano.ctl.signal.aborted) return null; const m = conv.aggiungi(idConv, 'user', t, { indicazione: piano.id }); piano.note.push(t); emetti('messaggio', { conv: idConv, agente: piano.agente, messaggio: m });
  // Una parte che dipende da un'altra già toccata riparte comunque: rifarla due volte sarebbe tempo perso.
  const toccate = scelta.parti.map(n => piano.parti[n]), radici = toccate.filter(p => !toccate.some(x => x !== p && piano.aValle(x).includes(p))); for (const p of radici) piano.rifai(p, { nota: t }); for (const p of toccate) if (!radici.includes(p)) p.note.push(t);
  if (scelta.nuova && piano.aggiungi([scelta.nuova]).length) { piano.annuncia(); piano.avanza(); } return { parti: toccate.map(p => p.n), nuova: !!scelta.nuova };
}
