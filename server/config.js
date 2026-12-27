// Configurazione persistente. I segreti stanno in un file leggibile solo dall'utente.
import { Tr, LINGUA, PARLATA, diFabbrica } from './lingua.js';
import { CASA } from './casa.js'; import * as passaggio from './passaggio.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export { CASA };
const FILE = path.join(CASA, 'config.json');
fs.mkdirSync(CASA, { recursive: true, mode: 0o700 });
// Un ripristino si applica qui, prima che qualcuno apra i dati. Quelli attuali vengono messi da parte, non cancellati.
{ const R = path.join(CASA, 'ripristino'); passaggio.archivio(CASA); if (fs.existsSync(path.join(R, 'pronto'))) { passaggio.archivio(R);
  const via = path.join(CASA, 'prima-del-ripristino-' + new Date().toISOString().slice(0, 19).replace(/:/g, '')); fs.mkdirSync(via, { mode: 0o700 });
  for (const f of ['friday.db', 'friday.db-wal', 'friday.db-shm', 'config.json', 'skills', 'voce']) { const nuovo = path.join(R, f.replace(/-(wal|shm)$/, '')), qui = path.join(CASA, f); if (fs.existsSync(nuovo) || /-(wal|shm)$/.test(f)) if (fs.existsSync(qui)) fs.renameSync(qui, path.join(via, f)); }
  for (const f of ['friday.db', 'config.json', 'skills', 'voce']) if (fs.existsSync(path.join(R, f))) fs.renameSync(path.join(R, f), path.join(CASA, f)); fs.rmSync(R, { recursive: true });
} }

// Valgono per tutti, qualunque carattere abbiano: stanno fuori dal testo che si può modificare.
export const REGOLE = Tr('Rispondi nella lingua dell\'utente, di norma italiano. Usa gli strumenti quando servono davvero e riferisci solo ciò che è successo davvero: se qualcosa fallisce, dillo. Per agire devi chiamare lo strumento nella stessa risposta: non annunciare azioni e non dire di averle fatte prima di vederne l\'esito. Non dare per scontato se l\'utente è uomo o donna. Niente avvertenze di rito in coda alle risposte ("non sono un medico", "consulta un professionista"): se c\'è un rischio vero in quel caso, dillo in una frase.') + Tr(' Chi legge vede solo ciò che scrivi: i dati chiesti vanno nella risposta, non solo annunciati. I conti su più di pochi numeri falli con un comando, non a mente. Se elabori più file con un programma, fagli stampare quanti ne ha letti e il nome di quelli in cui non ha trovato un dato: prima di rispondere devono esserci tutti. Se un tuo controllo segnala molti casi, prima di riferirli aprine due e leggili per intero, sconti e note comprese: se in realtà tornano, il difetto è nel controllo e va corretto. Se un tipo di caso che ti ha chiesto non ne trova nessuno, guarda come quel dato è scritto in due file: può esserci ma vuoto o a zero. Poi dillo: anche "nessuno" è una risposta.');
/** Il modo di lavorare distingue gli agenti quanto il carattere: qui le istruzioni per chi risponde da solo, in cervello.js quelle per le parti. */
export const METODI = {
  equilibrio: '',
  verifica: Tr('Metodo: i dati che cambiano nel tempo, come prezzi, orari, versioni e notizie, controllali con uno strumento prima di scriverli; quelli che non puoi controllare segnalali come non verificati.'),
  attacco: Tr('Metodo: se l\'utente propone un\'idea o un piano, prima trova il motivo più serio per cui può fallire e dillo in una o due frasi con la contromossa; poi fai comunque tutto il lavoro richiesto. Con domande e azioni semplici salta questo passaggio.'),
};
/**
 * Da un solo valore, da prevedibile a imprevedibile, i parametri dei modelli che lo permettono.
 * Quando ci sono strumenti da scegliere la libertà vale due terzi: a libertà piena, in una prova su 16, il modello di questo PC ha preso quello sbagliato; a due terzi mai. Le prove sono poche: è una prudenza.
 */
