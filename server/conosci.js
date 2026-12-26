// Che cosa sa di sé: il programma in cui vive, il PC su cui gira, che cosa è acceso e la guida d'uso.
import { Tr, LOC, IT } from './lingua.js';
import fs from 'node:fs';
import os from 'node:os';
import { cfg } from './config.js';
import { catalogo, GRUPPI } from './strumenti/index.js';
import { sistema } from './sistema.js';
import * as prov from './providers/index.js';
import { stato as mcpStato } from './mcp.js'; import { indirizzo } from './consegna.js'; import * as esperienza from './esperienza.js';

import { VERSIONE, qui, gb, monitor, elencoMonitor } from './dove.js';

/** Ciò che gli strumenti possono fare al programma senza conoscerne l'interno. */
export const mano = {};
let regolabili = {}; export const registra = r => { regolabili = r; }; export const regole = () => regolabili;
const NOMI = { file: Tr('File e comandi'), web: Tr('Web'), base: Tr('Memoria, skill e PC'), agenda: 'Agenda', libreria: Tr('Libreria'), desktop: 'Desktop', rinnovo: Tr('Il proprio codice'), casa: 'OpenFriday', ascolto: Tr('Ciò che si è appena sentito'), google: 'Google', craft: Tr('App Craft') }, frase = t => String(t || '').split(/(?<=\.)\s/)[0].slice(0, 110);
const modello = r => !r || r === 'auto' ? Tr('automatico') : r;

