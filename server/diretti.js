// Ordini che riguardano il programma e hanno un solo significato: si eseguono subito e per davvero, senza sperare che un modello scelga lo strumento giusto.
import { Tr, LOC } from './lingua.js';
import { cfg } from './config.js';
import { mano, regole } from './conosci.js';
import { db } from './db.js'; const p = s => db.prepare(s);
import * as ag from './agenda.js'; import * as li from './liste.js'; import * as iniziativa from './iniziativa.js';
import { orario, leggiTempo, durata, aParole, DURATA } from './tempo.js';
const piatto = t => String(t || '').normalize('NFC').trim().replace(/^(ok|okay|allora|senti|ehi|hey|ah|e|poi|ora|adesso|bene)[, ]+/iu, '').replace(/[\s.!]+$/u, '').replace(/[, ]+(per favore|grazie|adesso|ora|subito|da ora in poi|d'ora in poi|da adesso|da oggi)$/iu, '').trim();
/** Dopo "chiamami" viene un nome solo se non è un'ora, un luogo, un modo o una cosa da chiamare. */
const NON_NOMI = /^(subito|adesso|ora|dopo|poi|domani|stasera|stamattina|stanotte|oggi|presto|pure|quando|appena|se|tra|fra|alle|all|al|allo|alla|a|sul|sulla|su|in|un|una|uno|il|la|lo|i|gli|le|l|per|con|via|da|qui|più|prima|entro|verso|e|ma|perché|spesso|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|mamma|papà|taxi|aiuto)$/iu;
/** I colori detti a parole: prima le tavolozze già pronte, poi gli accenti che non ne hanno una. */
const COLORI = { verde: 'smeraldo', smeraldo: 'smeraldo', viola: 'viola', arancione: 'rame', arancio: 'rame', rame: 'rame', bianca: 'ghiaccio', bianco: 'ghiaccio', ghiaccio: 'ghiaccio', blu: 'friday', azzurra: 'friday', azzurro: 'friday', oro: 'jarvis', dorata: 'jarvis', gialla: 'jarvis', giallo: 'jarvis', rossa: 'ultron', rosso: 'ultron', rosa: '#ff7ac0', fucsia: '#ff4fb0', turchese: '#2fd3d6', celeste: '#7cc8ff', lime: '#b4e63c', magenta: '#ff4fd8' };
/** "Anzi, spostalo alle 16", subito dopo un promemoria: c'è una sola cosa che può voler dire. Restituisce la nuova regola, 'togli', oppure null. */
export function ritocco(frase, x, ora = new Date()) {
  const t = String(frase).trim().toLowerCase().replace(/[.!]+$/, ''); if (!x || t.length > 80 || /\?/.test(t)) return null;
  if (new RegExp(`^(?:(?:no|anzi|ok|lascia perdere|ripensandoci|ho cambiato idea|allora)[, ]+)*(?:togli|cancella|elimina|annulla|rimuovi)(?:l[oa]|mel[oa])(?: (?:pure|dall'agenda|per favore))?$`).test(t)) return 'togli';
  if (!new RegExp(`^(?:(?:no|anzi|ok|ripensandoci|allora|scusa)[, ]+)*(?:(?:sposta|anticipa|posticipa|rimanda|metti|fai|cambia)(?:l[oa]|mel[oa]| l'ora)|fall[oa]|facciamo|meglio)(?!\\p{L})|^(?:no|anzi)[, ]+(?:alle|a mezzogiorno|domani|dopodomani|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)`, 'u').test(t)) return null;
  const r = x.regola, hm = orario(t), l = leggiTempo(t, ora);
  if (r.tipo === 'giorni') return hm && !/(ogni|tutt[ie]|domani|dopodomani|\p{L}+dì|sabato|domenica)/u.test(t) ? { ...r, ora: hm } : null;
  if (r.tipo !== 'una') return null; const era = new Date(r.quando); let m;
  if ((m = t.match(/(?:di )?(mezz'ora|un'ora|un quarto d'ora|(\d{1,2}) (minuti|ore))(?: (prima|dopo|avanti|indietro|più tardi|più presto))?$/)) && (m[4] || /^\S*\s*(?:anticipa|posticipa|rimanda)/.test(t))) { const n = m[1] === "mezz'ora" ? 30 : m[1] === "un'ora" ? 60 : m[2] ? +m[2] * (m[3] === 'ore' ? 60 : 1) : 15, q = r.quando + (/prima|indietro|presto/.test(m[4] || '') || /anticipa/.test(t) ? -1 : 1) * n * 60000; return q > +ora ? { tipo: 'una', quando: q } : null; }
  const giorno = /(oggi|stasera|domani|dopodomani|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica|fra|tra|\d{1,2} \p{L}{5,}|\/)/u.test(t); if (!hm && !(giorno && l?.data)) return null;
  const d = giorno && l?.data ? new Date(l.data.slice(0, 10) + 'T00:00') : new Date(era); let [h, min] = hm ? hm.split(':').map(Number) : [era.getHours(), era.getMinutes()]; if (hm && h < 8 && era.getHours() >= 12) h += 12; d.setHours(h, min, 0, 0); return +d > +ora ? { tipo: 'una', quando: +d } : null;
}
/** "Quando torno al PC ricordami di mandare la mail", in un ordine o nell'altro. */
const TORNO = "(?:quando|appena|non appena|la prossima volta che) (?:torno|rientro|ritorno|sono tornat[oa]|sblocco)(?: (?:qui|al (?:pc|computer)|davanti al (?:pc|computer)|lo schermo|alla scrivania))?", DI = "(?:ricordami|avvisami|avvertimi|ricorda)(?: (?:di|che|del|della|dello|dei|delle))?";
export function alRitorno(t) { t = String(t || '').trim().replace(/[.!\s]+$/, ''); if (t.length > 200 || /[?\n]/.test(t)) return ''; let m = t.match(new RegExp(`^${TORNO},? ${DI} (.{3,140})$`, 'iu')) || t.match(new RegExp(`^${DI} (.{3,140}?),? ${TORNO}$`, 'iu')); return m ? m[1].trim() : ''; }
/** Un timer non può essere solo annunciato: lo mette il programma, e chi chiede quanto manca ha il conto vero. */
const senza = t => t.replace(/^(?:(?:di|da|a|per|della?|dell'|del|dei|delle|dello|al|alla|il|la|lo|le|i|gli|l'|un|una|su|con|fra|tra|e|,)(?:\s+|(?<=')))+/iu, '').replace(/[\s,]+(?:di|da|a|per|della?|del|dei|al|alla|su|con|fra|tra|e)$/iu, '').trim();
const pulita = frase => { const t = String(frase || '').normalize('NFC').replace(/[’`]/g, "'").trim().replace(/[\s.!?]+$/u, '').replace(/^(?:(?:ok|okay|allora|senti|ehi|hey|e|poi|per favore|grazie|puoi|potresti)[, ]+)+/iu, '').replace(/[, ]+(?:per favore|grazie)$/iu, ''), nome = cfg.agenti.find(a => t.toLowerCase().startsWith(a.nome.toLowerCase() + ',')); return /\n/.test(t) ? '' : nome ? pulita(t.slice(nome.nome.length + 1)) : t; };
/** Fermare tutto, ripartire, esplorare o smettere: chi lo dice vuole che succeda, non che un modello lo interpreti. "Riparti" è un ordine solo quando è tutto fermo. */
const ESPL = "(?:esplora|(?:la )?modalità esplora|l'esplorazione|l'entropia)";
export function capisciFermo(frase) {
  const t = pulita(frase); if (!t || t.length > 60) return null;
  if (/^(?:ferma|fermati con|arresta|interrompi|stop a|fermo) (?:tutto(?: quanto| subito| quello che (?:fai|stai facendo))?|ogni cosa)$/iu.test(t)) return { fa: 'arresto', si: true };
  if (cfg.fermo && /^(?:riparti(?:re)?|ricomincia(?:re)?|riprend(?:i|ere)|fai ripartire tutto|riattiva tutto|rimettiti in moto)(?: pure| tutto| con tutto)*$/iu.test(t)) return { fa: 'arresto', si: false };
  if (/^(?:esplora|(?:comincia|inizia|vai|mettiti|torna) a(?:d)? esplorare|prova qualcosa di nuovo)(?: (?:un po'|adesso|ora|subito|pure|per conto tuo|da sol[oa]))*$/iu.test(t)) return { fa: 'esplora', che: 'adesso' };
  if (new RegExp(`^(?:smetti(?:la)? di esplorare|basta esplorare|(?:ferma|interrompi) ${ESPL})$`, 'iu').test(t)) return { fa: 'esplora', che: 'basta' };
  const m = t.match(new RegExp(`^(spegni|disattiva|accendi|attiva|riaccendi|riattiva) ${ESPL}$`, 'iu')); return m ? { fa: 'esplora', che: /^(?:spegni|disattiva)/iu.test(m[1]) ? 'spegni' : 'accendi' } : null;
}
/** Timer, liste e fermo valgono ovunque, anche da Telegram. */
export function ovunque(frase, prima) { const fermo = capisciFermo(frase); if (fermo) return fermo; const perche = iniziativa.capisci(frase); if (perche) return { fa: 'nonchiamare', perche }; const t = pulita(frase); return capisciTimer(frase, prima) || (t && t.length <= 200 ? li.capisci(t, prima) : null); }
export function capisciTimer(frase, prima, l = ag.timer()) {
  const t = pulita(frase); if (!t || t.length > 90) return null;
  const quale = n => { n = senza(String(n || '').replace(/(?<!\p{L})timer(?!\p{L})/giu, ' ').replace(/\s+/g, ' ').trim()).toLowerCase(); return n ? l.filter(x => x.titolo.toLowerCase().includes(n)) : l; }; let m;
  if (l.length) {
    if ((m = t.match(/^(?:quanto|quanto tempo|quanti minuti) manca(?:no)?(?: ancora)?(?: (.{2,40}))?$/iu))) { const q = quale(m[1]); return q.length ? { fa: 'timer', che: 'quanto', id: q.map(x => x.id) } : null; }
    if ((m = t.match(/^(?:annulla|annullare|ferma|fermare|stoppa|togli|cancella|elimina|blocca|spegni|interrompi)(?:mi)? (?:(?:il|quel|i|tutti i) )?timer(?: (.{2,40}))?$/iu))) { const q = quale(m[1]); return { fa: 'timer', che: 'togli', id: q.map(x => x.id), tutti: /tutti i|^\S+ i timer/iu.test(t) }; }
    if ((m = t.match(new RegExp(`^(?:aggiungi|aggiungici|metti|mettici|dammi|dagli|altri|altre|ancora|allunga)(?: (?:altri|altre|ancora|il timer|di))* (${DURATA})(?: (?:ancora|in più|di più))?( (?:al|di|sul) timer.*)?$`, 'iu'))) && (m.at(-1) || /timer/i.test(t) || l.some(x => prima?.extra?.agenda?.includes(x.id)))) { const q = quale(m.at(-1)), s = durata(m[1]); if (q.length === 1 && s) return { fa: 'timer', che: 'piu', id: [q[0].id], secondi: s }; }
  }
  m = t.match(/^(?:(?:(?:mi )?(?:metti|mettere|imposta|impostare|fai partire|avvia|avviare|fai|fammi|dammi|punta|crea|attiva|voglio|vorrei|parti con|serve)(?:mi)?) )?(?:(?:un|il|un altro|anche un) )?timer(?!\p{L})[ ,:]*(.+)$/iu); if (!m) return null; const d = m[1].match(new RegExp(DURATA, 'iu')), s = d && durata(d[0]); if (!s || s > 86400) return null;
  const come = (m[1].slice(0, d.index).trim() + ' ' + m[1].slice(d.index + d[0].length).trim()).trim().replace(/^(?:di|da|a)\s+(?=per )|\s+(?:di|da)$/giu, ''), n = /^(?:di|da|a|per|della?|del|con|su|tra|fra|e)$/iu.test(come) ? '' : senza(come); if (n.length > 40 || /(?<!\p{L})(?:quando|se|poi|ogni|appena|dopo|dimmi|avvisami|ricordami|chiamami|telegram|\d+)(?!\p{L})/iu.test(n)) return null; return { fa: 'timer', che: 'metti', secondi: s, nome: n, come: /^per /i.test(come) ? come : n && `(${n})` };
}
export function capisci(frase, prima) {
  { const x = ovunque(frase, prima); if (x) return x; }
  { const c = alRitorno(frase); if (c) return { fa: 'ritorno', cosa: c, che: frase.match(/(?:ricordami|avvisami|avvertimi|ricorda) (di|che|del|della|dello|dei|delle)(?!\p{L})/iu)?.[1]?.toLowerCase() || '' }; const v = piatto(frase).match(/^(non )?(?:salutarmi|salutami|dammi il bentornato|darmi il bentornato)( anche)?( a voce| ad alta voce)?(?: (?:quando|appena|ogni volta che) (?:torno|rientro|ritorno)(?: (?:qui|al (?:pc|computer)))?)$/iu); if (v) return { fa: 'saluto', si: !v[1], voce: !!v[3] }; }
  const x = prima?.extra?.agenda?.length === 1 ? ag.leggi(prima.extra.agenda[0]) : null, nuovo = ritocco(frase, x); if (nuovo) return { fa: 'agenda', id: x.id, nuovo };
  let t = piatto(frase); if (!t || t.length > 90 || /[?\n]/.test(t)) return null; const nome = cfg.agenti.find(a => t.toLowerCase().startsWith(a.nome.toLowerCase() + ',')); if (nome) t = piatto(t.slice(nome.nome.length + 1));
  let m = t.match(/^(?:passa(?:mi)?|cambia(?: agente)?|torna|vai|(?:voglio|vorrei|fammi) (?:parlare|passare)|metti(?:mi)?|usa|attiva)(?: (?:a|ad|in|con|da|su|l'agente|agente))* (\p{L}[\p{L}\p{N}. -]{1,30})$/iu); const a = m && cfg.agenti.find(x => x.nome.toLowerCase() === m[1].trim().toLowerCase()); if (a) return { fa: 'agente', id: a.id };
  if (/^(?:non chiamarmi|smetti di chiamarmi|smettila di chiamarmi)(?: più)?(?: \p{L}+)?$/iu.test(t)) return { fa: 'appellativo', nome: '' };
  m = t.match(/^(?:(?:da oggi|da ora in poi|d'ora in poi|puoi),? )?(?:chiamami|chiamarmi|mi chiami|devi chiamarmi) (?:pure |solo |semplicemente )?["“«]?(\p{L}[\p{L}'’.-]*(?: \p{L}[\p{L}'’.-]*){0,2}?)["”»]?(?:,? (?:invece (?:di|che)|e non(?: più)?|al posto di|non) .{1,40})?$/iu); if (m && !m[1].split(/\s+/).some(p => NON_NOMI.test(p.replace(/['’].*/, "")))) return { fa: 'appellativo', nome: m[1][0].toUpperCase() + m[1].slice(1) };
  if (/^dimentica(?:ti)? tutto$/iu.test(t) || /^(?:dimentica(?:ti)?|cancella|elimina) tutt[oi](?: (?:quello|ciò) che (?:sai|ricordi|hai (?:imparato|memorizzato))(?: (?:di|su(?:l mio conto)?) ?(?:me)?)?| (?:i |i tuoi )?ricordi(?: su di me)?| su di me| di me)$/iu.test(t)) return { fa: 'dimentica' }; if (/^sì,? dimentica tutto$/iu.test(t)) return { fa: 'dimentica', sicuro: true };
  m = t.match(/^(?:metti|imposta|cambia|fai|voglio|colora|rendi|tingi)(?:mi)? (?:l'interfaccia|tutto|i colori|il colore|il tema|la grafica|lo schermo)(?: (?:dell'interfaccia|del programma))?(?: (?:di|in|a|su|al|colore|color|tema))* (\p{L}+)$/iu); if (m && COLORI[m[1].toLowerCase()]) return { fa: 'colore', nome: m[1].toLowerCase(), v: COLORI[m[1].toLowerCase()] };
  return null;
}
const manca = x => aParole(Math.max(0, Math.round((x.prossima - Date.now()) / 1000))), corto = x => { const t = x.titolo.replace(/^Timer: /, ''); return t[0].toUpperCase() + t.slice(1); };
export async function esegui(o, chi, prima, origine) {
  if (o.fa === 'nonchiamare') return iniziativa.basta(o.perche);
  if (o.fa === 'arresto') { const a = await import('./arresto.js'); if (!o.si) { a.riparti(); return Tr('Si riparte: battito, obiettivi, automazioni ed Esplora tornano al lavoro.'); } const n = Math.max(0, a.arresta('chat') - 1); return Tr`Tutto fermo${n ? (n === 1 ? Tr(', un lavoro interrotto') : Tr`, ${n} lavori interrotti`) : ''}. Rispondo ancora a te, ma niente parte più da solo finché non mi dici "riparti".`; }
  if (o.fa === 'esplora') {
    const e = await import('./entropia/motore.js'); if (o.che === 'accendi' || o.che === 'spegni') { e.imposta({ attiva: o.che === 'accendi' }); mano.cambiato?.(); return o.che === 'accendi' ? Tr('Esplora è accesa: quando non mi usi per un po\' provo cose nuove da sola. Che cosa ho provato lo trovi nella scheda Entropia.') : Tr('Esplora è spenta: da sola non provo più niente.'); }
    if (o.che === 'basta') { return e.ferma() ? Tr('Smetto subito.') : Tr('In questo momento non stavo esplorando.'); }
    if (cfg.fermo) return Tr('È tutto fermo: dimmi prima "riparti".'); e.adesso({}).catch(() => {}); return Tr('Parto. Che cosa provo e com\'è andata lo vedi nella scheda Entropia; se mi scrivi, smetto.');
  }
  if (o.fa === 'lista') { const testo = li.fai(o.che, o.nome, o.voci); return { testo, extra: { lista: li.trova(o.nome)?.nome } }; }
  if (o.fa === 'timer') {
    const l = o.id?.map(i => ag.leggi(i)).filter(Boolean) || [];
    if (o.che === 'metti') { const x = ag.salva({ agente: chi.id, tipo: 'promemoria', titolo: o.nome ? 'Timer: ' + o.nome : 'Timer', compito: Tr`Sono passati ${aParole(o.secondi)}.`, regola: { tipo: 'una', quando: Date.now() + o.secondi * 1000, timer: o.secondi }, telegram: origine === 'telegram' }); return { testo: Tr`Timer partito${o.nome ? ' ' + o.come.replace(/^per /, Tr('per ')) : ''}: ${aParole(o.secondi)}, suona alle ${new Date(x.prossima).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit', ...(o.secondi < 300 ? { second: '2-digit' } : {}) })}.`, extra: { agenda: [x.id] } }; }
    if (o.che === 'quanto') return { testo: l.length === 1 ? Tr`Mancano ${manca(l[0])}${corto(l[0]) !== 'Timer' ? ` (${corto(l[0])})` : ''}.` : l.map(x => `${corto(x)}: ${manca(x)}`).join('\n'), extra: { agenda: l.map(x => x.id) } };
    if (o.che === 'piu') { const x = ag.allunga(o.id[0], o.secondi); return { testo: Tr`Aggiunto. Adesso mancano ${manca(x)}.`, extra: { agenda: [x.id] } }; }
    if (!l.length) return Tr`Nessun timer con quel nome. In corso: ${ag.timer().map(x => `${corto(x)}, ${manca(x)}`).join('; ')}.`; if (l.length > 1 && !o.tutti) return Tr`Ce ne sono ${l.length}: ${l.map(x => `${corto(x)}, ${manca(x)}`).join('; ')}. Quale fermo? Per tutti: "annulla tutti i timer".`;
    for (const x of l) ag.elimina(x.id); return l.length > 1 ? Tr`Fermati tutti e ${l.length}.` : Tr`Timer fermato${corto(l[0]) !== 'Timer' ? `: ${corto(l[0])}` : ''}.`;
  }
  const r = regole();
  if (o.fa === 'agenda') {
    const x = ag.leggi(o.id), extra = { agenda: [o.id] }; if (o.nuovo === 'togli') { ag.elimina(o.id); return x.regola.timer ? Tr`Timer fermato${corto(x) !== 'Timer' ? `: ${corto(x)}` : ''}.` : Tr`Tolto dall'agenda: ${x.titolo}.`; }
    const y = ag.salva({ ...x, regola: o.nuovo, attiva: true }); return { testo: Tr`Spostato: ${y.titolo}, ${y.regola.tipo === 'una' ? new Date(y.prossima).toLocaleString(LOC, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : y.descrizione}.`, extra };
  }
  if (o.fa === 'ritorno') { const au = await import('./automazioni.js'), t = o.cosa[0].toUpperCase() + o.cosa.slice(1), x = au.salva({ agente: chi.id, nome: Tr('Quando torni: ') + o.cosa.slice(0, 60), evento: { tipo: 'sblocco', unaVolta: true }, azione: { tipo: 'avviso', testo: t } }); return Tr`Va bene: quando torni al PC ti ricordo ${o.che ? o.che + ' ' : ''}${o.cosa}. Vale una volta sola (automazione n. ${x.id}).`; }
  if (o.fa === 'saluto') { const pr = await import('./presenza.js'); pr.imposta(o.voce ? { voce: o.si, ...(o.si ? { attiva: true } : {}) } : { attiva: o.si }); return o.si ? Tr`Fatto: dopo ${pr.stato().minuti} minuti di assenza ti saluto${pr.stato().voce ? Tr(' anche a voce, tranne nelle ore di silenzio') : ''}.` : o.voce ? Tr('Va bene, niente voce: ti saluto solo per iscritto.') : Tr('Va bene, niente saluti quando torni.'); }
  if (o.fa === 'colore') { mano.salvaAgente({ id: chi.id, ...(o.v[0] === '#' ? { colori: { accento: o.v, metallo: '#cfd2da', fondo: '#121216' } } : { tema: o.v, colori: null }) }); return Tr`Fatto: quando tocca a me l'interfaccia è in ${Tr(o.nome)}. Per tornare com'era o scegliere le sfumature: Ctrl+K → Cambia i colori.`; }
  if (o.fa === 'dimentica') {
    const n = p("SELECT COUNT(*) n FROM memorie WHERE agente=? OR agente='tutti'").get(chi.id).n; if (!n) return Tr('Non ho ricordi su di te: non c\'è niente da cancellare. Le chat restano nell\'elenco finché non le elimini.');
    if (!o.sicuro || !prima?.extra?.dimentica) return { testo: Tr`Ho ${n === 1 ? Tr('un ricordo') : n + Tr(' ricordi')}, compresi quelli in comune con gli altri agenti. Cancellarli non si può annullare. Se ne sei sicuro scrivi **sì, dimentica tutto**. Per toglierne solo qualcuno: Impostazioni → Memoria.`, extra: { dimentica: true } };
    p("DELETE FROM memorie WHERE agente=? OR agente='tutti'").run(chi.id); const resta = p("SELECT COUNT(*) n FROM memorie WHERE agente=? OR agente='tutti'").get(chi.id).n; return resta ? Tr`Ne sono rimasti ${resta}: qualcosa non ha funzionato.` : Tr`Cancellati: ${n === 1 ? Tr('il ricordo') : Tr`tutti i ${n} ricordi`}. Restano le chat, che si eliminano dall'elenco, e ciò che hanno in memoria per conto loro gli altri agenti.`;
  }
  if (o.fa === 'agente') { const a = cfg.agenti.find(x => x.id === o.id); if (cfg.agente === a.id && chi.id === a.id) return Tr`Sono già io, ${a.nome}.`; await r.agente_attivo.metti(a.nome); return Tr`Fatto: da adesso risponde ${a.nome}. Questa chat resta mia, la prossima è sua.`; }
  await r.appellativo.metti(o.nome || 'nessuno', chi.id); return o.nome ? Tr`Va bene, ${o.nome}. L'ho salvato: vale da adesso in ogni chat con me.` : Tr('Va bene, niente appellativi. L\'ho salvato.');
}