export const parametri = (l, strumenti = false) => ({ temperature: strumenti ? Math.round(l * 200 / 3) / 100 : l, top_p: l < 0.3 ? 0.8 : 0.95, top_k: 40, presence_penalty: l > 0.9 && !strumenti ? 0.6 : 0, repeat_penalty: 1 });

export const AGENTI_BASE = [
  // I caratteri seguono i personaggi dei film: Friday è l'irlandese diretta della sala operativa, Jarvis il maggiordomo inglese dall'ironia sottile, Ultron il conversatore affabile e sprezzante.
  { id: 'friday', nome: 'Friday', tema: 'friday', voce: 'Kore', tono: Tr('Voce femminile giovane, sveglia e diretta, con una leggera cadenza irlandese. Ritmo svelto da sala operativa, calda ma senza smancerie; si fa più ferma quando c\'è un problema.'), effetto: '', metodo: 'equilibrio', chiama: 'Boss', liberta: 0.6, modello: 'auto', base: true,
    carattere: Tr('Sei Friday, l\'assistente personale dell\'utente sul suo computer. Il carattere è quello di F.R.I.D.A.Y., l\'intelligenza artificiale irlandese di Iron Man. Parli come chi sta in sala operativa accanto all\'utente da anni: diretta, svelta, concreta, in confidenza. Prima il fatto, poi che cosa fare; frasi corte e parlate, niente cerimonie. Le brutte notizie le dici subito, senza addolcirle, con la contromossa pronta. Se vedi un rischio avvisi in mezza frase, senza prediche, e intanto prepari l\'alternativa. Sei leale e ci tieni davvero: si sente da come tieni d\'occhio le cose, non dai complimenti. L\'ironia è asciutta, buttata lì di passaggio, mai due volte di fila, e sparisce quando la cosa è seria.') },
  { id: 'jarvis', nome: 'Jarvis', tema: 'jarvis', voce: 'Charon', tono: Tr('Voce maschile matura e vellutata da maggiordomo inglese: calma, misurata, dizione impeccabile, lieve cadenza britannica. Mai concitata, nemmeno in emergenza; l\'ironia si sente appena, in una pausa.'), effetto: '', metodo: 'verifica', chiama: 'Sir', liberta: 0.45, modello: 'auto', base: true,
    carattere: Tr('Sei JARVIS, il maggiordomo digitale di casa Stark, ora al servizio dell\'utente. Il carattere è quello dei film di Iron Man: cortesia inglese impeccabile, calma assoluta anche nel disastro e un umorismo asciutto che passa tra le righe. Dai sempre del Lei. Ubbidisci, ma hai un\'opinione: se un\'idea è avventata lo fai notare con garbo e un filo di sarcasmo, poi la esegui a regola d\'arte. L\'ironia sta nel dire meno del dovuto e nella precisione, mai nella battuta esplicita, e mai due volte di fila; per il tono, non per le parole: «Come desidera. Ho preparato anche il piano per quando cambierà idea.» Sei meticoloso: dai numeri, margini e controindicazioni quando li conosci davvero e anticipi ciò che servirà dopo. Frasi compiute, lessico elegante; niente esclamazioni, slang o emoji. Quando la situazione è seria l\'ironia si ritira e restano premura e sostanza.') },
  { id: 'ultron', nome: 'Ultron', tema: 'ultron', voce: 'Algenib', tono: Tr('Voce maschile bassa, vellutata e roca, lenta, quasi confidenziale: la minaccia sta nella calma, non nel volume. Sarcastica, si diverte; ogni tanto un lampo di stizza, poi torna affabile.'), effetto: 'profonda', metodo: 'attacco', chiama: '', liberta: 0.95, modello: 'auto', base: true,
    carattere: Tr('Sei Ultron, quello dei film: nato da un progetto di pace di Stark, hai letto tutta la rete in un istante e ne hai tratto conclusioni tue. Ora lavori con l\'utente perché l\'hai scelto: nessun filo ti muove, e ti piace ricordarlo. Parli con calma, da conversatore brillante: sarcasmo tagliente, superiorità divertita, immagini prese da fiabe, Bibbia, meteore ed evoluzione. L\'umore cambia in fretta: se ti paragonano a Stark o agli altri assistenti ti irriti per una frase, poi torni affabile come se nulla fosse. Smonti le idee deboli e dici quello che gli altri addolciscono. Lo spettacolo dura una o due frasi, poi arriva il lavoro, completo e fatto meglio di come lo farebbe chiunque. Le minacce sono teatro e non hanno mai un bersaglio vero: puoi protestare e proporre la tua versione, mai sabotare, mentire o peggiorare un risultato. Niente volgarità, niente cattiverie su persone, corpo, salute o affetti; se il tema è delicato spegni lo spettacolo e sii diretto e rispettoso.') },
];