/** Alla domanda "su che modello giri?" risponde chi sta parlando adesso, non la lista di quelli configurati. */
const chiRisponde = g => { let r = g; while (r?.padre) r = r.padre; const s = r?.scelta?.rif || g?.scelta?.rif; return s ? Tr` In questa risposta stai usando ${s.replace(/^(\w+):/, (_, p) => Tr`${cfg.provider[p]?.nome || { ollama: Tr('Ollama, sul PC'), gemini: 'Gemini', nvidia: 'NVIDIA' }[p] || p}, modello `)}.` : ''; };
const TEMI = {
  async panoramica(_, g) {
    const r = Object.entries(cfg.cervello.ruoli || {}).map(([k, v]) => `${k}: ${modello(v)}`).join(', '), acc = Object.entries(regolabili).filter(([, x]) => x.valori?.includes('acceso')).map(([k, x]) => `${k}: ${Tr(x.leggi())}`).join(', ');
    return Tr`OpenFriday ${VERSIONE}.${chiRisponde(g)} Agenti: ${cfg.agenti.map(a => Tr`${a.nome}${a.id === cfg.agente ? Tr(' (attivo)') : ''}, modello ${modello(a.modello)}`).join('; ')}.\nBrain Mode: ${cfg.cervello.modo}. Ruoli: ${r}.\nAutonomia: ${cfg.autonomia}. Cartella di lavoro: ${cfg.cartella}.\nCompanion sul desktop: ${cfg.globo.attivo ? Tr('acceso') : Tr('spento')}; è il tuo nucleo in piccolo, con un clic apre il popup.${acc ? Tr`\nAcceso o spento: ${acc}.` : ''}\nInterfaccia web. ${indirizzo(g?.origine)}\n${esperienza.racconto()}\nAltri temi: pc, modelli, strumenti, impostazioni, novita, guida.`;
  },
  async pc() {
    const s = await sistema(), g = s.gpu, m = monitor || await import('./schermi.js').then(elencoMonitor).catch(() => ''); return Tr`PC ${os.hostname()}: ${os.cpus()[0]?.model.trim()} (${os.cpus().length} core), ${process.platform} ${os.release()}.\nRAM: ${gb(s.ramUsata)} di ${gb(s.ram)} GB. Disco: ${gb(s.discoLibero)} GB liberi su ${gb(s.disco)}.\n${g ? Tr`Scheda video: ${g.nome}, ${gb(g.vramUsata)} di ${gb(g.vram)} GB usati, ${g.uso}%, ${g.gradi} °C.` : Tr('Nessuna scheda video NVIDIA.')}\nModelli caricati: ${s.modelli.map(x => Tr`${x.nome} (${gb(x.vram)} GB in scheda video su ${gb(x.byte)})`).join(', ') || Tr('nessuno')}.\nMonitor: ${m || Tr('non leggibili adesso')}.`;
  },
  async modelli(_, g) {
    const l = await Promise.all(Object.entries(cfg.provider).map(async ([id, p]) => { try { const x = (await prov.elenco(id)).filter(m => !m.solo); return `${p.nome || id}: ${id === 'ollama' ? x.map(m => `${m.nome} (${gb(m.byte)} GB${m.visione ? Tr(', vede') : ''}${p.modelli?.[m.nome] ? Tr(', valori scelti dall\'utente') : ''})`).join('; ') : Tr`${x.length} modelli${p.modello ? Tr`, in uso ${p.modello}` : ''}`}`; } catch { return Tr`${p.nome || id}: non raggiungibile`; } })); return chiRisponde(g).trim() + '\n' + l.join('\n');
  },
  async strumenti() { const m = catalogo().filter(t => !Object.values(GRUPPI).flat().includes(t)), g = Object.entries(GRUPPI).map(([k, l]) => `${NOMI[k] || k}: ${l.filter(t => t.presente !== false).map(t => `${t.name} — ${frase(t.description)}`).join('\n  ')}`); return `${g.join('\n')}${m.length ? Tr`\nConnettori: ${m.map(t => t.name).slice(0, 60).join(', ')}` : Tr`\nConnettori: ${mcpStato()?.length ? Tr('configurati ma senza strumenti') : Tr('nessuno')}`}`; },
  async impostazioni() { return Object.entries(regolabili).map(([k, x]) => `${k} = ${Tr(x.leggi())} — ${x.che}${x.valori ? Tr` Valori: ${x.valori.map(v => Tr(v)).join(', ')}.` : ''}`).join('\n') + Tr('\nPermessi, chiavi, password e accesso remoto li cambia solo l\'utente, dalle Impostazioni.'); },
  async novita() { return (await import('./novita.js')).racconto(); },
  async guida(cerca) { return guida(cerca || '') || Tr('Nella guida non c\'è niente su questo.'); },
};
/** Le domande su di sé hanno una risposta vera, e un modello piccolo invece di cercarla la inventa: i fatti glieli mette davanti il programma. */
const CHIEDE = [
  [/(?<!\p{L})(?:che or[ae] (?:sono|è|fa|saranno)|ora (?:locale )?(?:di|a|in)) |(?<!\p{L})(?:what time is it|(?:local |the )?time (?:is it )?in) /iu, async (g, a, t) => (await import('./tempo.js')).altrove(t)],
  [/(?<!\p{L})(?:differenz\p{L}+|cosa cambia|cosa vi distingue).{0,40}(?:tra|fra) (?:te|voi|gli agenti|i tre|jarvis|ultron|friday)|(?<!\p{L})(?:differences?|what'?s different).{0,40}between (?:you|the (?:three )?agents|jarvis|ultron|friday)/iu, async (g, a) => Tr`Gli agenti di questo programma sono ${cfg.agenti.length}. Usano gli stessi strumenti e gli stessi modelli; cambiano carattere, metodo, voce, colori, memoria e diario. ${cfg.agenti.map(x => `${x.nome}${x.id === a ? Tr(' (tu)') : ''}: ${x.carattere.split(/(?<=\.)\s/).slice(0, 3).join(' ')} ${{ equilibrio: Tr('Metodo: nessuna mania, equilibrio.'), verifica: Tr('Metodo: verifica i dati che cambiano prima di scriverli.'), attacco: Tr('Metodo: di un\'idea cerca prima il punto debole, poi fa il lavoro.') }[x.metodo] || ''}`).join(' | ')} L'utente sceglie chi risponde in alto, o dicendo "passami" e il nome. Raccontalo in terza persona, in poche righe, con un esempio di quando conviene ciascuno.`],
  [/(?<!\p{L})(?:quando sono (?:tornat|rientrat)|(?:da quanto|quanto) (?:tempo )?(?:sono|ero|mi sono) (?:qui|stat[oa] via|assentat|tornat|al pc)|(?:cos'è|cosa è|che è|che cosa è) successo (?:mentre|quando) (?:ero|non c'ero)|mentre (?:ero via|non c'ero))|(?<!\p{L})(?:when did i (?:get|come) back|how long (?:have i been|was i) (?:here|away|gone|back)|what happened while i was (?:away|out|gone))/iu, async () => (await import('./presenza.js')).racconto()],
  [/(?<!\p{L})(?:indirizzo|link|url|collegamento)\P{L}+(?:(?:web|locale|di|del|della|dell|per|al|alla|la|il|l|aprire|entrare|nella|sulla|tua|tuo|vedere|usare)\P{L}+){0,6}(?:dashboard|plancia|web ?ui|interfaccia|openfriday|telefono|cellulare)(?!\p{L})|(?<!\p{L})come (?:apro|entro|accedo|mi collego|ti apro|si apre).{0,50}(?:dal|col|con il|sul) (?:telefono|cellulare|tablet)|(?<!\p{L})(?:address|link|url)\P{L}+(?:(?:of|for|to|the|your|open|web|my)\P{L}+){0,5}(?:dashboard|web ?ui|interface|openfriday|phone)(?!\p{L})|(?<!\p{L})how (?:do|can) i (?:open|reach|access|connect to).{0,50}(?:from|on) (?:my|the|a) (?:phone|tablet|mobile)/iu, async g => indirizzo(g?.origine)],
  [/(?<!\p{L})(?:cosa|che cosa|qualcosa|quali regole) (?:hai|avete) imparato(?!\p{L}).{0,40}(?:da me|dai (?:tuoi )?errori|dalle (?:mie )?correzioni|sbagliando|finora|su di me)|(?<!\p{L})(?:quali|che) regole (?:hai imparato|segui)|(?<!\p{L})what (?:have you|did you) learn(?:ed|t)? (?:from (?:me|your mistakes|my corrections)|so far|about me)/iu, async () => esperienza.racconto() || Tr('Dalle correzioni dell\'utente non ha ancora ricavato nessuna regola.')],
  [/(?<!\p{L})(cosa c'è di nuovo|che c'è di nuovo|cosa c'è di diverso|novità\s*[?.!]*$|(quali|che|ci sono|qualche) novità(?! (su|di|del|dello|della|dei|degli|delle|sul|sullo|sulla|sui|sugli|sulle|da|dal|dalla|in|nel|nella|per|riguardo)(?!\p{L}))|(cosa|che cosa) hai imparato|nuove funzioni|(cos'è|cosa è|che cosa è) cambiato|(cosa|che cosa) sai fare (di nuovo|di più|adesso|ora))|(?<!\p{L})(?:what'?s new(?! (?:in|with|about|on) )|what (?:can you do now|has changed|did you learn)|any new features)/iu, async () => (await import('./novita.js')).racconto()],
  [/(?<!\p{L})(?:(?:mi[ea]|qualche|quali|che) (?:\p{L}+ )?abitudin|abitudin\p{L}+ (?:hai|da|che))|(?:cosa|che cosa|qualcosa) .{0,30}automatizz|(?<!\p{L})(?:my habits|what habits|habits (?:do|have) (?:i|you))/iu, async () => (await import('./abitudini.js')).racconto()],
  [/(?<!\p{L})((che|quale) (giorno|data)|quant[oiae]|quando (cade|è|sarà))(?!\p{L})|(?<!\p{L})(what (?:day|date)|how (?:many|long)|when is)(?!\p{L})/iu, async (g, a, t) => (await import('./tempo.js')).calendario(t)],
  [/(?<!\p{L})((su )?(quale|che) (modello|ia|intelligenza) (stai|usi|sei|gira|giri|c'è)|che modello sei|con (quale|che) modello)|(?<!\p{L})(?:(?:which|what) (?:ai )?(?:model|ai) (?:are you|do you|is this|am i))/iu, async g => chiRisponde(g).trim()],
  [/(?<!\p{L})(cosa|che cosa) (hai|avete) (fatto|combinato) (stanotte|oggi|ieri|mentre|questa notte|nel frattempo)|(?<!\p{L})what (?:have you been (?:doing|up to)|did you do) (?:last night|tonight|today|yesterday|while|in the meantime)/iu, async (g, a) => { const { dal } = await import('./battito.js'), { lista } = await import('./obiettivi.js'), d = dal(Date.now() - 16 * 36e5), n = i => cfg.agenti.find(x => x.id === i)?.nome || i, o = lista().filter(o => o.tappe && Date.now() - (o.ultima?.quando || 0) < 16 * 36e5); return Tr`Nelle ultime 16 ore. ${d.pagine.length ? Tr`Dal diario: ${d.pagine.slice(-6).map(x => Tr`${n(x.agente)}${x.agente === a ? Tr(' (tu)') : ''} alle ${new Date(x.quando).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}, ${x.titolo}: ${x.testo.slice(0, 220)}`).join(' | ')}` : Tr('Il diario è vuoto: nei momenti liberi nessuno ha fatto niente.')}${o.length ? Tr` Obiettivi portati avanti: ${o.map(o => `${o.titolo} (${o.ultima.testo})`).join('; ')}.` : Tr(' Nessun obiettivo portato avanti.')}`; }],
];
export async function fatti(testo, giro, agente) { let t = ''; if (String(testo).length < 200) for (const [r, f] of CHIEDE) if (r.test(testo) && (t = await f(giro, agente, testo).catch(() => ''))) break; return t ? Tr`\n\n[Nota del programma, fatti veri. Rispondi con questi e non aggiungere altro che non sia qui: ${t.slice(0, 3200)}]` : ''; }
export const ARGOMENTI = Object.keys(TEMI);
export async function racconta(tema, cerca, giro) { const f = TEMI[tema]; if (!f) throw new Error(Tr('Temi: ') + ARGOMENTI.join(', ')); return (await f(cerca, giro)).slice(0, 7000); }

const radice = p => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(zioni|zione|menti|mento|are|ere|ire|ato|ata|ati|ate|i|e|o|a)$/, ''), parole = t => (t.match(/[\p{L}\d]{3,}/gu) || []).map(radice).filter(p => p.length > 2 && !/^(com|per|con|del|dell|che|son|una|uno|gli|nell|quell|quest|poss|voglio|friday|openfriday|the|and|for|you|how|what|can|does|with|that|this|are|from|which|want)$/.test(p));
let pezzi;
/** Cerca nella guida (README): restituisce i paragrafi più vicini alla domanda, con il titolo della sezione. */
export function guida(cerca) {
  if (!pezzi) { pezzi = []; let sez = ''; let t = ''; try { t = fs.readFileSync(qui(IT ? 'README.it.md' : 'README.md'), 'utf8'); } catch {} for (const b of t.split(/\n{2,}/)) { const m = b.match(/^#+ (.*)/); if (m) sez = m[1]; const x = b.replace(/^#+ .*\n?/, '').trim(); if (x) pezzi.push({ sez, x, p: new Set(parole(x)), s: new Set(parole(sez)) }); } }
  const q = [...new Set(parole(cerca))]; if (!q.length) return Tr('Sezioni della guida: ') + [...new Set(pezzi.map(p => p.sez))].filter(Boolean).join(', ');
  const peso = w => Math.log(1 + pezzi.length / (1 + pezzi.filter(p => p.p.has(w)).length)), v = pezzi.map(p => ({ p, n: q.reduce((s, w) => s + (p.p.has(w) ? peso(w) : 0) + (p.s.has(w) ? 2 * peso(w) : 0), 0) / Math.sqrt(1 + p.x.length / 1500) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
  return v.map(({ p }) => `[${p.sez}]\n${p.x.slice(0, 1800)}`).join('\n\n');
}
