// Il giro di un agente: pensa, usa strumenti, risponde. Lo stesso ciclo serve Friday, i subagenti e le regioni del cervello.
import { WIN } from './casa.js';
import { Tr, LOC } from './lingua.js';
import { EN, VANTI as VANTI_EN, ordine as inItaliano, tempo } from './inglese.js';
import crypto from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import { cfg, agente as trova, REGOLE, METODI } from './config.js'; import { senzaRito } from './util.js';
import { conv, mem } from './db.js';
import { emetti } from './bus.js';
import * as skill from './skill.js';
import { automatica } from './raccolte.js';
import { annota } from './impara.js';
import { scegli, chat, lascia } from './providers/index.js';
import { contestoDi } from './providers/ollama.js'; import { dove, letto } from './dove.js';
import { leggiTempo, anticipo, orario, verificaEvento, iso } from './tempo.js';
import { inserisci } from './documenti.js';
import { personali } from './regole.js'; import { indoleDi } from './battito.js';
import { comuni, correggiCitazioni } from './libreria.js';
import { istruzioni as delProgetto } from './progetti.js'; import * as esperienza from './esperienza.js'; import { vuoleSchermata } from './consegna.js';
import { catalogo, esegui, riconosci, recupera, chiuso } from './strumenti/index.js'; import * as ologrammi from './ologrammi.js'; import * as diretti from './diretti.js'; const fatti = async (...x) => (await import('./conosci.js')).fatti(...x);
import * as rete from './rete.js'; import { per } from './turno.js'; import { dividi, consegna } from './regia.js'; import { strumentiCervello, istruzioniCervello, capo, rileggi, consulta, conviene, aggancia, fontiWeb, suCodice, confronta } from './cervello.js';
import { fermaPiani } from './parti.js'; import * as verb from './verbale.js'; import * as proto from './protocolli.js';
import { collega, elenca, veri, attinenti } from './collegamenti.js'; import { inventati } from './controllo.js'; import * as filo from './filo.js';

export const attivi = new Map();               // conversazione → giro in corso
const MAX_PASSI = 30;

export class Giro {
  constructor({ conv, agente, origine = 'app', segnale, padre, nodo, parte }) {
    this.id = crypto.randomBytes(5).toString('hex'); this.conv = conv; this.agente = agente; this.origine = origine; this.segnale = segnale; this.padre = padre; this.nodo = nodo; this.parte = parte;
    this._nf = origine === 'telegram' || origine === 'discord' || !!padre?.nonFidato;
  }
  get nonFidato() { return this._nf || !!this.padre?.nonFidato; }
  /** Chi scrive sta usando un dispositivo entrato senza password: la posta e i file di Google restano chiusi. */
  get estraneo() { return !!(this._es || this.padre?.estraneo); } set estraneo(x) { this._es = !!x; }
  // Se un subagente legge testo esterno, anche chi riceve il suo risultato va trattato con prudenza.
  contamina() { this._nf = true; this.padre?.contamina(); }
  // Fonti e file raccolti da chiunque lavori a questa risposta: subagenti e regioni compresi.
  cita(l) { if (this.padre) return this.padre.cita(l); for (const x of l) (this.fonti ||= new Map()).set(x.id, { id: x.id, nome: x.nome, luogo: x.luogo, percorso: x.percorso, testo: x.testo }); emetti('libreria.trovati', { conv: this.conv, doc: [...new Set(l.map(x => x.doc))] }); }
  /** Pagine web viste lavorando: diventano le fonti della risposta. */
  legge(l) { this.pagine ||= new Map(); for (const x of l) { const v = this.pagine.get(x.indirizzo); this.pagine.set(x.indirizzo, { ...v, ...x, titolo: x.titolo || v?.titolo || x.indirizzo }); } this.padre?.legge(l); }
  /** Indirizzi comparsi davvero nei risultati degli strumenti: servono a riconoscere quelli ricopiati male. */
  vede(t) { if (typeof t === 'string') this.testi?.push(t); const l = Array.isArray(t) ? t : elenca(t); if (!l.length) return; this.visti ||= new Set(); for (const u of l) if (this.visti.size < 5000) this.visti.add(u); this.padre?.vede(l); }
  /** Skill in uso. Se le istruzioni le ha scritte qualcun altro e tu non le hai approvate, valgono le stesse cautele di una pagina web. */
  get daApprovare() { return !!this._sk || !!this.padre?.daApprovare; }
  usa(l) { if (l.some(s => s.raccolta && !s.fidata)) { this._sk = true; this.contamina(); } if (this.padre) return this.padre.usa(l); this.skill ||= new Map(); const n = this.skill.size; for (const s of l) this.skill.set(s.id, { id: s.id, nome: s.nome }); if (this.skill.size > n) emetti('skill', { conv: this.conv, giro: this.id, skill: [...this.skill.values()] }); }
  segna(p) { (this.suoi ||= []).push(p); if (this.padre) return this.padre.segna(p); (this.passi ||= []).push(p); }
  /** Che cosa hanno risposto gli strumenti: è la prova su cui si ricontrolla la risposta. Si tengono gli ultimi, entro una misura. */
  referta(n, a, t) { if (this.padre) return this.padre.referta(n, a, t); const l = this.referti ||= []; l.push({ n, a, t: String(t).slice(0, 7000) }); while (l.length > 1 && l.reduce((s, x) => s + x.t.length, 0) > 60000) l.shift(); }
  produce(f) { (this.fatti ||= new Set()).add(f); if (this.padre) return this.padre.produce(f); (this.file ||= new Set()).add(f); }
  /** Le regole imparate che hanno guidato il lavoro, comprese quelle date alle parti. */
  segue(l) { if (this.padre) return this.padre.segue(l); for (const x of l) (this.esperienze ||= new Set()).add(x.id); }
  scolpisce(o) { if (this.padre) return this.padre.scolpisce(o); (this.ologrammi ||= new Map()).set(o.id, o); }
  // `qui` dice che sta lavorando un modello di questo PC: la plancia rallenta e gli lascia la scheda video.
  stato(s) { const qui = this.scelta?.id === 'ollama' && /\/\/(127\.|localhost|\[::1\])/.test(cfg.provider.ollama.url) || undefined; if (this.ultimo === s && this.qui === qui) return; this.ultimo = s; this.qui = qui; emetti('stato', { giro: this.id, conv: this.conv, agente: this.agente, nodo: this.nodo, padre: this.padre?.id, parte: this.parte, stato: s, qui }); }
}