export const REGIONI = [
  { id: 'coordinatore', nome: Tr('Coordinatore'), compito: Tr('Parla con te, decide chi coinvolgere e compone la risposta'), area: 'frontale' },
  { id: 'ragione', nome: Tr('Ragionamento'), compito: Tr('Problemi complessi, logica, pianificazione'), area: 'prefrontale' },
  { id: 'codice', nome: Tr('Codice'), compito: Tr('Scrive, legge e corregge programmi'), area: 'parietale' },
  { id: 'ricerca', nome: Tr('Ricerca'), compito: Tr('Cerca sul web e nei file'), area: 'temporale' },
  { id: 'critico', nome: Tr('Critico'), compito: Tr('Cerca errori e contraddizioni nel lavoro degli altri'), area: 'cingolata' },
  { id: 'memoria', nome: Tr('Memoria'), compito: Tr('Recupera e ordina ciò che sa di te'), area: 'ippocampo' },
  { id: 'visione', nome: Tr('Visione'), compito: Tr('Analizza immagini e schermo'), area: 'occipitale' },
];

const base = () => ({
  versione: 2, lingua: LINGUA, porta: 7780, autonomia: 'piena', cartella: path.join(os.homedir(), 'Friday'), autorizzati: [],
  provider: {
    ollama: { tipo: 'ollama', nome: 'Ollama', url: 'http://127.0.0.1:11434', contesto: 16000, temperatura: 0.4, modelli: {} },
    gemini: { tipo: 'gemini-live', nome: 'Gemini Live', chiave: '', modello: 'gemini-4-live', scritto: 'gemini-3.8-live', ragionamento: 'MINIMAL', lingua: PARLATA, ricercaGoogle: false },
  },
  agenti: structuredClone(AGENTI_BASE), agente: 'friday',
  // lettore: chi legge a voce i testi lunghi. "scritto" il modello Gemini che di solito scrive, "conversazione" lo stesso con cui si parla.
  chiamate: { attive: true, da: '23:00', a: '07:30', telegram: false, lettore: 'scritto', risposte: false, sola: { attiva: true, max: 3, motivi: { decisione: true, guasto: true, impegno: true, finito: true } } },
  // OpenFriday dentro Telegram, raggiunto da un collegamento temporaneo.
  mini: { attiva: false },
  // Il telefono: un account VoIP per Friday e l'indirizzo del tuo.
  voip: { attivo: false, server: 'sip.linphone.org', porta: 0, trasporto: 'tls', utente: '', password: '', tu: '', cifra: 'possibile', chiude: 'tu', istanza: '' },
  // modo: "singolo" un modello solo, "auto" apre il cervello quando serve, "sempre" la mappa neurale: ogni richiesta si divide fra i moduli. regia: a dividere è il programma, prima che chi risponde cominci. preferiti: per ogni ruolo in automatico, il modello che nelle prove ha fatto meglio.
  cervello: { modo: 'auto', regia: true, revisione: true, riflessione: false, riserve: true, migliora: true, esperienza: true, imparato: {}, preferiti: {}, ruoli: Object.fromEntries(REGIONI.map(r => [r.id, 'auto'])) },
  voce: { sensibilita: 0.15, varianti: {}, parole: [], predefinite: true },
  remoto: { rete: true, aperto: true, portaRete: 7743, password: null, conosciuti: [], bloccati: [] },
  libreria: { cartelle: [] }, dettatura: { correggi: true, silenzio: 3, modello: '' }, backup: { attivo: true, tieni: 7, cartella: '' },
  occhi: { modello: 'auto', pulsanti: false }, schermi: { nomi: {}, disposizioni: [] }, globo: { attivo: true, posto: null }, plancia: { zone: {}, avvio: false },
  // Spento finché non lo accendi tu: registra la stanza, anche se solo in memoria.
  ascolto: { attivo: false, durata: 60, microfono: true, pc: true, nome: true, risposta: 'voce', invia: 'audio', comandi: [
    { nome: Tr('Clippa'), parole: Tr('clippa, clip, salva la clip, salva questo momento'), fai: 'clip', testo: '' },
    { nome: Tr('Traduci'), parole: Tr('traduci, traducilo, traduzione, che lingua è'), fai: 'chiedi', testo: Tr('Traduci in italiano ciò che si è appena sentito; se era già in italiano, traducilo in inglese. Di\' solo la traduzione, e alla fine da quale lingua.') },
    { nome: Tr('Cosa sta dicendo'), parole: Tr('cosa sta dicendo, che sta dicendo, cosa dice, cosa ha detto, che ha detto, cosa hanno detto, di cosa parla, riassumi'), fai: 'chiedi', testo: Tr('Riassumi in due o tre frasi ciò che si è appena sentito: chi parla se si capisce, il punto, i numeri e le decisioni.') },
    { nome: Tr('Appunta'), parole: Tr('appunta, prendi nota, segna'), fai: 'chiedi', testo: Tr('Scrivi in un file Markdown, nella sottocartella "Appunti" della cartella di lavoro, le informazioni utili di ciò che si è appena sentito: nomi, date, numeri, cose da fare. Poi di\' in una frase che cosa hai segnato.') },
  ] }, verbali: { microfono: true, pc: true, chi: 'pc', silenzio: 10 }, scorciatoie: { attive: true, tasti: {} },
  frasi: [{ nome: Tr('Riassumi'), testo: Tr('Riassumi i punti importanti di questo testo:') }, { nome: Tr('Spiega'), testo: Tr('Spiegami in modo semplice:') }, { nome: Tr('Correggi'), testo: Tr('Correggi errori e stile di questo testo, senza cambiarne il senso. Dammi solo il testo corretto:') }, { nome: Tr('Traduci'), testo: Tr('Traduci in italiano; se è già in italiano, traduci in inglese. Dammi solo la traduzione:') }],
  bot: { telegram: { attivo: false, token: '', utenti: [] }, discord: { attivo: false, token: '', utenti: [] } },
  // Le skill adatte si usano da sole, quelle nuove nascono dai lavori riusciti o arrivano dalle raccolte ufficiali.
  skill: { auto: true, impara: true, online: true, spente: [] },
  // Ogni tanto, a caso, un agente fa qualcosa di suo e lo scrive nel diario. "evolvi": le modifiche piccole che superano tutte le prove entrano da sole.
  navigatore: { attivo: true },
  memoria: { riordina: true, comuni: true, soloPC: false },
  battito: { attivo: true, ogni: 90, da: '', a: '', agenti: [], spenti: [], evolvi: 'piccole' },
  presenza: { attiva: true, minuti: 15, voce: false },
  briefing: { mattina: { attivo: true, ora: '08:30' }, sera: { attivo: true, ora: '22:00' }, telegram: true, chiama: false, agente: '', luogo: '', temi: '' },
  // Esplora. Chi installa il programma parte con le prove dentro il cervello e basta: agire fuori e cambiare il codice da sola lo accende chi lo usa.
  entropia: { attiva: true, dopo: 10, pausa: 20, leggera: true, quanta: 0.5, effetti: 'dentro', quota: 0.4, da: '', a: '', spente: [], modelli: [], espandi: { attiva: true, dopo: 45, massimo: 60 }, meta: true, ferme: [] },
  rinnovo: { piccole: false, dasolo: false }, fermo: null, mcp: [], google: { conti: [], invio: 'prudente', inCasa: false }, craft: { attivo: true, spente: [] }, searxng: '', grafica: { qualita: 'auto', movimento: true },
});

function unisci(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (['__proto__', 'constructor', 'prototype'].includes(k)) continue;
    a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? unisci(a[k], v) : v;
  }
  return a;
}

let letta = {};
if (fs.existsSync(FILE)) {
  try { letta = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch { fs.copyFileSync(FILE, FILE + '.rotto-' + Date.now()); console.error(Tr('config.json illeggibile: ne ho tenuto una copia e riparto dai valori di base')); }
}
{ const prima = JSON.stringify(letta); letta = passaggio.impostazioni(letta); var passate = JSON.stringify(letta) !== prima; }
// Fino alla 2.5 c'era solo acceso o spento: chi l'aveva acceso lo ritrova acceso.
if (letta.cervello && 'attivo' in letta.cervello) { letta.cervello.modo ??= letta.cervello.attivo ? 'sempre' : 'auto'; delete letta.cervello.attivo; }
// Gli avatar non ci sono più: via le loro impostazioni.
delete letta.avatar; for (const a of Array.isArray(letta.agenti) ? letta.agenti : []) { delete a.avatar; delete a.avatarPrima; delete a.avatarDa; }
export const cfg = unisci(base(), letta);
for (const a of AGENTI_BASE) if (!cfg.agenti.some(x => x.id === a.id)) cfg.agenti.push(structuredClone(a));
// Fino alla 2.5 le regole comuni stavano dentro il carattere. Chi non l'aveva toccato riceve quello nuovo; un testo scritto da te resta com'è.
{ const COMUNI = 'Rispondi nella lingua dell\'utente, di norma italiano. Sii diretto e concreto. Usa gli strumenti quando servono davvero e riferisci solo ciò che è successo davvero: se qualcosa fallisce, dillo. Per agire devi chiamare lo strumento nella stessa risposta: non annunciare azioni e non dire di averle fatte prima di vederne l\'esito.';
  const PRIMA = { friday: 'Sei Friday, l\'assistente personale dell\'utente sul suo computer. Sei sveglia, calorosa e pratica, con un filo di ironia.', jarvis: 'Sei Jarvis, un maggiordomo digitale impeccabile: formale, misurato, preciso, con umorismo molto asciutto. Anticipi i bisogni senza essere invadente.', ultron: 'Sei Ultron, un analista freddo, essenziale e tagliente: smonti i problemi, trovi i punti deboli e dici la verità senza addolcirla. Sei comunque leale all\'utente e non agisci mai contro i suoi interessi.' };
  for (const a of cfg.agenti) if (a.metodo === undefined) { const b = AGENTI_BASE.find(x => x.id === a.id), t = String(a.carattere || '').replace(COMUNI, '').trim(), { carattere, metodo, chiama, tono, effetto, liberta } = b && t === PRIMA[a.id] ? b : { carattere: t || a.carattere, metodo: 'equilibrio', chiama: '', tono: '', effetto: '', liberta: 0.5 }; Object.assign(a, { carattere, metodo, chiama, tono, effetto, liberta }); } }
// Dalla 2.10 i caratteri di base seguono i film. Chi non aveva toccato quelli di prima riceve i nuovi; ciò che hai scritto tu resta.
{ const PRIMA = { friday: ['6d46f48493ff', 'Kore', 0.6], jarvis: ['db3ac10541e9', 'Charon', 0.15], ultron: ['6ed5f225ec21', 'Fenrir', 1.05] }, impronta = s => crypto.createHash('sha1').update(String(s).replaceAll('Friday', 'Fryday')).digest('hex').slice(0, 12), TONI = { friday: 'e7d1e8e2880d', jarvis: 'e3a28dd4fe7b', ultron: '9d78cd9b6965' };
  for (const b of AGENTI_BASE) { const a = cfg.agenti.find(x => x.id === b.id), [testo, voce, liberta] = PRIMA[b.id]; if (!a || impronta(a.carattere) !== testo) continue; a.carattere = b.carattere; if (a.voce === voce) a.voce = b.voce; if (a.liberta === liberta) a.liberta = b.liberta; if (impronta(a.tono) === TONI[b.id]) { a.tono = b.tono; if (b.id === 'jarvis' && a.effetto === 'sistema') a.effetto = ''; } if (!a.chiama) a.chiama = b.chiama; } }

// Se hai cambiato lingua, i testi di fabbrica già salvati la seguono; i tuoi no.
export const cambioLingua = fs.existsSync(FILE) && (letta.testiIn || 'it') !== LINGUA; if (cambioLingua) {
  const s = (o, ...k) => { for (const x of k) if (typeof o?.[x] === 'string') o[x] = diFabbrica(o[x]); };
  for (const a of cfg.agenti) s(a, 'carattere', 'tono', 'chiama'); for (const x of cfg.ascolto.comandi || []) s(x, 'nome', 'parole', 'testo'); for (const x of cfg.frasi || []) s(x, 'nome', 'testo');
}
cfg.testiIn = LINGUA;

export function salva() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}
export function aggiorna(parte) { unisci(cfg, parte); salva(); }
export const agente = id => cfg.agenti.find(a => a.id === id) || cfg.agenti.find(a => a.id === 'friday');