const CONTROLLO = Tr('[Controllo'), FARE = 'programmo|imposto|creo|salvo|eseguo|avvio|cerco|controllo|verifico|apro|scrivo|aggiungo|elimino|procedo|leggo|scarico|mando|invio|fisso|segno|metto|pianifico|registro|aggiorno|modifico|cancello|sposto|installo|provvedo|lancio|preparo|compilo|calcolo|raccolgo|costruisco|genero|riassumo|traduco|guardo|vado a \\p{L}+re';
/** Riconosce "ora lo faccio" detto senza chiamare alcuno strumento: i modelli piccoli a volte si fermano alla promessa. */
export function promessa(testo, fatti = []) {
  const t = testo.replace(/```[\s\S]*?```/g, '').trim(), ult = t.split(/\n+|(?<=[.!?])\s+/).filter(Boolean).at(-1) || ''; if (!t || /\?$/.test(ult)) return false;
  if (EN.promessa.test(ult) && !/^\P{L}*let me know/iu.test(ult) || !fatti.includes('ricorda') && EN.ricordo.test(t) || !fatti.some(f => ['programma', 'crea_automazione', 'ricerca_approfondita', 'chiama_utente'].includes(f)) && (EN.chiamo.test(ult) || t.split(/\n+|(?<=[.!?])\s+/).some(f => !/\?$/.test(f) && !EN.forse.test(f) && (EN.avviso.test(f) || EN.promemoria.test(f))))) return true;
  // "Ecco il contenuto:" seguito dal contenuto non è una promessa.
  if (/(…|\.\.\.|:)$/.test(ult) && !/```$/.test(testo.trim())) return true; if (new RegExp(`^(ok|bene|perfetto|ora|adesso|quindi|allora|poi|e|,|\\s)*(te lo |te la |ti |lo |la |li |le |gli |vi |mi )?(${FARE})(?!\\p{L})`, 'iu').test(ult)) return true;
  if (fatti.includes('programma') || fatti.includes('crea_automazione') || fatti.includes('ricerca_approfondita')) return false; if (!fatti.includes('chiama_utente') && /(?<!\p{L})ti (chiamo|telefono|sto (chiamando|telefonando))(?!\p{L})/iu.test(ult)) return true;
  if (!fatti.includes('ricorda') && /(?<!\p{L})((me )?l[oa] (ricorderò|terrò a mente)|(l'ho|ho|è stat[oa]) (memorizzat[oa]|salvat[oa] (in|nella) memoria|aggiunt[oa] alla memoria)|memoria aggiornata)(?!\p{L})/iu.test(t)) return true;
  // Un promemoria dato per fatto senza essere stato creato è l'errore peggiore: l'utente ci conta.
  return t.split(/\n+|(?<=[.!?])\s+/).some(f => !/\?$|\b(puoi|potresti|vuoi|se vuoi|posso|potrei|non)\b/i.test(f) && (/(?<!\p{L})ti (avviserò|avverto|avvertirò|ricorderò)(?!\p{L})/iu.test(f) || /(?<!\p{L})(programm|impost|cre|fiss|segn|aggiung|aggiunt|pianific|mett|mess)(o|erò|ato|ata|ao|to|ta|iamo)?(?!\p{L}).{0,40}(promemoria|avviso|agenda)|promemoria.{0,20}(impostato|programmato|creato|fissato|aggiunto)/iu.test(f)));
}

const DICHIARA = /(?<!\p{L})(fatto|rifatto|aggiunt[oa]|tolt[oa]|pronto|salvat[oa]|aggiornat[oa]|eliminat[oa]|creat[oa]|modificat[oa]|impostat[oa]|attivat[oa]|rest(a|ano) com|partirà|parte da solo|avvier[òo]|farò partire|lo farò|ci penso io|scatterà|va bene|ricevuto|d'accordo)(?!\p{L})/iu;
/** Azioni che esistono solo se uno strumento le ha fatte: se il modello le dà per fatte senza averlo usato, si dice quale gli serve. */
/** Tra un passo e l'altro si va a capo, a meno che la frase sia rimasta a metà: allora continua. */
export const cuci = (a, b) => !a || /\s$/.test(a) ? '' : /[\p{L}\p{N},;]$/u.test(a) && /^\s*[\p{Ll},;.]/u.test(b) ? (/^\s*[,;.]/.test(b) ? '' : ' ') : '\n\n';
/* Un modello sul PC non può sapere chi ha vinto ieri: se risponde senza aver cercato, inventa. */
const RECENTE = /(?<!\p{L})(?:l'ultim[oa]|ultim[ie]|attual[ei]|attualmente|quest'anno|in carica|più recente|recentemente|202[5-9]|quotazione|classifica|chi ha vinto|quanto costa(?:no)?|notizie|che tempo fa|meteo)(?!\p{L})/iu, SUO = /(?<!\p{L})(?:mi[oae]|miei|tu[oa]|tue|tuoi|nostr[oaie]|file|cartell[ae]|chat|messaggi?o?|promemoria|agenda|list[ae]|document[oi]|e?-?mail|foto|immagin[ei]|testo|versione|openfriday|friday|jarvis|ultron)(?!\p{L})/iu;
export const vuoleFonti = (t, fatti) => t.length < 160 && (RECENTE.test(t) || EN.recente.test(t)) && !SUO.test(t) && !EN.suo.test(t) && (/\?\s*$|^\P{L}*(?:chi|quando|qual|quant|dimmi|che|come)/iu.test(t) || EN.domanda.test(t)) && !fatti.some(f => ['cerca_web', 'leggi_pagina', 'apri_sito', 'usa_sito', 'ricerca_approfondita', 'consulta_regioni'].includes(f));
/** Chi chiede una dashboard, o un pulsante nella plancia, vuole un cruscotto che si aggiorna da solo. Se nomina un altro formato vuole quello. */
const CRUSCOTTO = /(?<!\p{L})(crea(mi)?|fammi|fai|metti(mi)?|aggiungi(mi)?|costruisci(mi)?|prepara(mi)?|voglio|vorrei|create|make|build|add|set up|i want)(?!\p{L}).{0,90}(?<!\p{L})(dashboard|cruscott[oi]|(pulsante|bottone|tasto|button)(?!\p{L}).{0,40}(plancia|dashboard|deck))(?!\p{L})/iu, ALTROVE = /(?<!\p{L})(excel|xlsx|foglio|spreadsheet|word|pdf|html|react|css|python|streamlit|grafana|power ?bi|sito|pagina web|web ?page|website|codice|code|script|craft|app|document[oi]?|ologramm\p{L}|hologram|3d)(?!\p{L})/iu, VEDERE = /(?<!\p{L})(vedere|vedo|tener[ei]|tieni(mi)?|mostra(mi)?|see|show me|keep)(?!\p{L}).{0,90}(?<!\p{L})(?:nella|sulla|in|on the) (?:mia |my )?(?:plancia|dashboard|deck)(?!\p{L})/iu, DATO = /(?<!\p{L})(sempre|aggiornat\p{L}|dati|valori|numer\p{L}|total[ei]|grafic[oi]|andamento|always|up to date|updated|data|values|chart|totals?)(?!\p{L})|\.(csv|json)/iu;
export const vuoleCruscotto = t => t.length < 600 && (CRUSCOTTO.test(t) || VEDERE.test(t) && DATO.test(t)) && !ALTROVE.test(t);
/** Leggere una lista o un protocollo non è averli cambiati. */
const gesto = c => ['leggi', 'quanto'].includes(c.args?.fai) ? c.name + ':leggi' : c.name;
/* Aver letto, o imparato una skill, non è aver fatto ciò che era stato chiesto. */
const LEGGE = new Set(['leggi_posta', 'leggi_calendario', 'cerca_drive', 'cerca_youtube', 'craft_cerca', 'crea_skill', 'conosci_openfriday', 'elenca_cartella', 'cerca_file', 'leggi_file', 'stato_pc', 'diagnosi_pc', 'usa_skill', 'consulta_libreria']);
const VANTI = [
  [t => vuoleCruscotto(t), 'cruscotto', ['cruscotto']],
  [t => vuoleSchermata(t), 'guarda_schermo', ['guarda_schermo', 'consulta_regioni']],
  [t => /(?<!\p{L})(metti(mi)?|imposta(mi)?|fai partire|avvia|fammi)(?!\p{L}).{0,40}(?<!\p{L})timer(?!\p{L})/iu.test(t) && !/python|javascript|codice|script|html|react|css/iu.test(t) || VANTI_EN[0].test(t) && !/python|javascript|code|script|html|react|css/iu.test(t), 'timer', ['timer', 'programma', 'crea_automazione', 'chiama_utente', 'protocollo']],
  [t => /(?<!\p{L})(quando|appena|ogni volta che)(?!\p{L}).{3,90}(?<!\p{L})(fai|avvia|apri|sposta|copia|metti|manda|avvisami|chiudi|spegni|chiamami)(?!\p{L})/iu.test(t) || VANTI_EN[1].test(t), 'crea_automazione', ['crea_automazione', 'programma', 'protocollo', 'nuovo_obiettivo', 'chiama_utente', 'cambia_calendario', 'scrivi_posta']],
  // Una mail o un invito che non sono partiti sono la cosa peggiore da dare per fatta.
  [t => /(?<!\p{L})(manda|invia|spedisci|inoltra|rispondi)(gli|le|l[oa]|mi|glie\p{L}+)?(?!\p{L}).{0,80}(?<!\p{L})(e-?mail|mail)(?!\p{L})/iu.test(t) || /\b(send|forward|reply)\b.{0,80}\be-?mail\b|^\W*e-?mail \w+/i.test(t), 'scrivi_posta', ['scrivi_posta']],
  [t => /(?<!\p{L})(metti(l[oa])?|segna(l[oa])?|aggiungi(l[oa])?|fissa(l[oa])?|sposta|togli|crea)(?!\p{L}).{0,90}(?<!\p{L})calendario(?!\p{L})/iu.test(t) || /\b(put|add|move|remove|schedule|create)\b.{0,90}\bcalendar\b/i.test(t), 'cambia_calendario', ['cambia_calendario', 'programma', 'togli_da_agenda']],
  [t => /(?<!\p{L})protocoll[oi](?!\p{L})/iu.test(t) && /(?<!\p{L})(crea|creami|fammi|metti|cambia|modifica|aggiungi|togli|elimina|cancella|rinomina|abbassa|alza|sostituisci|salva)(?!\p{L})/iu.test(t) || VANTI_EN[2].test(t), 'protocollo', ['protocollo', 'crea_automazione', 'programma']],
  [(t, { ologramma }) => /(?<!\p{L})(crea(mi)?|fammi|progetta(mi)?|costruisci(mi)?|modella(mi)?|disegna(mi)?|mostrami)(?!\p{L}).{0,90}(ologramm|(?<!\p{L})3d(?!\p{L}))/iu.test(t) || ologramma && /(?<!\p{L})(fall[oaie]|rendil[oa]|allarga(l[oa])?|allunga(l[oa])?|accorcia(l[oa])?|alza(l[oa])?|abbassa(l[oa])?|aggiungi|togli|sposta|ingrandisci(l[oa])?|rimpicciolisci(l[oa])?|cambia|ruota|arrotonda|smussa|buca|fora|smonta(l[oa])?|rimonta(l[oa])?|taglia(l[oa])?|salva(l[oa])?|esporta(l[oa])?|scarica(l[oa])?)(?!\p{L})/iu.test(t) || VANTI_EN[3].test(t) || ologramma && VANTI_EN[8].test(t), 'crea_ologramma', ['crea_ologramma']],
  [t => /(?<!\p{L})(salva|esporta|scrivi|crea|fammi)(l[oa]|mi)?(?!\p{L}).{0,70}(?<!\p{L})(file|documento|pdf|word|excel|powerpoint|cartella|scrivania)(?!\p{L})/iu.test(t) || VANTI_EN[4].test(t), null, null],
  [t => /(?<!\p{L})(crea(mi)?|fammi|fai|metti(mi)?|aggiungi(mi)?|costruisci(mi)?|prepara(mi)?|voglio|vorrei|implementa|integra|create|make|build|add|set up)(?!\p{L}).{0,90}(?<!\p{L})(dashboard|cruscott[oi]|(pulsante|bottone|tasto|scheda|collegamento|button|tab)(?!\p{L}).{0,40}(plancia|dashboard|home))(?!\p{L})/iu.test(t), 'cruscotto', ['cruscotto', 'scrivi_file', 'modifica_file', 'crea_documento', 'craft_usa', 'esegui_comando']],
  [t => t.length < 70 && (/^\P{L}*(annulla|ripristina|disfa)(?!\p{L})/iu.test(t) || VANTI_EN[5].test(t)), 'annulla_modifica', ['annulla_modifica', 'togli_da_agenda', 'togli_automazione', 'crea_ologramma', 'regola_openfriday', 'protocollo']],
  [t => t.length < 120 && /(?<!\p{L})(togli|elimina|cancella|rimuovi|disattiva|spegni) (quell[aoie]|la regola|le regole|l'automazione|il promemoria|l'avviso|la sveglia)(?!\p{L})/iu.test(t) || t.length < 120 && VANTI_EN[6].test(t), null, null],
  // "Aggiungi uno sconto e rifallo", con un documento appena fatto: il file cambia solo se lo si riscrive.
  [(t, { file }) => file && t.length < 200 && /(?<!\p{L})(aggiungi(ci)?|togli(ci)?|rifall[oa]|cambia(l[oa])?|correggi(l[oa])?|modifica(l[oa])?|aggiorna(l[oa])?|sistema(l[oa])?|metti(ci)?|sostituisci|traduci(l[oa])|accorcia(l[oa])?|allunga(l[oa])?)(?!\p{L})/iu.test(t) || file && t.length < 200 && VANTI_EN[7].test(t), null, null],
  // "Spostalo alle 16", "toglilo": un pronome vuol dire una cosa che esiste, e non cambia da sola.
  [t => t.length < 120 && /^(?:\P{L}|(?:ok|no|anzi|allora|poi|dai|e|ora|adesso|lascia perdere|ripensandoci|per favore)(?!\p{L}))*(sposta|togli|cancella|elimina|annulla|rimuovi|rinomina|chiudi|apri|copia|disattiva|attiva|spegni|accendi|anticipa|posticipa|rimanda)(l[oaie]|mel[oaie]|tel[oaie])(?!\p{L})/iu.test(t) || t.length < 120 && VANTI_EN[8].test(t), null, null],
  [t => /(?<!\p{L})(attiva|disattiva|accendi|spegni|apri|chiudi|metti|alza|abbassa|sposta|riduci|cambia)(?!\p{L}).{0,60}(volume|plancia|companion|ascolto|finestr|autonomia|musica|monitor|globo|temperatura del|contesto del|briefing|battito|impostazion|scorciatoi|modello)/iu.test(t) || VANTI_EN[9].test(t), null, null],
];
export function vantato(richiesta, testo, fatti, nomi, prima = {}) {
  // "La lista è pronta", e la lista non c'è né qui né fra quelle salvate.
  if (nomi.includes('lista') && /(?<!\p{L})list[ae](?!\p{L})/iu.test(richiesta) && /(?<!\p{L})lista(?!\p{L})[^.?!\n]{0,60}(?<!\p{L})(pronta|creata|fatta|aggiornata|salvata|preparata)(?!\p{L})/iu.test(testo) && !/^\s*(?:[-*•|]|\d+[.)])\s?\S/m.test(testo) && !fatti.some(f => ['lista', 'scrivi_file', 'modifica_file', 'crea_documento', 'esegui_comando'].includes(f))) return 'lista';
  // "Tienila d'occhio e dimmi se cambia": se la regola non è nata, qualunque risposta che non sia una domanda è una promessa a vuoto.
  if (/(?<!\p{L})(tieni(l[oa])? d'occhio|sorveglia|avvisami (se|quando|appena)|dimmi (se|quando|appena) .{3,60}(cambia|scende|sale|finisce|arriva|supera|esce|torna))(?!\p{L})/iu.test(richiesta) && !/\?\s*$/.test(richiesta) && nomi.includes('crea_automazione') && !/\?\s*$/.test(testo) && !/(?<!\p{L})non (posso|riesco|sono riuscit)/iu.test(testo) && !fatti.some(f => ['crea_automazione', 'programma', 'protocollo', 'nuovo_obiettivo', 'chiama_utente'].includes(f))) return 'crea_automazione';
  const apre = /^[^\p{L}]*(ecco fatto|fatto|rifatt[oa]|modificat[oa]|aggiunt[oa]|aggiornat[oa]|creat[oa]|cambiat[oa]|tolt[oa]|spostat[oa]|annullat[oa]|cancellat[oa]|eliminat[oa]|rimoss[oa]|impostat[oa]|rinominat[oa]|copiat[oa]|chius[oa]|apert[oa]|allargat[oa]|allungat[oa]|corrett[oa]|(l'|lo |la )?ho (salvat|esportat|cre|cambi|spost|smontat|modificat|aggiunt|tolt))/iu.test(testo) || EN.apre.test(testo); // chi comincia così lo sta dando per fatto, anche se poi chiude con una domanda
  if (testo.length > (apre ? 1500 : 420) || /```/.test(testo) || !apre && (/\?\s*$/.test(testo) || !DICHIARA.test(testo) && !EN.dichiara.test(testo)) || EN.nonPosso.test(testo) || /(?<!\p{L})non (posso|riesco|sono riuscit|ho potuto|esiste|c'è)/iu.test(testo) || /\?\s*$/.test(richiesta)) return null;
  for (const [chiede, nome, bastano] of VANTI) if (chiede(richiesta, prima)) return (bastano ? fatti.some(f => bastano.includes(f)) : fatti.some(f => !LEGGE.has(f) && !f.endsWith(':leggi'))) || nome && !nomi.includes(nome) ? null : nome || Tr('uno strumento'); return null;
}

const FATTO = /(?<!\p{L})(?:ho (?:appena |già |anche |inoltre )?|abbiamo |è stat[oa] |sono stat[ie] )(?:creat|implementat|configurat|integrat|attivat|installat|programmat|impostat|salvat|costruit|aggiunt|collegat|lanciat|avviat|predispost|sviluppat|realizzat|automatizzat)[oaie](?!\p{L})(?<che>[^.!?\n]{0,110})|(?<!\p{L})I(?:'ve| have)? (?:just |also )?(?:created|implemented|configured|integrated|activated|installed|scheduled|set up|saved|built|added|linked|launched|started|developed)(?!\p{L})(?<che2>[^.!?\n]{0,110})/iu, COSE = /(?<!\p{L})(?:dashboard|cruscott|plancia|pulsant|bottone|file|cartell|document|script|automazion|pagina|interfaccia|collegament|monitoraggi|sistema|integrazion|modulo|report|strument|programma|app|sito|bot|promemoria|protocoll|calendari|impostazion|databas|servizio|processo|subagent|button|folder|automation|page|interface|link|monitoring|system|integration|module|tool|site|website|reminder|setting|service|process)/iu;
/** "Ho implementato una dashboard con un pulsante", e in questo turno non è stato usato niente: ciò che non esiste non si racconta. */
export function costruito(richiesta, testo, fatti) {
  if (fatti.some(f => !LEGGE.has(f) && !f.endsWith(':leggi') && !['cerca_web', 'leggi_pagina', 'cerca_memoria', 'consulta_regioni'].includes(f)) || /```/.test(testo) || /^\P{L}*(?:hai|avete|cosa|che cosa|quali|quando|perch[éè]|riassumi|riepiloga|spiega|racconta|did you|have you|what|why|summari[sz]e|explain)(?!\p{L})/iu.test(richiesta)) return null;
  const m = testo.replace(/"[^"]*"|«[^»]*»/g, '').match(FATTO); return m && COSE.test(m.groups.che ?? m.groups.che2 ?? '') ? { intera: Tr`[Controllo automatico, non è l'utente] Hai scritto "${m[0].trim().slice(0, 120)}", ma in questo turno non hai usato nessuno strumento che crei o cambi qualcosa: non esiste. Fallo adesso davvero, con gli strumenti: per una pagina con dati, grafici o pulsanti c'è cruscotto; per un file scrivi_file; per una regola crea_automazione; per un lavoro lungo nuovo_obiettivo. Se era già fatto da prima, verificalo e dillo così. Se non si può, riscrivi la risposta dicendo che cosa non c'è ancora. L'utente non vede questo messaggio: non scusarti e non parlarne.` } : null;
}

const PEZZI = [[Tr('la tabella'), /tabell[ae]|specchiett|prospett|schema riassuntivo|confronto (dettagliato|completo)/iu, /\|\s*:?-{2,}|^\s*([-*•]|\d+[.)])\s/m], [Tr('l\'elenco'), /(?<!\p{L})(elenco|lista)(?!\p{L})/iu, /\|\s*:?-{2,}|^\s*([-*•]|\d+[.)])\s/m], [Tr('il codice'), /(?<!\p{L})(codice|script|comando)(?!\p{L})/iu, /`[^`]+`/], [Tr('i collegamenti alle fonti'), /(?<!\p{L})(fonti|link|collegamenti)(?!\p{L})/iu, /https?:\/\/|\[W\d+\]/]];
/** "Ti lascio la tabella", e la tabella non c'è: a Gemini Live capita, perché parla e scrive con due mezzi diversi. Restituisce che cosa manca. */
export function annunciato(testo) {
  for (const f of String(testo || '').split(/\n+|(?<=[.!?])\s+/)) if (!/\?$/.test(f) && /(?<!\p{L})(ecco|ti (lascio|mostro|riporto|allego|scrivo|ho (lasciato|mostrato|preparato|scritto|riportato))|(qui |sotto |sopra )?trovi|qui sotto|qui sopra|di seguito)(?!\p{L})/iu.test(f)) for (const [nome, parola, forma] of PEZZI) if (parola.test(f) && !forma.test(testo)) return nome;
  for (const f of String(testo || '').split(/\n+|(?<=[.!?])\s+/)) if (!/\?$/.test(f) && EN.ecco.test(f)) for (const [i, [nome, , forma]] of PEZZI.entries()) if (EN.pezzi[i].test(f) && !forma.test(testo)) return nome;
  return null;
}

/** Gemini Live detta le risposte e nella trascrizione "conta.py" può diventare "conta py" o "conta punto py": i nomi dei file toccati si rimettono esatti. */
export function nomiEsatti(testo, nomi) {
  const l = [...new Set(nomi)].filter(n => /^[^\s/]{1,80}\.\w{1,5}$/.test(n) && /\p{L}/u.test(n)).sort((a, b) => b.length - a.length); if (!l.length) return testo;
  const re = l.map(n => [new RegExp(`(?<![\\p{L}\\p{N}./])${n.split(/[._-]/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:\\s*[._-]\\s*|\\s+(?:(?:punto|trattino(?: basso)?|underscore)\\s+)?)')}(?![\\p{L}\\p{N}])`, 'giu'), n]);
  return testo.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((p, i) => i % 2 ? p : re.reduce((t, [r, n]) => t.replace(r, () => n), p)).join('');
}
/** "Ora cerco il file:" serve mentre lavora, ma nella risposta finale sarebbe un avanzo: si toglie solo l'annuncio in coda. */
export function senzaAnnuncio(t) {
  for (let r = t.trimEnd(); ;) { const i = Math.max(0, ...[...r.matchAll(/(?<=[.!?:…])\s+|\n+/g)].map(m => m.index + m[0].length)), u = r.slice(i); if (!r || /```/.test(u) || !promessa(u)) return r; r = r.slice(0, i).trimEnd(); }
}

/** L'utente ha chiesto un promemoria o un'attività ricorrente? */
export const vuoleChiamata = t => /(?<!\p{L})(chiamami|chiamarmi|telefonami|telefonarmi|svegliami|svegliarmi|mi (chiami|telefoni|svegli)|fammi (uno squillo|una (telefonata|chiamata)))(?!\p{L})/iu.test(t) || EN.chiama.test(t);
export const chiedePromemoria = t => vuoleChiamata(t) && !!leggiTempo(t) || /(?<!\p{L})(ricordami|ricordarmi|avvisami|avvertimi|svegliami)(?!\p{L})/iu.test(t) || /(?<!\p{L})(metti|mettimi|imposta|impostami|crea|creami|aggiungi|programma|programmami|fissa|fissami)(?!\p{L}).{0,60}(promemoria|sveglia|agenda)/iu.test(t) || EN.ricorda.test(t);
const INT = (minimum, maximum) => ({ type: 'integer', minimum, maximum }), OGG = p => ({ type: 'object', properties: p, required: Object.keys(p) }), TIPO = { tipo: { type: 'string', enum: ['promemoria', 'compito'] }, titolo: { type: 'string' } };
/**
 * "Ricordati che il mio gatto si chiama Pixel": ciò che l'utente vuole sia tenuto a mente, già pronto da salvare; null se non lo ha chiesto.
 * Serve perché un modello ogni tanto risponde "l'ho segnato" senza averlo fatto (misurato sul modello di questo PC: 4 volte su 9, a libertà alta e bassa).
 */
export function daRicordare(t) {
  // "Da oggi rispondimi sempre in breve" è una preferenza: se non resta scritta vale solo per questa chat.
  const sem = String(t || '').trim().match(EN.preferenza) || String(t || '').trim().match(/^(?:\p{L}{2,12}, ?)?((?:da (?:oggi|ora|adesso)(?: in (?:poi|avanti))?|d'ora in (?:poi|avanti)|in futuro|d'ora innanzi)[, ]+(?=\S*(?:mi|ti|non|sempre|voglio|usa|parla|scrivi|rispondi|quando|evita|dammi|fammi))[^?\n]{8,220})$/iu); if (sem && !/(?<!\p{L})(alle \d|ogni (giorno|mattina|sera|ora|settimana|lunedì)|avvisami|svegliami|chiamami)(?!\p{L})/iu.test(tempo(sem[1])) && !EN.ricorda.test(sem[1]) && !EN.chiama.test(sem[1])) return Tr`Preferenza dell'utente: ${sem[1].replace(/[\s.;,!]+$/, '')}.`;
  const m = String(t || '').trim().match(EN.nota) || String(t || '').trim().match(/^(?:\p{L}{2,12}[,!] ?)?(?:(?:ok|okay|senti|ascolta|allora|per favore|mi raccomando|ah|e|poi|puoi)[, ]+){0,3}(?:ricorda(?:ti|rti)?|memorizza(?:re)?|tieni (?:a mente|presente|conto)|segna(?:ti)?|annota(?:ti)?|prendi nota|non (?:dimenticar(?:e|ti)|scordar(?:e|ti)))(?: per favore| bene)?(?:,? (?:che|di questo:|questo:|una cosa:)|:)\s+(.{4,900})/isu); if (!m) return null;
  const f = m[1].split(/\n|(?<=[.!?;])\s+(?=\p{Lu})|,? (?:e|and) (?=(?:poi|dimmi|fammi|cerca|apri|then|tell me|search|open)(?!\p{L}))/u)[0].trim().replace(/[\s.;,!]+$/, ''); if (f.length < 4 || /\?/.test(f)) return null;
  return Tr`L'utente ha detto${leggiTempo(f) ? Tr(' il ') + new Date().toLocaleDateString(LOC) : ''}: ${f}.`;
}
/** Trasforma la richiesta in parametri certi: il tempo lo legge il codice, al modello restano il titolo e le date nascoste nei documenti. */
export async function compilaAgenda(giro, scelta, messages, richiesta, dati) {
  // Solo parole dell'utente e dei documenti: una data inventata dal modello non deve contare come fonte.
  const oggi = new Date(), testo = messages.filter(m => m.role === 'user' && !String(m.content).startsWith(CONTROLLO)).slice(-3).map(m => String(m.content).replace(/<ora>.*?<\/ora>/g, '').replace(/<skill nome=[\s\S]*<\/skill>\n\((?:Le skill|Skills)[^\n]*\n/, '').slice(-8000)).join('\n\n'), prima = anticipo(richiesta); let q = leggiTempo(richiesta, oggi);
  const chiedi = async (formato, system) => JSON.parse((await chat(scelta, { formato, segnale: giro.segnale, tools: [], system, messages: [{ role: 'user', content: Tr`${testo}\n\nRichiesta: ${richiesta}` }] })).testo);
  const t = dati?.titolo && dati.tipo ? dati : await chiedi(OGG(TIPO), Tr('Estrai dalla richiesta il promemoria o l\'attività da programmare. "promemoria" = l\'utente vuole solo essere avvisato di qualcosa; "compito" = l\'assistente deve svolgere un lavoro a quell\'ora. Il titolo dice che cosa, in poche parole, senza date né orari.'));
  if (!q) {
    const d = await chiedi(OGG({ giorno: INT(1, 31), mese: INT(1, 12), anno: INT(oggi.getFullYear(), 2100) }), Tr`Oggi è ${oggi.toLocaleDateString(LOC, { dateStyle: 'full' })}. Trova il giorno dell'evento di cui parla la richiesta, copiandolo com'è scritto nel testo. Non sottrarre l'anticipo.`);
    const e = verificaEvento(new Date(d.anno, d.mese - 1, d.giorno), prima, testo, oggi); if (!e) throw new Error(Tr('Data non trovata nel testo')); q = { data: `${iso(e)}T${orario(richiesta) || '09:00'}`, giorni_prima: prima };
  }
  return { tipo: t.tipo, titolo: t.titolo, compito: t.compito || (t.tipo === 'compito' ? richiesta : ''), ...(t.telegram ? { telegram: true } : {}), ...(t.chiama === true || vuoleChiamata(richiesta) ? { chiama: true } : {}), ...q };
}
/** Un modello piccolo a volte annuncia l'azione e non la fa, anche se glielo si fa notare. Allora gli si dà un modulo da riempire: prima quale strumento, poi i suoi parametri. I permessi restano quelli di sempre. */
const MAI_FORZATI = new Set(['esegui_comando', 'contatta_agente', 'crea_subagenti', 'consulta_regioni', 'chiedi_regione', 'chiama_utente', 'rinnova_codice', 'cerca_web', 'conosci_openfriday']);
export async function costringi(giro, scelta, messages, richiesta, tools, nome) {
  const l = tools.filter(t => !MAI_FORZATI.has(t.name) && !['irreversibile', 'desktop'].includes(t.classe) && !t.name.startsWith('mcp')), detti = messages.filter(m => ['user', 'assistant'].includes(m.role) && m.content && !String(m.content).startsWith(CONTROLLO)).slice(-6).map(m => `${m.role === 'user' ? Tr('Utente') : Tr('Assistente')}: ${String(m.content).slice(0, 1500)}`).join('\n\n');
  const chiedi = async (formato, system) => JSON.parse((await chat(scelta, { formato, segnale: giro.segnale, tools: [], system, messages: [{ role: 'user', content: Tr`${detti}\n\nDa eseguire adesso: ${richiesta}` }] })).testo);
  let t = l.find(t => t.name === nome); if (!t) { const { strumento } = await chiedi(OGG({ strumento: { type: 'string', enum: [...l.map(t => t.name), 'nessuno'] } }), Tr`Scegli lo strumento che esegue davvero l'ultima richiesta dell'utente. Se nessuno la esegue rispondi "nessuno".\n${l.map(t => `${t.name}: ${t.description.slice(0, 130)}`).join('\n')}`); t = l.find(t => t.name === strumento); } if (!t) return null;
  const args = await chiedi(t.parameters, Tr`Compila i parametri dello strumento "${t.name}". ${t.description}${t.guida ? '\n' + (await t.guida()).slice(0, 5000) : ''}\nUsa solo ciò che ha detto l'utente. I parametri facoltativi che non servono non metterli.`); for (const k of Object.keys(args)) if (args[k] === '' || args[k] === null || Array.isArray(args[k]) && !args[k].length) delete args[k];
  return { id: 'k' + crypto.randomBytes(4).toString('hex'), name: t.name, args };
}
/** Dopo aver agito, alcuni modelli piccoli ripetono la domanda o tacciono. */
const lisciato = t => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const muta = (risposta, richiesta, haAgito) => !lisciato(risposta) || haAgito && lisciato(risposta) === lisciato(richiesta);
const chiedeQuando = t => /(quando|che ora|quale (giorno|data|ora)|a che)[^?]*\?\s*$/i.test(t.trim());

/** Quando la risposta nasce da ricerche, le cifre devono venire da lì: se la maggior parte non compare da nessuna parte glielo si dice, una volta. */
function prove(giro, richiesta, testo, prima) {
  if (!giro.piano?.parti.some(p => p.regione === 'ricerca') && !giro.pagine?.size) return null; const esiti = (giro.piano?.parti || []).map(p => p.esito || '').join('\n'), base = `${esiti}\n${richiesta}`;
  const buone = (giro.piano?.parti || []).filter(p => p.regione !== 'sub' && p.stato === 'fatta' && !p.debole && (p.esito || '').length > 400);
  if (buone.length && testo.length < 350 && !/\]\(https?:|\[W\d/.test(testo) && /confront|paragon|font[ei]|tabell|elenc|dettagli/i.test(richiesta)) return { intera: Tr('[Controllo automatico, non è l\'utente] La risposta è incompleta: mancano i dati trovati dalle ricerche. Scrivi adesso la risposta intera: il consiglio, le cifre a confronto e i codici delle pagine accanto a ogni dato.') };
  const l = inventati(testo, [base, ...prima.map(m => m.content || ''), ...[...giro.pagine?.values() || []].map(p => `${p.titolo} ${p.estratto || ''} ${p.testo || ''}`)].join('\n'), base); if (!l.length) return null;
  return { intera: Tr`[Controllo automatico, non è l'utente] Questi valori non compaiono in nessun risultato: ${l.slice(0, 8).join(', ')}. Riscrivi la risposta intera senza di loro: usa solo cifre trovate dalle ricerche e, dove mancano, scrivi che non le hai trovate. Una fonte va accanto solo a ciò che quella pagina dice davvero.` };
}
/** I controlli sulla risposta, uno dopo l'altro e ognuno al massimo una volta: una risposta corretta non deve far ripartire quello di prima. */
const unaVolta = l => { const fatti = new Set(); return async (t, usati) => { for (const [k, f] of l) { if (fatti.has(k)) continue; const nota = await f(t, usati); if (nota) { fatti.add(k); if (k === 'rilettura') fatti.delete('provato'); return nota; } } return null; }; };
const PROGRAMMA = /\.(py|js|mjs|cjs|ts|sh|bash|rb|pl|php|lua|go|rs|c|cpp|java)$/i;
/** Ha scritto un programma e non l'ha mai fatto girare: "dovrebbe funzionare" non basta. Conta solo ciò che è successo dopo l'ultima scrittura. */
export function maiProvato(giro, tools, richiesta) {
  if (!tools?.some(t => t.name === 'esegui_comando')) return null; const l = giro.passi || [], scritto = l.findLastIndex(p => p.ok && /^(scrivi|modifica)_file$/.test(p.n)), file = [...giro.file || []].filter(f => PROGRAMMA.test(f)); if (scritto < 0 || !file.length || l.slice(scritto + 1).some(p => p.n === 'esegui_comando' && p.ok && !p.x)) return null;
  const nomi = file.slice(-4).map(f => f.split('/').at(-1)).join(', '); if (richiesta && !suCodice(richiesta)) return { intera: Tr`[Controllo automatico, non è l'utente] Hai scritto ${nomi} ma dopo l'ultima modifica non l'hai eseguito: i dati della tua risposta non vengono da lì. Eseguilo adesso, guarda che cosa stampa e poi scrivi da capo la risposta intera con quei dati. Non parlare di questo messaggio.` };
  return Tr`[Controllo automatico, non è l'utente] Hai scritto ${nomi} ma non l'hai mai provato. Usa adesso esegui_comando: rileggi la richiesta e verifica ogni cosa che chiede con un esempio, più i casi limite e gli errori previsti. Se qualcosa non torna correggi il file e riprova finché passa tutto. Poi chiudi con due o tre frasi: che cosa fa e che cosa hai verificato.`;
}
/** "I totali sono pronti", e i totali non ci sono: chi legge ha solo il testo. */
export function promessaVuota(richiesta, testo, giro) {
  const vuota = Tr('[Controllo automatico, non è l\'utente] Dici di avere i risultati, ma nella risposta non ci sono: chi legge vede solo ciò che scrivi. Scrivi adesso la risposta intera, con tutti i dati chiesti. Se il lavoro non è finito finiscilo prima, con gli strumenti: ne hai ancora.');
  // "Ecco il quadro completo." e sotto non c'è niente: vale anche se ha ragionato senza strumenti.
  if (richiesta.length > 80 && testo.length < 220 && !/[\d:\n`|]/.test(testo) && !giro.ologrammi?.size && ![...giro.file || []].some(f => !PROGRAMMA.test(f)) && /(?<!\p{L})(?:ecco (?:qui |a te )?(?:il|lo|la|i|gli|le|un[oa]?|tutt\p{L}+)(?!\p{L})|ecco l'|here(?:'s| is| are) (?:the|your|a|all)(?!\p{L}))/iu.test(testo)) return { intera: vuota };
  // Chiede una cosa "per ogni" e riceve solo la conclusione: due righe con un numero non possono contenere l'elenco.
  if (giro.referti?.length && testo.length < 350 && !/\?\s*$/.test(testo) && ![...giro.file || []].some(f => !PROGRAMMA.test(f)) && !suCodice(richiesta) && /(?<!\p{L})(?:(?:per|di) (?:ogni|ciascun[oa]?|ognun[oa])|elenca(?:mi|re)?|(?:for|per|of) each|every|list (?:the|all|each))(?!\p{L})/iu.test(richiesta) && new Set(testo.match(/\d+(?:[.,]\d+)*/g) || []).size < 3 && (testo.match(/^\s*(?:[-*•|]|\d+[.)])\s/gm) || []).length < 2)
    return { intera: Tr('[Controllo automatico, non è l\'utente] La risposta è incompleta: ha chiesto un dato per ogni voce e ci sono solo le conclusioni. Rileggi la richiesta parte per parte e scrivi da capo la risposta intera, con l\'elenco di tutte le voci e il loro valore. Se ti manca un dato cercalo adesso. Non parlare di questo messaggio.') };
  // "...eccola." e poi niente: l'annuncio è l'ultima cosa scritta.
  const sospesa = /(?<!\p{L})(?:ecco(?:l[aeio]|ti|vi|ne)?|here (?:it is|they are|you go))[^.!?:\n]{0,40}[.:!]?\s*$/iu.test(testo);
  if (!giro.referti?.length || testo.length > 700 || /\?\s*$/.test(testo) || [...giro.file || []].some(f => !PROGRAMMA.test(f)) || /(?<!\p{L})(script|programma|funzione|codice|program|function|code)(?!\p{L})/iu.test(richiesta) || !sospesa && (testo.match(/\d/g) || []).length > 6) return null;
  if (!sospesa && !/(?<!\p{L})(pront[ioae]|completat[oaie]|conclus[oaie]|elaborat[oaie]|identificat[oaie]|raccolt[oaie]|calcolat[oaie]|analizzat[oaie]|mancano solo|manca solo|resta(?:no)? da|devo ancora|i dati ci sono|ho (?:estratto|trovato|completato|calcolato|analizzato|raccolto|verificato)|ready|completed|done analy|i(?:'ve| have) (?:found|completed|calculated|analy))(?!\p{L})/iu.test(testo) || !/(?<!\p{L})(quant|total|elenc|list|confront|dimmi|quali|somm|calcol|trova|tell me|how m|which|compare)/iu.test(richiesta)) return null;
  return { intera: vuota };
}
/** Chi rifà la stessa identica mossa senza aver scoperto nulla di nuovo nel frattempo gira a vuoto: capita ai modelli piccoli, e può durare cinquanta passi. */
const RIPETIBILI = new Set(['timer', 'lista', 'stato_pc', 'guarda_schermo', 'guarda_sito', 'usa_sito', 'scorri', 'premi_tasti', 'clicca', 'clicca_su', 'digita', 'trascina', 'agisci', 'usa_computer', 'esegui_comando', 'leggi_finestra', 'finestre_aperte']);
export function sentinella() {
  const viste = new Map(), esiti = new Map(); let nuove = 0, vuoto = 0; const max = n => RIPETIBILI.has(n) || n.startsWith('mcp') ? 8 : 2;
  // Chiamate diverse che tornano sempre la stessa risposta: è girare a vuoto anche quello. Non per chi scrive: "file modificato" dieci volte sono dieci passi avanti.
  return { get vuoto() { return vuoto; }, uguali: n => (esiti.get(n)?.n || 0) >= 4 && ++vuoto > 0, esito(c, r) { if (RIPETIBILI.has(c.name) || !r?.content) return; const e = esiti.get(c.name), t = String(r.content).slice(0, 4000); esiti.set(c.name, e?.t === t ? { t, n: e.n + 1 } : { t, n: 1 }); }, passa(c) { const k = c.name + JSON.stringify(c.args || {}), v = viste.get(k); if (!v) { viste.set(k, { n: 1, a: ++nuove }); return true; } if (v.a !== nuove) { v.a = nuove; v.n = 1; } if (v.n >= max(c.name)) { vuoto++; return false; } v.n++; return true; } };
}
let lavori = 0; const RILETTURE = 5, META = 6, INSIEME = new Set(['cerca_web', 'leggi_pagina', 'leggi_file', 'elenca_cartella', 'cerca_file', 'cerca_memoria', 'cerca_libreria']);
/** Ogni lavoro tiene aperta la sua sessione con il modello finché dura: rifarla a ogni passo costa tempo e, con Gemini, il limite del minuto. */
export const ciclo = (giro, o) => per(giro.agente, () => ciclo_(giro, o));
async function ciclo_(giro, o) {
  const sessione = o.sessione || `lavoro:${++lavori}`; try { return await gira(giro, { ...o, sessione }); } catch (e) { lascia(sessione); throw e; } finally { if (!o.sessione) lascia(sessione); }
}
/** Ciclo modello ↔ strumenti. Restituisce il testo completo. */
async function gira(giro, { scelta, system, messages, tools, onTesto, onAzzera, sessione, voce, pensa, richiesta = '', passi = MAX_PASSI, rivedi, consegna, onCambio, liberta, basta, persona }) {
  giro.scelta = scelta; let tutto = '', coda = '', uso = {}, richiami = 0, allora = 0, messo, rivisto = 0, storte = 0, spinto = null; const riscritti = new Map(), occhio = sentinella(), fai = async c => occhio.uguali(c.name) ? { role: 'tool', toolCallId: c.id, name: c.name, ok: false, content: Tr`Errore: ${c.name} ha già dato quattro volte la stessa risposta, anche cambiando i parametri. Non chiamarlo più: rispondi con quello che sai e di' che cosa manca.` } : occhio.passa(c) ? esegui(giro, c, tools).then(r => (r.ok && !['lettura', undefined].includes(tools?.find(t => t.name === c.name)?.classe) || occhio.esito(c, r), r)) : { role: 'tool', toolCallId: c.id, name: c.name, ok: false, content: Tr('Errore: hai già fatto questa identica chiamata e il risultato è quello di prima. Non rifarla: usa ciò che hai già letto e vai avanti con il passo dopo, oppure concludi.') }; const fatti = [], agenda = m => m.content.replace(/^(?:Programmato \(n|Scheduled \(no)\. \d+\)/, Tr('**Aggiunto all\'agenda**')), conAgenda = tools?.some(t => t.name === 'programma') && chiedePromemoria(richiesta); let ricordo = !conAgenda && tools?.some(t => t.name === 'ricorda') && daRicordare(richiesta);
  for (let n = 0; n < passi; n++) {
    if (giro.segnale?.aborted) throw giro.segnale.reason; giro.stato('pensa');
    let primo = true; const prima = tutto;
    const r = await chat(scelta, { system, messages, tools, segnale: giro.segnale, sessione, voce, pensa, consegna, onCambio, liberta, persona,
      onTesto: t => { if (primo) { giro.stato('scrive'); primo = false; const c = cuci(tutto, t); tutto += c; if (coda && !/\s$/.test(coda)) onTesto?.(c || '\n\n'); } tutto += t; coda = t; onTesto?.(t); },
      onAzzera: () => { onAzzera?.(tutto.length - prima.length); tutto = prima; coda = ''; primo = true; },
      onPensiero: t => emetti('pensiero', { giro: giro.id, conv: giro.conv, nodo: giro.nodo, testo: t }), onNonFidato: () => giro.contamina() }).catch(e => {
        if (!e.riprova || giro.segnale?.aborted) throw e; if (++storte > 3) throw new Error(Tr('Il modello continua a scrivere male la chiamata a uno strumento. Riprova, oppure scegli un altro modello in Impostazioni → Modelli')); return null; });
    if (!r) { tutto = prima; if (storte > 1) messages.push({ role: 'user', content: Tr('[Controllo automatico, non è l\'utente] La chiamata allo strumento era scritta male e non è partita. Riscrivila con i soli parametri necessari.') }); continue; }
    uso = r.uso?.ingresso ? r.uso : uso; if (r.uso?.ingresso) emetti('uso', { giro: giro.id, conv: giro.conv, nodo: giro.nodo, modello: scelta.rif, ...r.uso });
    // Alcuni modelli locali lasciano sfuggire il ragionamento: nella risposta finale non deve restare.
    if (/<\/think>/.test(r.testo)) { r.testo = r.testo.split('</think>').at(-1).trim(); tutto = prima + (prima && r.testo ? '\n\n' : '') + r.testo; }
    const scappata = !r.chiamate.length && recupera(r.testo, tools || []); if (scappata) { onAzzera?.(tutto.length - prima.length); r.testo = scappata.testo; r.chiamate = scappata.chiamate; tutto = prima + (prima && r.testo ? '\n\n' : '') + r.testo; if (r.testo) onTesto?.(r.testo); }
    for (const c of r.chiamate) c.name = riconosci(c.name, c.args, tools || [])?.name || c.name;
    messages.push({ role: 'assistant', content: r.testo, toolCalls: r.chiamate });
    if (r.chiamate.length && r.testo.trim()) { const resto = senzaAnnuncio(r.testo); tutto = prima + (resto ? cuci(prima, resto) : '') + resto; }
    if (!r.chiamate.length) {
      // Dopo un controllo può ripetere parola per parola ciò che aveva già scritto: si tiene una volta sola.
      const ripetuto = r.testo.trim(); if (ripetuto && prima.trim().endsWith(ripetuto)) { onAzzera?.(tutto.length - prima.length); tutto = prima; }
      if (ricordo && !fatti.some(f => f === 'ricorda' || f === 'programma' || f === 'crea_automazione')) {
        const m = await esegui(giro, { id: 'r' + crypto.randomBytes(4).toString('hex'), name: 'ricorda', args: { fatto: ricordo } }, tools); if (m.ok) { fatti.push('ricorda'); messages.push({ role: 'user', content: Tr('[Controllo automatico, non è l\'utente] Ciò che l\'utente ha chiesto di ricordare ora è in memoria.') }); } ricordo = null;
      }
      const manca = conAgenda && !fatti.some(f => f === 'programma' || f === 'crea_automazione') && !chiedeQuando(r.testo);
      if (manca && scelta.rif?.startsWith('ollama:')) {
        const m = await compilaAgenda(giro, scelta, messages, richiesta).then(args => esegui(giro, { id: 'm' + crypto.randomBytes(4).toString('hex'), name: 'programma', args }, tools)).catch(e => { if (giro.segnale?.aborted) throw e; return null; });
        if (m?.ok) { const n = (muta(r.testo, richiesta, true) ? (tutto = prima, prima && '\n\n') : '\n\n') + agenda(m); tutto += n; onTesto?.(n); return { testo: tutto.trim(), uso, fatti }; } richiami = 2;
      }
      if (richiami < 2 && manca) { richiami++; messages.push({ role: 'user', content: Tr('[Controllo automatico, non è l\'utente] L\'utente ha chiesto un promemoria o un\'attività programmata, ma non esiste ancora. Chiama adesso lo strumento "programma" (per una data precisa usa il parametro data, es. 2027-01-31T09:00, e giorni_prima se va anticipato) e poi conferma in una frase. Non ripetere il resto.') }); continue; }
      if (manca) { const n = Tr('\n\n**Attenzione:** il promemoria non è stato creato. Puoi aggiungerlo a mano dalla scheda Agenda.'); tutto += n; onTesto?.(n); return { testo: tutto.trim(), uso, fatti }; }
      if (muta(r.testo, richiesta, fatti.length > 0)) {
        tutto = prima; if (messo) { const n = (prima && '\n\n') + agenda(messo); tutto += n; onTesto?.(n); return { testo: tutto.trim(), uso, fatti }; }
        if (richiami < 2) { richiami++; messages.push({ role: 'user', content: Tr`[Controllo automatico, non è l'utente] La tua risposta era ${r.testo.trim() ? Tr('solo la domanda ripetuta') : Tr('vuota')}. ${fatti.length ? Tr('Di\' all\'utente in poche parole che cosa hai fatto e con quale esito.') : Tr('Rispondi all\'utente.')}` }); continue; }
      }
      if (scelta.rif?.startsWith('ollama:') && !richiami && !giro.padre && tools?.some(t => t.name === 'cerca_web') && r.testo.length > 40 && !(r.testo.length < 200 && /\?\s*$/.test(r.testo)) && vuoleFonti(richiesta, fatti)) { richiami++; allora = fatti.length; onAzzera?.(tutto.length - prima.length); tutto = prima; messages.push({ role: 'user', content: Tr`[Controllo automatico, non è l'utente] La domanda riguarda un fatto recente, che puoi conoscere solo cercando. Oggi è il ${new Date().toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' })}. Usa adesso cerca_web chiedendo il dato più recente, senza mettere nella ricerca la risposta che ti aspetti; apri se serve una pagina, poi rispondi da capo con quello che trovi. Se non trovi niente, dillo. L'utente non ha visto né questo messaggio né ciò che avevi scritto prima: non parlarne e non correggerti.` }); continue; }
      const vanto = tools?.length && vantato(richiesta, r.testo, fatti, tools.map(t => t.name), { ologramma: !giro.padre && giro.conv && conv.messaggi(giro.conv).slice(-4).some(m => m.extra?.ologrammi), file: !giro.padre && giro.conv && conv.messaggi(giro.conv).slice(-3).some(m => m.extra?.file?.length) });
      if (spinto && !fatti.length && (spinto === 'promessa' ? promessa(r.testo, fatti) || /(?<!\p{L})(lo faccio|procedo|chiamo (ora|adesso|lo strumento|la))(?!\p{L})/iu.test(r.testo) : r.testo.length < 600) && scelta.rif?.startsWith('ollama:') && !/\?\s*$|(?<!\p{L})non (posso|riesco|sono in grado|ho (uno|gli) strument|c'è uno strumento)/iu.test(r.testo)) {
        const detto = spinto !== 'promessa', c = await costringi(giro, scelta, messages, richiesta, tools, spinto).catch(e => { if (giro.segnale?.aborted) throw e; return null; }); spinto = null; richiami = 2;
        if (c) { tutto = prima; if (r.testo.length) onAzzera?.(r.testo.length); messages.at(-1).content = ''; messages.at(-1).toolCalls = [c]; const m = await fai(c); if (m.ok) fatti.push(c.name); messages.push(m); continue; }
        if (detto) { const x = Tr('\n\n**Attenzione:** in realtà non è cambiato niente: non ho trovato lo strumento giusto. Riprova con altre parole.'); tutto += x; onTesto?.(x); return { testo: tutto.trim(), uso, fatti }; }
      }
      if (vanto && richiami < 2) { richiami++; spinto = vanto; tutto = prima; if (r.testo.length) onAzzera?.(r.testo.length); messages.push({ role: 'user', content: Tr`[Controllo automatico, non è l'utente] Hai detto che è fatto, ma non hai chiamato nessuno strumento: non è cambiato niente. Chiama adesso ${vanto === Tr('uno strumento') ? Tr('quello giusto') : `"${vanto}"`} e poi conferma in una frase. Se non puoi farlo, dillo. L'utente non vede questo messaggio: non scusarti e non parlarne.` }); continue; }
      if (vanto) { const n = Tr('\n\n**Attenzione:** in realtà non è stato cambiato niente. Riprova con altre parole') + (/ologramma/.test(vanto) ? Tr(', oppure apri l\'ologramma e scrivi lì che cosa cambiare.') : Tr(', oppure fallo dalla sezione Automazioni.')); tutto += n; onTesto?.(n); return { testo: tutto.trim(), uso, fatti }; }
      // Chi si è fermato all'annuncio, è stato richiamato, ha lavorato e si ferma a un altro annuncio va richiamato ancora.
      const assente = annunciato(tutto); if (richiami && !(richiami < 3 && !consegna && fatti.length > allora) || !assente && (!tools?.length || !promessa(r.testo, fatti))) {
        const nota = rivedi && rivisto < RILETTURE && (rivisto++, await rivedi(tutto, fatti)); if (nota?.ripristina) { onAzzera?.(tutto.length); onTesto?.(nota.ripristina); return { testo: nota.ripristina.trim(), uso, fatti }; } if (nota) { if (consegna) tutto = ''; else if (nota.intera) { onAzzera?.(tutto.length); tutto = coda = ''; } messages.push({ role: 'user', content: nota.intera || nota }); continue; }
        return { testo: tutto.trim(), uso, fatti };
      }
      richiami++; allora = fatti.length; if (assente) { if (consegna) tutto = ''; messages.push({ role: 'user', content: Tr`[Controllo automatico, non è l'utente] Hai annunciato ${assente}, ma nella risposta non c'è: chi legge vede soltanto ciò che scrivi. ${scelta.id === 'gemini' ? Tr('Usa adesso mostra_testo e scrivi') : Tr('Scrivi adesso')} ${consegna ? Tr('il risultato intero') : Tr('ciò che manca, completo e senza ripetere il resto')}.` }); continue; }
      if (fatti.length) { messages.push({ role: 'user', content: Tr('[Controllo automatico, non è l\'utente] La tua risposta finisce con un annuncio, e chi legge non ha ancora ricevuto niente. Con quello che hai trovato fai adesso ciò che hai annunciato: scrivi il risultato intero, oppure chiama lo strumento che serve. Non ripetere l\'annuncio e non parlare di questo messaggio.') }); continue; }
      spinto = 'promessa'; messages.push({ role: 'user', content: Tr('[Controllo automatico, non è l\'utente] Hai annunciato un\'azione ma non hai chiamato nessuno strumento, quindi non è successo nulla. Se serve, chiama adesso lo strumento giusto; poi conferma in una frase, senza ripetere il resto. Se non puoi farlo, dillo. L\'utente non vede questo messaggio: non scusarti e non parlarne.') }); continue;
    }
    for (let i = 0; i < r.chiamate.length; i++) {
      // Letture chieste insieme si fanno insieme: tre pagine costano il tempo della più lenta.
      let k = i; while (INSIEME.has(r.chiamate[k]?.name)) k++;
      if (k - i > 1) { const l = await Promise.all(r.chiamate.slice(i, k).map(fai)); l.forEach((m, j) => { if (m.ok) fatti.push(gesto(r.chiamate[i + j])); messages.push(m); }); i = k - 1; continue; }
      const c = r.chiamate[i];
      if (c.name === 'programma' && conAgenda && scelta.rif?.startsWith('ollama:') && r.chiamate.filter(x => x.name === 'programma').length === 1 && !fatti.includes('programma')) c.args = await compilaAgenda(giro, scelta, messages.slice(0, -1), richiesta, c.args).catch(e => { if (giro.segnale?.aborted) throw e; return c.args; });
      const m = await fai(c); if (m.ok) { fatti.push(gesto(c)); if (c.name === 'programma') messo = m; } messages.push(m);
      // Rifare da capo lo stesso file per inseguire un dettaglio può non finire mai: alla quinta volta si corregge il punto e si chiude.
      if (m.ok && c.name === 'scrivi_file') { const f = String(c.args?.percorso), v = (riscritti.get(f) || 0) + 1; riscritti.set(f, v); if (v >= 5) m.content += Tr`\n(Hai già scritto da capo questo file ${v} volte. Non riscriverlo più: se manca poco correggi solo quel punto con modifica_file, poi rispondi all'utente e di' che cosa eventualmente non torna.)`; } }
    if (basta?.()) return { testo: tutto.trim(), uso, fatti }; if (occhio.vuoto >= 4) break;
    if (!consegna && (n === 15 || n === 22)) messages.at(-1).content += Tr`\n(Hai già fatto ${n + 1} passaggi: se il risultato c'è consegnalo adesso, altrimenti fai soltanto ciò che manca.)`;
    if (consegna && n === META - 1 && passi > META) messages.at(-1).content += Tr`\n(Hai già fatto ${META} passaggi: se hai i dati che contano consegna adesso, altrimenti cerca solo ciò che manca.)`;
  }
  // Limite raggiunto: si chiude con ciò che c'è, senza altri strumenti.
  if (tutto && !/\s$/.test(tutto)) { tutto += '\n\n'; onTesto?.('\n\n'); }
  messages.push({ role: 'user', content: consegna ? Tr('Hai finito i passaggi disponibili: consegna adesso il risultato completo con ciò che hai trovato, e di\' che cosa manca. Non usare altri strumenti.') : Tr('Hai raggiunto il limite di passi. Scrivi adesso la risposta per l\'utente, senza altri strumenti: tutti i dati che hai già trovato, per intero e non riassunti, e in fondo una frase su ciò che manca. Non parlare di passi o di limiti.') });
  const r = await chat(scelta, { system, messages, tools: [], segnale: giro.segnale, sessione, consegna, onCambio, liberta, persona, onTesto: t => { tutto += t; onTesto?.(t); } });
  return { testo: tutto.trim() || r.testo, uso, fatti };
}

const incipit = a => `${a.carattere} ${indoleDi(a.id) ? Tr`Come sei adesso, a parole tue: «${indoleDi(a.id)}» È solo il tuo colore: non cambia ciò che devi fare. ` : ''}${a.chiama ? Tr`Ogni tanto puoi chiamare l'utente "${a.chiama}", non a ogni frase.` : Tr('Non usare appellativi per l\'utente.')}`;
/** Serve ai modelli locali con istruzioni proprie, che il carattere dell'agente non deve coprire. */
const persona = a => ({ testo: incipit(a), voluto: a.modello });
export const carattere = (a, extra = '') => per(a.id, () => carattere_(a, extra));
function carattere_(a, extra) {
  return Tr`${incipit(a)}\n\n${REGOLE}${METODI[a.metodo] ? '\n' + METODI[a.metodo] : ''}\n\nPC: ${os.hostname()}, ${WIN ? 'Windows (PowerShell)' : 'Linux'}, utente ${os.userInfo().username}. Cartella di lavoro: ${cfg.cartella}. File e cartelle nominati senza percorso stanno lì.${Object.entries(personali()).map(([n, p], i) => `${i ? ',' : Tr(' Cartelle dell\'utente:')} ${n} = ${p}`).join('')}`
    + dove() + skill.elenco() + rete.inserto(catalogo().map(t => t.name)) + extra;
}

const S = d => ({ type: 'string', description: d });
export const LIBERI = () => { const via = rete.staccati(); return via.size ? catalogo().filter(t => !via.has(t.name)) : catalogo(); };
const SUB = {
  name: 'crea_subagenti', classe: 'lettura', lento: true, description: Tr('Affida lavori lunghi e autonomi, ognuno con tutti gli strumenti, a subagenti temporanei e ne riceve i risultati. Solo per lavori divisibili, da 1 a 4.'),
  parameters: { type: 'object', properties: { compiti: { type: 'array', maxItems: 4, items: { type: 'object', properties: { nome: S(Tr('Nome breve')), compito: S(Tr('Istruzioni complete: il subagente non vede la conversazione')) }, required: ['nome', 'compito'] } } }, required: ['compiti'] },
  esegui: ({ compiti }, giro) => { if (!Array.isArray(compiti) || !compiti.length) throw new Error(Tr('Serve almeno un compito')); return consulta(compiti.slice(0, 4).map(c => ({ regione: 'sub', titolo: c.nome, compito: c.compito })), giro); },
};
// Gli altri agenti restano separati: questo strumento esiste solo se l'utente ne ha nominato uno nel suo messaggio.
export function nominati(testo, mio) { return cfg.agenti.filter(a => a.id !== mio && new RegExp(`(^|[^\\p{L}\\p{N}])${a.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(testo)); }
export const contatta = (altri, permesso = () => true) => ({
  name: 'contatta_agente', classe: 'lettura', lento: true, description: Tr`Invia un messaggio a un altro agente e ne riceve la risposta. Usalo solo se l'utente ha chiesto di contattarlo. Disponibili: ${altri.map(a => a.nome).join(', ')}.`,
  parameters: { type: 'object', properties: { agente: { type: 'string', enum: altri.map(a => a.id) }, messaggio: S(Tr('Messaggio completo')) }, required: ['agente', 'messaggio'] },
  async esegui({ agente: id, messaggio }, giro) {
    const a = altri.find(x => x.id === id); if (!a || !permesso(a)) throw new Error(Tr('L\'utente non ha chiesto di contattare questo agente')); const g = new Giro({ conv: giro.conv, agente: a.id, origine: giro.origine, segnale: giro.segnale, padre: giro, nodo: 'agente:' + a.id });
    emetti('contatto', { da: giro.agente, a: a.id, conv: giro.conv, giro: g.id, testo: messaggio.slice(0, 300) });
    const m = mem.perTurno(a.id, messaggio), e = esperienza.perTurno(a.id, messaggio), r = await ciclo(g, { scelta: await scegli(a.modello, 'coordina'), voce: a.voce, liberta: a.liberta, persona: persona(a), system: carattere(a, Tr`\n\nTi scrive ${trova(giro.agente).nome}, un altro agente, per conto dell'utente.`), messages: [{ role: 'user', content: conMemoria(messaggio, m, e) }], tools: per(a.id, LIBERI), passi: 14 });
    emetti('contatto.fine', { da: a.id, a: giro.agente, conv: giro.conv, giro: g.id, testo: r.testo.slice(0, 300) }); return `${a.nome} risponde:\n${r.testo}`;
  },
});
export const conMemoria = (t, m, e = []) => esperienza.inserto(e) + (m.length ? `<ricordi>\n${m.map(x => '- ' + x.testo).join('\n')}\n</ricordi>\n` : '') + `<ora>${new Date().toLocaleString(LOC, { dateStyle: 'full', timeStyle: 'short' })}</ora>\n${t}`;

export const strumentiPer = (giro, testo, modo) => per(giro.agente, () => strumentiPer_(giro, testo, modo));
function strumentiPer_(giro, testo, modo) {
  const altri = nominati(testo, giro.agente);
  return [...LIBERI().filter(t => !chiuso(giro, t)), SUB, ...(altri.length ? [contatta(altri)] : []), ...(modo !== 'singolo' || rete.nominati(testo).length ? strumentiCervello() : [])];
}
/** Un modulo chiamato per nome lavora sempre; uno adatto si propone, e decide chi compone la risposta. */
function daiModuli(testo, modo) {
  const n = rete.nominati(testo); if (n.length) return Tr`\n\n[Suggerimento del programma: l'utente ha chiamato per nome ${n.map(m => `"${m.nome}" (${m.id})`).join(', ')}. Con consulta_regioni affida a lui la parte che gli spetta.]`;
  if (modo === 'singolo') return ''; const l = rete.adatti(testo, 2); return l.length ? Tr`\n\n[Suggerimento del programma: ${l.map(m => `"${m.nome}" (${m.id})`).join(Tr(' e '))} è nato per lavori come questo. Se il compito è il suo, affidaglielo con consulta_regioni; se è una cosa da un attimo fai da solo.]` : '';
}
function storia(id, maxCar = 40000, f) {
  const l = [...filo.srotola(conv.messaggi(id)), ...(f ? filo.pezzo(f) : [])].filter(m => m.ruolo === 'user' || m.ruolo === 'assistant'), r = []; let n = 0;
  for (const m of l.reverse()) { n += (m.testo || '').length; if (n > maxCar && r.length > 1) break; r.unshift({ role: m.ruolo, content: (m.extra.documenti ? Tr`[Allegati già discussi: ${m.extra.documenti.map(d => Tr`${d.nome} (testo in ${d.intero})`).join(', ')}]\n` : '') + m.testo }); }
  while (r[0]?.role === 'assistant') r.shift(); return r;
}

export function ferma(id) { const a = attivi.get(id), n = a ? 0 : fermaPiani(id); a?.ctl.abort(new Error(Tr('Interrotto'))); return !!a || n > 0; }

/** Fonti citate davvero; se il modello non ne ha citata nessuna, quelle da cui la risposta sembra presa. */
function raccolto(g, testo) {
  const t = [...g.fonti?.values() || []], c = t.filter(x => new RegExp(`\\bL${x.id}\\b`).test(testo)), v = c.length ? c : t.map(x => [comuni(testo, x.testo), x]).sort((a, b) => b[0] - a[0]).filter(([n], i, l) => n >= Math.max(2, l[0][0] / 2)).slice(0, 3).map(([, x]) => x);
  const web = [...new Map([...fontiWeb(testo, g.pagine), ...(g.piano?.parti.flatMap(p => p.fonti) || [])].map(f => [f.indirizzo, f])).values()].slice(0, 8); return { ...(g.impegni?.size ? { agenda: [...g.impegni].slice(-3) } : {}), ...(web.length ? { web } : {}), ...(v.length ? { fonti: v.slice(0, 12).map(({ testo, ...x }) => x), citate: c.length > 0 } : {}), ...(g.file ? { file: [...g.file].slice(0, 12) } : {}), ...(g.ologrammi ? { ologrammi: [...g.ologrammi.values()].slice(-6) } : {}) };
}
/** Da dove arrivano i lavori che nessuno ha chiesto adesso. */
const DA_SOLE = new Set(['agenda', 'automazione', 'battito', 'briefing', 'obiettivo', 'riflessione']);
export const parla = d => per(conv.leggi(d.conv)?.agente, () => parla_(d));
async function parla_({ conv: id, testo, images = [], documenti = [], origine = 'app', cervello, senzaStoria = false, nota = '', contorno = '', su, esterno = false, ospite = false, estraneo = false, strumenti, aggiunti = [], senza, controlla, brio = 0, suGiro, detto = testo }) {
  if (cfg.fermo && DA_SOLE.has(origine)) throw new Error(Tr('È tutto fermo finché non premi Riparti'));
  const c = conv.leggi(id); if (!c) throw new Error(Tr('Conversazione inesistente')); if (attivi.has(id)) throw new Error(Tr('Sto ancora rispondendo in questa conversazione'));
  const modo = cervello === true ? 'sempre' : cervello === false ? 'singolo' : ['singolo', 'auto', 'sempre'].includes(cervello) ? cervello : cfg.cervello.modo;
  const a = trova(c.agente), ctl = new AbortController(), giro = new Giro({ conv: id, agente: a.id, origine, segnale: ctl.signal, nodo: modo === 'sempre' ? 'coordinatore' : undefined });
  // In chat, dopo un po' si risponde con le parti pronte e il resto si aggiunge da solo; altrove si aspetta tutto.
  if (esterno) giro.contamina(); Object.assign(giro, { modo, ospite, estraneo, richiesta: detto, immagini: images, pazienza: origine === 'app' ? +process.env.OPENFRIDAY_PAZIENZA || 45e3 : 0 }); attivi.set(id, { ctl, giro, testo: '' });
  let risposta = '';
  try {
    fs.mkdirSync(cfg.cartella, { recursive: true });
    // In una chat nuova "riprendi" o "e l'hai finito?" continuano il discorso di poco fa: se ne porta dietro la fine.
    const mia = !senzaStoria && !strumenti && !esterno && !ospite && !estraneo && !DA_SOLE.has(origine) && ['app', 'voce', 'telegram'].includes(origine), f = mia ? filo.riprende(id, detto) : null;
    await letto(); const prima = senzaStoria ? [] : storia(id, undefined, f); if (documenti.length) giro.contamina();
    const mu = conv.aggiungi(id, 'user', testo, images.length || documenti.length || su || f ? { ...(su && { su }), ...(f && { filo: f }), ...(images.length && { immagini: images.length }), ...(documenti.length && { documenti: documenti.map(({ nome, percorso, intero, caratteri }) => ({ nome, percorso, intero, caratteri })) }) } : null); if (!c.titolo) conv.titola(id, testo.replace(/\s+/g, ' ').slice(0, 60) || Tr('Immagine'));
    emetti('messaggio', { conv: id, agente: a.id, messaggio: mu }); emetti('giro', { giro: giro.id, conv: id, agente: a.id, cervello: modo, origine });
    // "Attiva il protocollo cinema" parte subito, senza passare da un modello. Detto in inglese diventa la stessa frase.
    const ordine = inItaliano(detto, cfg.agenti.map(x => x.nome));
    const pr = !esterno && !ospite && !strumenti && !images.length && !documenti.length && !['protocollo', 'battito', 'briefing', 'obiettivo'].includes(origine) && proto.riconosci(ordine);
    const ve = !pr && !esterno && !ospite && !strumenti && !images.length && !documenti.length && ['app', 'voce'].includes(origine) && verb.riconosci(ordine); if (ve) { const m = conv.aggiungi(id, 'assistant', await verb.esegui(ve, a.id).catch(e => e.message + '.')); emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); giro.stato('fatto'); return m.testo; }
    const di = !pr && !ve && !esterno && !ospite && !strumenti && !images.length && !documenti.length && (['app', 'voce'].includes(origine) ? diretti.capisci : ['telegram', 'discord'].includes(origine) ? diretti.ovunque : () => null)(ordine, conv.messaggi(id).findLast(m => m.ruolo === 'assistant')); if (di) { const x = await diretti.esegui(di, a, conv.messaggi(id).findLast(m => m.ruolo === 'assistant'), origine), m = conv.aggiungi(id, 'assistant', x.testo || x, x.extra || null); emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); giro.stato('fatto'); return m.testo; }
    const og = !pr && !ve && !esterno && !ospite && !strumenti && !images.length && !documenti.length && ['app', 'voce'].includes(origine) && ologrammi.comando(ordine, conv.messaggi(id).slice(0, -1)); if (og) { if (og.file) giro.produce?.(og.file); const m = conv.aggiungi(id, 'assistant', og.testo, { ologrammi: [{ id: og.id, titolo: og.titolo }], ...(og.file && { file: [og.file] }) }); emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); giro.stato('fatto'); return m.testo; }
    if (pr) { ctl.signal.addEventListener('abort', () => proto.ferma(pr.id), { once: true }); const r = await proto.avvia(pr.id, { agente: a.id, da: origine }), m = conv.aggiungi(id, 'assistant', proto.racconta({ ...r, agente: a.id }), { protocollo: pr.id }); emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); giro.stato('fatto'); return m.testo; }
    // Chi definisce un protocollo vuole quello strumento soltanto: i modelli piccoli lo confondono con le automazioni, o fanno subito le azioni invece di scriverle.
    const soloProto = !strumenti && /\bprotocoll[oi]\b/i.test(detto) && /(?<!\p{L})(crea|creami|fammi|metti|cambia|modifica|aggiungi|togli|elimina|cancella|rinomina|sostituisci|salva)(?!\p{L})/iu.test(detto) && !/\b(quando|appena|se|ogni|alle|domani|stasera|stanotte|mattina|tra)\b/i.test(detto) || !strumenti && EN.protocolli.test(detto) && EN.cambia.test(detto) && !EN.quando.test(detto);
    const scelta = giro.scelta = await scegli(capo(a, modo), 'coordina', { visione: images.length > 0 });
    emetti('modello', { giro: giro.id, conv: id, nodo: giro.nodo, modello: scelta.rif });
    suGiro?.(giro); const sk = strumenti ? [] : skill.adatte(detto); if (!sk.length && !strumenti) { const s = await automatica(detto, ctl.signal).catch(e => { if (ctl.signal.aborted) throw e; return null; }); if (s) sk.push(s); } if (sk.length) giro.usa(sk);
    const quadro = !strumenti && vuoleCruscotto(detto), ricordi = mem.perTurno(a.id, detto), regole = strumenti ? [] : esperienza.perTurno(a.id, detto); giro.ricordi = ricordi.filter(x => !x.fissa).map(x => x.id); if (regole.length) giro.esperienze = new Set(regole.map(x => x.id)); const tools = [...(strumenti || strumentiPer(giro, detto, modo)).filter(t => !senza?.has(t.name) && (!soloProto || ['protocollo', 'conosci_openfriday', 'ricorda', 'cerca_memoria'].includes(t.name)) && !(quadro && ['crea_ologramma', 'crea_documento'].includes(t.name))), ...aggiunti]; 
    // Con la mappa neurale il lavoro si divide prima di rispondere: chi risponde trova i risultati e li compone. Un allegato lo vede solo lui, quindi quello non si divide.
    let lavorato = ''; if (modo === 'sempre' && !strumenti && !esterno && !ospite && !documenti.length && !soloProto && !DA_SOLE.has(origine)) { giro.stato('pensa'); const l = await dividi(detto, { prima, segnale: ctl.signal }); ctl.signal.throwIfAborted(); if (l) { lavorato = await consulta(l, giro); ctl.signal.throwIfAborted(); } }
    const note = strumenti || esterno ? '' : await fatti(detto, giro, a.id) || (quadro && tools.some(t => t.name === 'cruscotto') ? Tr('\n\n[Nota del programma: per questa richiesta usa lo strumento cruscotto (azione crea), non un file Excel né una pagina HTML. Tu scegli i riquadri e il file da cui leggono; i valori li legge il programma e te li restituisce. Crealo subito, anche se i dati sono pochi: si aggiorna da solo quando il file cresce.]') : '');
    const r = await ciclo(giro, { scelta, voce: a.voce, liberta: Math.min(1.2, a.liberta + brio), persona: persona(a), richiesta: ['agenda', 'battito', 'briefing', 'obiettivo'].includes(origine) ? '' : testo, sessione: senzaStoria ? undefined : `${id}:${modo}`, system: carattere(a, (modo !== 'singolo' ? istruzioniCervello(modo, a) : '') + await delProgetto(c.progetto) + nota), messages: [...prima, { role: 'user', content: conMemoria(skill.inserto(sk, scelta.rif.startsWith('ollama:') ? 3000 : 9000) + (documenti.length ? inserisci(documenti, scelta.rif.startsWith('ollama:') ? Math.max(4000, (contestoDi(cfg.provider.ollama, scelta.modello) - 7000) * 2.2) : 60000) : '') + testo + contorno  + (strumenti ? '' : ologrammi.davanti(testo.match(/^Ologramma n\. (\d+)/)?.[1], conv.messaggi(id).slice(-9), scelta.rif.startsWith('ollama:') ? 3500 : 9000)) + note + (strumenti || lavorato ? '' : daiModuli(testo, modo) || (modo !== 'singolo' && conviene(testo) ? Tr('\n\n[Suggerimento del programma: la richiesta ha più parti distinte, usa consulta_regioni con una parte per ognuna.]') : '')) + (lavorato ? consegna(lavorato) : ''), ricordi, regole), images }],
      tools, rivedi: unaVolta([['confronto', t => confronta(giro, t)], ['controlla', t => controlla?.(giro, t)], ['prove', t => prove(giro, testo, t, prima)], ['costruito', (t, fatti) => costruito(detto, t, fatti || [])], ['provato', t => maiProvato(giro, tools, testo)], ['vuota', t => promessaVuota(testo, t, giro)], ['rilettura', t => rileggi(giro, testo, t, modo)]]), onTesto: t => { risposta += t; attivi.get(id).testo = risposta; emetti('testo', { conv: id, giro: giro.id, testo: t }); },
      onAzzera: n => { if (!n) return; risposta = risposta.slice(0, -n); attivi.get(id).testo = risposta; emetti('testo', { conv: id, giro: giro.id, testo: '', taglia: n }); } }); r.testo = senzaRito(r.testo, testo); r.testo = veri(collega(r.testo, giro.piano), [...giro.visti || [], ...giro.pagine?.keys() || [], ...giro.piano?.pagine?.keys() || [], ...elenca([...prima.map(m => m.content), testo].join('\n'))], !!giro.piano?.pagine?.size); r.testo = attinenti(r.testo, giro.pagine, testo, comuni, (giro.piano?.parti || []).map(p => p.esito || '').join('\n')); r.testo = correggiCitazioni(r.testo, [...giro.fonti?.values() || []]); if (scelta.id === 'gemini') r.testo = nomiEsatti(r.testo, [...giro.nomi || [], ...testo.match(/[^\s/"'`(),;:]+\.\w{1,5}(?!\w)/g) || []]);
    const piano = giro.piano, m = conv.aggiungi(id, 'assistant', r.testo || Tr('(nessuna risposta)'), { modello: scelta.rif, cervello: modo === 'sempre' || !!piano?.parti.some(p => p.regione !== 'sub'), uso: r.uso, ...(giro.skill ? { skill: [...giro.skill.values()] } : {}), ...(giro.ricordi?.length ? { ricordi: giro.ricordi } : {}), ...(giro.esperienze ? { esperienze: [...giro.esperienze] } : {}), ...raccolto(giro, r.testo), ...(piano ? { piano: piano.id, parti: piano.pubblica().parti } : {}) });
    if (piano) aggancia(piano, m.id); emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); giro.stato('fatto'); annota(giro, { a, msg: m.id, richiesta: testo, liberi: () => !attivi.size }); return r.testo;
  } catch (e) {
    const stop = ctl.signal.aborted, piano = giro.piano, pronte = piano?.parti.filter(p => p.stato === 'fatta').length;
    // Le parti già pronte non si buttano: restano sotto la risposta e da lì si riprendono le altre.
    if (risposta.trim() || pronte) { const m = conv.aggiungi(id, 'assistant', risposta.trim() || Tr`Lavoro interrotto: ${pronte === 1 ? Tr('una parte') : pronte + Tr(' parti')} su ${piano.parti.length} ${pronte === 1 ? Tr('era già pronta') : Tr('erano già pronte')}. Qui sotto le puoi leggere e puoi riprendere le altre.`, { interrotto: true, ...(piano ? { piano: piano.id, parti: piano.pubblica().parti } : {}) }); if (piano) { piano.msg = m.id; piano.abbandona(); piano.salva(); } emetti('messaggio', { conv: id, agente: a.id, giro: giro.id, messaggio: m }); }
    if (!stop) emetti('errore', { conv: id, giro: giro.id, errore: e.message }); giro.stato(stop ? 'fermato' : 'errore'); if (!stop) throw e; return risposta;
  } finally { attivi.delete(id); }
}