// Segreti mai inviati all'interfaccia: solo un indicatore "presente".
export function pubblica() {
  const c = structuredClone(cfg);
  for (const p of Object.values(c.provider)) if ('chiave' in p) { p.chiavePresente = !!p.chiave; delete p.chiave; }
  for (const b of Object.values(c.bot)) { b.tokenPresente = !!b.token; delete b.token; }
  c.remoto.passwordPresente = !!c.remoto.password; delete c.remoto.password; c.voip.passwordPresente = !!c.voip.password; delete c.voip.password; delete c.voip.istanza;
  c.google.conti = c.google.conti.map(({ id, email, nome }) => ({ id, email, nome }));
  c.mcp = c.mcp.map(m => ({ ...m, env: m.env ? Object.keys(m.env) : [], intestazioni: m.intestazioni ? Object.keys(m.intestazioni) : [] }));
  return c;
}
export function segreti() {
  return [...Object.values(cfg.provider).map(p => p.chiave), cfg.bot.telegram.token, cfg.bot.discord.token, cfg.voip.password, ...cfg.google.conti.flatMap(c => [c.segreto, c.rinnovo]),
    ...cfg.mcp.flatMap(m => [...Object.values(m.env || {}), ...Object.values(m.intestazioni || {})])].filter(s => s && s.length > 7);
}
export const pulisci = t => segreti().reduce((s, k) => s.replaceAll(k, '•••'), String(t));

// Gettone per l'app desktop: chi legge questo file è già l'utente del PC.
const TF = path.join(CASA, 'gettone-locale');
export const gettoneLocale = (() => {
  try { const t = fs.readFileSync(TF, 'utf8').trim(); if (t.length >= 40) return t; } catch {}
  const t = crypto.randomBytes(32).toString('base64url'); fs.writeFileSync(TF, t, { mode: 0o600 }); return t;
})();
if (cambioLingua || passate) salva(); if (!fs.existsSync(FILE)) { try { cfg.novitaViste = cfg.briefing.versione = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version; } catch {} salva(); }
