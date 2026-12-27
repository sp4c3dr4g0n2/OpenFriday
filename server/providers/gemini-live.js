// Gemini Live usato per scrivere. Il modello risponde solo in audio: teniamo la trascrizione e scartiamo l'audio.
// Codice, tabelle ed elenchi verrebbero rovinati dal parlato, quindi passano da uno strumento, "mostra_testo".
import { Tr, PARLATA } from '../lingua.js';
import WebSocket from 'ws';
import { cfg, pulisci } from '../config.js';
import { emetti } from '../bus.js';

const BASE = () => process.env.OPENFRIDAY_GEMINI_WS || 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const REST = 'https://generativelanguage.googleapis.com/v1beta';
// Piano gratuito, misurato il 25/12/2026. In un minuto Google accetta da 300 a 370 kB di testo per modello, poi rifiuta. Conta solo ciò che si manda:
// il contesto di una sessione aperta non si paga di nuovo, mentre rifare la sessione a ogni passo esaurisce il minuto in dieci secondi.
export const LIMITE_TPM = 90_000;
const SESSIONI = 6;                            // aperte insieme, anche ferme e tra modelli diversi: la settima viene rifiutata
const INATTIVITA = 100_000;                    // Google chiude dopo 120 s senza messaggi

export const MOSTRA = {
  name: 'mostra_testo',
  description: Tr('Mostra all\'utente contenuto scritto esatto. OBBLIGATORIO per codice, comandi, tabelle, elenchi lunghi, link, percorsi, formule e testi da copiare. Non leggerlo ad alta voce.'),
  parameters: { type: 'object', properties: { contenuto: { type: 'string', description: Tr('Il testo esatto, in Markdown se il formato è markdown') }, formato: { type: 'string', enum: ['markdown', 'codice'] }, linguaggio: { type: 'string', description: Tr('Solo per codice: python, bash, js...') } }, required: ['contenuto', 'formato'] },
};
// Una parte del cervello non parla con nessuno: il testo passa tutto dallo strumento, esatto e subito, invece che a velocità di voce.
const CONSEGNA = Tr('\n\nNessuno ascolta la tua voce. Quando il lavoro è pronto chiama mostra_testo UNA volta sola, formato "markdown", con dentro il risultato completo: numeri, passaggi, codice, indirizzi delle pagine. Prima usa gli altri strumenti che servono. Non riassumere a voce.');
const ISTRUZIONI = Tr('\n\nStai chattando per iscritto: ciò che dici viene mostrato come testo. Parla in modo naturale e breve. Tutto ciò che va letto o copiato con precisione (codice, comandi, tabelle, elenchi, link, percorsi) passalo a mostra_testo, poi non ripeterlo.');
// 4 Live trascrive a velocità di voce, 15 caratteri al secondo; con lo strumento ne scrive venti volte tanti.
const PER_INTERO = Tr('\n\nStai chattando per iscritto e la tua voce arriva a chi legge una parola alla volta. Se la risposta è più lunga di una frase scrivila tutta con mostra_testo, formato "markdown", completa e nel tuo solito tono, senza dire altro. Una risposta di una frase dilla e basta.');
// Con 4 Live conta l'ultima cosa che legge: senza questo promemoria torna a parlare.
const RICORDA = (m, consegna) => /gemini-3/.test(m) ? null : consegna ? Tr('\n\n[Quando hai finito scrivi tutto con mostra_testo. Non parlare: nessuno sente la voce.]') : Tr('\n\n[Se rispondi con più di una frase scrivi tutto con mostra_testo, non dettarlo.]');
const COMMENTO = 2500;                         // quanto si aspetta, dopo una risposta già scritta, che arrivi un altro pezzo scritto invece di un commento a voce
// Anche 3.8, ogni tanto, legge ad alta voce un documento intero e la chat resta ad aspettare che finisca: dopo questo tempo lo si ferma e glielo si fa scrivere.
const PAZIENZA = +process.env.OPENFRIDAY_DETTA || 25_000;
let dettature = 0;                            // quante volte ha insistito a dettare: dopo due non lo si richiama più, scrive subito l'altro
const BASTA = Tr('[Controllo automatico] Nessuno ti sente: smetti di parlare. Se il lavoro è finito chiama subito mostra_testo con il risultato completo; se ti serve ancora uno strumento, usa quello.');

// Consumo dell'ultimo minuto, per fermarsi prima del limite invece di riceverne l'errore. Google conta ogni modello per conto suo.
// I token che dichiara a fine turno ricontano il contesto a ogni passo, quindi qui si stimano da ciò che parte: tre byte l'uno, mille per immagine.
const consumi = new Map(), esauriti = new Map(), corto = m => m.replace(/^models\//, ''), orafa = m => { const l = consumi.get(corto(m)) || [], t = Date.now() - 60_000; while (l[0]?.t < t) l.shift(); return l.reduce((s, x) => s + x.n, 0); };
const finito = m => esauriti.get(corto(m)) > Date.now(); export const affollato = m => finito(m) || orafa(m) > LIMITE_TPM * 0.75, pieno = m => finito(m) || orafa(m) > LIMITE_TPM * 0.92;
export const usoMinuto = () => ({ usati: Math.min(LIMITE_TPM, Math.max(0, ...[...consumi.keys()].map(m => finito(m) ? LIMITE_TPM : orafa(m)))), limite: LIMITE_TPM });
export const conta = (m, d) => { m = corto(m); const foto = d.includes('"inlineData"') ? [...d.matchAll(/"data":"([A-Za-z0-9+/=]{200,})"/g)].map(x => x[1].length) : [], n = (d.length - foto.reduce((a, b) => a + b, 0)) / 3 + foto.length * 1000; if (!consumi.has(m)) consumi.set(m, []); consumi.get(m).push({ t: Date.now(), n }); };
/** Google ha rifiutato: quel modello si lascia stare finché il suo minuto non si svuota. L'altro intanto è libero. */
export const esaurito = m => { esauriti.set(corto(m), Date.now() + 40_000); if (!consumi.has(corto(m))) consumi.set(corto(m), []); };
const dormi = (ms, s) => new Promise((ok, no) => { if (s?.aborted) return no(s.reason); const via = () => { clearTimeout(t); no(s.reason); }, t = setTimeout(() => { s?.removeEventListener('abort', via); ok(); }, ms); s?.addEventListener('abort', via, { once: true }); });

export function spiega(e, modello) {
  const l = String(e).toLowerCase();
  if (/api.?key|permission|unauthenticated|401|403/.test(l)) return Tr('Chiave Gemini non valida o senza permessi.');
  if (/quota|resource_exhausted|429|rate/.test(l)) return Tr('Limite d\'uso di Gemini raggiunto: riprova tra un minuto.');
  if (/enotfound|eai_again|enetunreach|ehostunreach|econnrefused|etimedout|econnreset|handshake|scaduta/.test(l)) return Tr('Gemini non è raggiungibile: controlla la connessione a Internet.');
  if (/not found|404|is not supported for/.test(l)) return Tr`Il modello ${modello} non è disponibile per questa chiave.`;
  return 'Gemini Live: ' + pulisci(e);
}
export async function elenco(p) {
  if (!p.chiave) return [];
  const r = await fetch(REST + '/models?pageSize=1000', { headers: { 'x-goog-api-key': p.chiave }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(spiega(r.status + ' ' + (await r.text()).slice(0, 200), p.modello));
  return ((await r.json()).models || []).filter(m => m.supportedGenerationMethods?.includes('bidiGenerateContent') && !/translate|transcribe/.test(m.name)).map(m => ({ nome: m.name.replace('models/', ''), strumenti: true, visione: true }));
}

export const nomeSicuro = n => n.replace(/[^\w]/g, '_').slice(0, 64);
export function preparazione(p, modello, { system, tools, voce, voceUmana = false, ripresa, ricerca = p.ricercaGoogle }) {
  const pensa = p.ragionamento && p.ragionamento !== 'MINIMAL';
  const s = {
    model: 'models/' + modello.replace(/^models\//, ''),
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { languageCode: p.lingua || PARLATA, ...(voce ? { voiceConfig: { prebuiltVoiceConfig: { voiceName: voce } } } : {}) } },
    outputAudioTranscription: {}, systemInstruction: { parts: [{ text: system }] },
    contextWindowCompression: { slidingWindow: {} },
  };
  if (/gemini-(4|live)/.test(modello) && pensa) s.generationConfig.thinkingConfig = { thinkingLevel: p.ragionamento };
  if (voceUmana) { s.inputAudioTranscription = {}; s.sessionResumption = ripresa ? { handle: ripresa } : {}; }
  const f = (tools || []).map(t => ({ name: nomeSicuro(t.name), description: t.description, parametersJsonSchema: t.parameters, behavior: pensa || (voceUmana && t.lento) ? 'NON_BLOCKING' : 'BLOCKING' }));
  s.tools = [...(f.length ? [{ functionDeclarations: f }] : []), ...(ricerca ? [{ googleSearch: {} }] : [])];
  if (!s.tools.length) delete s.tools;
  return s;
}
const aperte = new Set();                      // ogni connessione con Google, voce compresa
export async function apri(p, setup, segnale) {
  if (segnale?.aborted) throw segnale.reason; if (!p.chiave) throw new Error(Tr('Manca la chiave di Gemini: aggiungila in Impostazioni → Modelli.'));
  for (let i = 0; aperte.size >= SESSIONI && i < 40; i++) { if (!i) chiudiLibere(); await dormi(i ? 150 : 20, segnale); }
  return new Promise((ok, no) => {
    const ws = new WebSocket(BASE(), { headers: { 'x-goog-api-key': p.chiave }, handshakeTimeout: 15000, maxPayload: 64 << 20 }); aperte.add(ws);
    const via = e => { clearTimeout(t); segnale?.removeEventListener('abort', stop); aperte.delete(ws); ws.terminate(); no(new Error(spiega(e, setup.model))); }, stop = () => via('annullato'), t = setTimeout(() => via(Tr('connessione scaduta')), 20000);
    segnale?.addEventListener('abort', stop, { once: true });
    ws.on('open', () => { const d = JSON.stringify({ setup }); conta(setup.model, d); ws.send(d); });
    ws.on('error', e => via(e.message));
    ws.on('close', (c, m) => via(`${c} ${m}`));
    ws.on('message', d => {
      const j = JSON.parse(d); if (j.error) return via(j.error.message);
      if (!('setupComplete' in j)) return;
      clearTimeout(t); segnale?.removeEventListener('abort', stop); ws.removeAllListeners(); ws.on('error', () => {}); ws.on('close', () => aperte.delete(ws)); ok(ws);
    });
  });
}

/** Fa dire qualcosa e restituisce l'audio (24 kHz, 16 bit, un canale): serve a sentire una voce prima di sceglierla. */
export async function pronuncia(p, { system, testo, voce, segnale, attesa = 30e3 }) {
  const ws = await apri(p, preparazione(p, p.modello, { system, voce, ricerca: false }), segnale), pezzi = []; let t, fine;
  try { return await new Promise((ok, no) => {
    t = setTimeout(() => no(new Error(Tr('La voce non è arrivata in tempo: riprova'))), attesa); segnale?.addEventListener('abort', () => no(segnale.reason), { once: true }); ws.on('close', (c, m) => no(new Error(spiega(`${c} ${m}`, p.modello))));
    ws.on('message', d => { let j; try { j = JSON.parse(d); } catch { return; } if (j.error) return no(new Error(spiega(j.error.message, p.modello))); for (const x of j.serverContent?.modelTurn?.parts || []) if (x.inlineData?.data) pezzi.push(Buffer.from(x.inlineData.data, 'base64')); // L'audio è tutto qui quando ha finito di generarlo: la fine del turno arriva più tardi, dopo il tempo che ci vorrebbe ad ascoltarlo.
      if (j.serverContent?.generationComplete && pezzi.length) fine = setTimeout(() => ok(Buffer.concat(pezzi)), 200); if (j.serverContent?.turnComplete) pezzi.length ? ok(Buffer.concat(pezzi)) : no(new Error(Tr('Non è arrivata nessuna voce: riprova'))); });
    ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: testo }] }], turnComplete: true } }));
  }); } finally { clearTimeout(t); clearTimeout(fine); ws.close(1000); }
}
const sessioni = new Map();                    // chiave di conversazione o di lavoro → sessione ancora aperta
function butta(k, s) { clearTimeout(s?.timer); if (sessioni.get(k) === s) sessioni.delete(k); s?.posto?.(); if (s) s.posto = null; try { s?.ws.close(1000); } catch {} }
export const chiudiTutte = () => { for (const [k, s] of sessioni) butta(k, s); };
/** Le sessioni aperte insieme sono poche: quelle ferme si tengono solo finché c'è posto. Chi aspetta uno strumento non è fermo. */
export const chiudiLibere = (posti = 0) => { const l = [...sessioni].filter(([, s]) => s.libera); for (const [k, s] of l.slice(0, Math.max(0, l.length - posti))) butta(k, s); };
export const aperta = k => sessioni.get(k)?.ws.readyState === 1;
/** Il lavoro è finito: la sua sessione si chiude e il posto torna libero. */
export const lascia = k => { const s = sessioni.get(k); if (s) butta(k, s); };
/** Il posto preso per una parte dura quanto la sua sessione. Falso se non c'è una sessione a cui affidarlo. */
export const affida = (k, posto) => { const s = sessioni.get(k); if (!s) return false; s.posto?.(); s.posto = posto; return true; };

/** Le immagini di uno strumento viaggiano dentro la sua risposta. Mandate a parte interrompevano la frase già cominciata, e a voce il modello non le vedeva e se le inventava. */
export const conFoto = l => l?.length ? { parts: l.map(i => ({ inlineData: { mimeType: i.mime, data: i.data } })) } : {};
const parti = m => [...(m.images || []).map(i => ({ inlineData: { mimeType: i.mime, data: i.data } })), ...(m.content ? [{ text: m.content }] : [])];
// Storia come testo: le chiamate agli strumenti passate si riassumono, così resta valida per ogni versione del modello.
function storia(msgs, soloUtente) {
  const t = [];
  for (const m of msgs) {
    if (m.role === 'tool') t.push({ role: 'user', parts: [{ text: Tr`[risultato di ${m.name}]\n${m.content}` }] });
    else if (m.role === 'assistant') { const s = [m.content, ...(m.toolCalls || []).map(c => Tr`[ho usato ${c.name}]`)].filter(Boolean).join('\n'); if (s) t.push(soloUtente ? { role: 'user', parts: [{ text: Tr('[tua risposta precedente] ') + s }] } : { role: 'model', parts: [{ text: s }] }); }
    else t.push({ role: 'user', parts: parti(m) });
  }
  return t;
}
const blocco = a => a.formato === 'codice' ? `\n\n\`\`\`${(a.linguaggio || '').replace(/[^\w+-]/g, '')}\n${a.contenuto}\n\`\`\`\n\n` : `\n\n${a.contenuto}\n\n`;

// Molte chiavi gratuite non comprendono la ricerca Google: Google rifiuta l'intera sessione. Se succede si continua senza, e per un'ora non si riprova.
let senzaRicercaFino = 0; export const ricercaOra = p => !!p.ricercaGoogle && Date.now() > senzaRicercaFino;
export const rifiutaRicerca = () => { senzaRicercaFino = Date.now() + 36e5; emetti('avviso', { testo: Tr('La tua chiave Gemini non comprende la ricerca Google: continuo con la ricerca web di Friday.') }); };
/** `scrive`: c'è un altro modello che può scrivere al posto di questo, se si mette a dettare. */
export async function chat(p, modello, o) {
  modello ||= p.modello; if (o.segnale?.aborted) throw o.segnale.reason;
  for (let giro = 0; ; giro++) {
    let uscito = false; const ricerca = giro === 0 && ricercaOra(p);
    try { return await unaVolta(p, modello, { ...o, onTesto: t => { uscito = true; o.onTesto?.(t); }, senzaRicerca: !ricerca }); }
    catch (e) {
      if (ricerca && !uscito && !o.segnale?.aborted && /limite d'uso|usage limit/i.test(e.message)) { rifiutaRicerca(); continue; }
      if (o.segnale?.aborted || uscito || e.parla || giro >= 2 || /chiave|limite|disponibile|\bkey\b|limit|available/i.test(e.message)) throw e;
      await dormi(600 * (giro + 1), o.segnale);
    }
  }
}

/** La trascrizione della voce porta con sé segni di servizio, come "<no speech>" e "{pause}": non sono parole. */
export const senzaSegni = t => t.replace(/[ \t]*(?:<(?:no speech|noise|silence|pause|music|laughter)>|\{(?:pause|no speech|silence)\})/gi, '');
/** La trascrizione scioglie ciò che la voce ha unito: "lo ho salvato" è "l'ho salvato". */
export const elidi = t => t.replace(/(?<!\p{L})(l)[oa] (ho|hai|ha|hanno|abbiamo|avete|avevo|aveva|avevi)(?!\p{L})/giu, "$1'$2");
const usoDi = j => ({ ingresso: j.usageMetadata.promptTokenCount || 0, uscita: j.usageMetadata.responseTokenCount || 0, limite: 131072 });
/** La stessa frase detta e scritta: capita quando il modello comincia a parlare, ci ripensa e scrive tutto con mostra_testo. */
const parolette = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) || [];
export function ripete(detto, scritto) { const a = parolette(detto), b = ` ${parolette(scritto).join(' ')} `; if (a.length > 7 && b.startsWith(` ${a.slice(0, 4).join(' ')} `)) return true; /* comincia uguale: è la stessa risposta con altre parole */ if (!a.length) return true; if (a.length < 4) return b.includes(` ${a.join(' ')} `); let n = 0; for (let i = 0; i + 3 <= a.length; i++) if (b.includes(` ${a.slice(i, i + 3).join(' ')} `)) n++; return n / (a.length - 2) >= 0.6; }
async function unaVolta(p, modello, { system, messages, tools = [], sessione, voce, onTesto, onNonFidato, onVita, onAzzera, scrive, consegna, segnale, senzaRicerca }) {
  const tutti = [...tools, MOSTRA], firma = modello + system + tutti.map(t => t.name).join();
  const nomi = new Map(tutti.map(t => [nomeSicuro(t.name), t.name]));
  let s = sessione && sessioni.get(sessione); const ultimo = messages.at(-1), manda = x => { const d = JSON.stringify(x); conta(modello, d); s.ws.send(d); };
  const risultati = []; for (let i = messages.length - 1; messages[i]?.role === 'tool'; i--) risultati.unshift(messages[i]);
  const prec = messages.at(-2)?.role === 'assistant' ? messages.at(-2).content : null;
  const continua = s && s.ws.readyState === 1 && s.firma === firma && (risultati.length ? risultati.every(r => s.attese.has(r.toolCallId)) : s.ultima && prec?.trim().endsWith(s.ultima));
  if (!continua) {
    const posto = s?.posto; if (s) { s.posto = null; butta(sessione, s); } chiudiLibere(aperte.size >= SESSIONI - 1 ? 0 : 2);
    try {
      while (pieno(modello)) { emetti('limite', { provider: 'gemini', usati: orafa(modello), limite: LIMITE_TPM }); await dormi(2500, segnale); }
      s = { ws: await apri(p, preparazione(p, modello, { system: system + (consegna ? CONSEGNA : /gemini-3/.test(modello) ? ISTRUZIONI : PER_INTERO), tools: tutti, voce, ricerca: p.ricercaGoogle && !senzaRicerca }), segnale), firma, attese: new Set(), ultima: null, posto, tardivi: [] };
      // Tra un turno e l'altro: richieste arrivate in ritardo, e la fine dell'audio che Google sta ancora "riproducendo".
      const nuova = s; s.ascolta = d => { let j; try { j = JSON.parse(d); } catch { return; } /* Le parole arrivate mentre lavora uno strumento sono un pezzo della frase, non un avanzo. */ if (j.toolCall || nuova.attese.size && j.serverContent?.outputTranscription?.text) nuova.tardivi.push(d); if (j.goAway) nuova.scade = true; if (j.usageMetadata) nuova.uso = usoDi(j); if (j.serverContent?.turnComplete) nuova.suona = false; };
    } catch (e) { posto?.(); throw e; }
    if (sessione) sessioni.set(sessione, s);
  }
  clearTimeout(s.timer); s.libera = false; s.ws.off('message', s.ascolta);
  const pensa = p.ragionamento && p.ragionamento !== 'MINIMAL', promemoria = RICORDA(modello, consegna), soglia = consegna ? 40 : promemoria ? 120 : Infinity;
  try {
    return await new Promise((ok, no) => {
      let testo = '', inizio = true, uso = s.uso || {}, sveglia, presto, raccolta, commento, generata = false, zittito = 0, parlato = 0, parlaDa = 0, lungo = false, dopo = '', mostrato = '', vuoti = 0;
      // Se l'audio della risposta precedente non è finito, il nuovo messaggio lo interrompe: ciò che arriva fino a quella chiusura non è la risposta.
      let salta = continua && !risultati.length && s.suona; s.suona = false; const chiamate = [], visti = new Set();
      // Una parte si consegna intera: così, se la connessione cade a metà, può ancora continuare un altro modello.
      const scrivi = t => { t = senzaSegni(t); if (inizio) t = t.trimStart(); if (!t) return; inizio = false; testo += t; if (!consegna) onTesto?.(t); };
      const pulizia = () => { clearTimeout(sveglia); clearTimeout(presto); clearTimeout(raccolta); clearTimeout(commento); segnale?.removeEventListener('abort', stop); s.ws.off('message', arriva); s.ws.off('close', cade); s.ws.on('message', s.ascolta); };
      // Ciò che dice dopo aver scritto si tiene solo se aggiunge qualcosa: non la ripetizione, non un "Tutto chiaro."
      const coda = () => { if (dopo && !lungo && !ripete(dopo, mostrato) && !(mostrato.length > 200 && dopo.trim().length < 50 && !/[?\d]/.test(dopo))) scrivi(dopo); dopo = ''; };
      const fine = consegnato => { pulizia(); if (!consegna) coda(); if (consegna && testo.trim()) onTesto?.(testo); s.uso = uso; s.ultima = chiamate.length || consegnato ? null : testo.trim(); ok({ testo: elidi(senzaSegni(testo).trim()), chiamate, uso }); };
      // Il testo è completo prima che finisca l'audio: non c'è motivo di far aspettare chi legge.
      const primaDellAudio = () => { s.suona = true; fine(); };
      const male = e => { pulizia(); no(e instanceof Error ? e : new Error(spiega(e, modello))); };
      const stop = () => male(segnale.reason || new Error('annullato'));
      const batti = () => { clearTimeout(sveglia); sveglia = setTimeout(() => male(Tr('nessuna risposta per 90 secondi')), 90_000); };
      segnale?.addEventListener('abort', stop, { once: true }); batti();
      // Mezza risposta non è una risposta: se la connessione cade prima della fine, si dice.
      const cade = (c, m) => { if (!testo || chiamate.length || consegna && !generata) return male(`${c} ${m}`); if (!generata) scrivi(Tr`\n\n*Risposta interrotta. ${spiega(`${c} ${m}`, modello)} Scrivi "continua" per riprenderla.*`); fine(); };
      const arriva = d => {
        batti(); onVita?.(); let j; try { j = JSON.parse(d); } catch { return; }
        if (j.error) return male(j.error.message);
        if (j.usageMetadata) uso = usoDi(j);
        if (j.goAway) s.scade = true;
        if (j.toolCall?.functionCalls) { clearTimeout(presto); clearTimeout(commento); commento = null; if (dopo) { if (!ripete(dopo, mostrato)) scrivi(dopo); dopo = ''; }
          const altre = [];
          for (const c of j.toolCall.functionCalls) {
            if (visti.has(c.id)) continue; visti.add(c.id);
            if (c.name === MOSTRA.name && !String(c.args?.contenuto || '').trim()) {
              if (++vuoti > 2) return male(new Error(Tr('ha mandato solo testi vuoti'))); manda({ toolResponse: { functionResponses: [{ id: c.id, name: c.name, response: { output: Tr('Non è arrivato niente: "contenuto" era vuoto. Richiama mostra_testo con il testo completo.') } }] } });
            } else if (c.name === MOSTRA.name && consegna) { inizio = true; testo = ''; scrivi(blocco(c.args)); return fine(true); }
            else if (c.name === MOSTRA.name) { const b = blocco(c.args || {}); if (parlato && ripete(testo.slice(-parlato), b)) { const prima = testo.slice(0, -parlato); onAzzera?.(); inizio = true; testo = ''; if (prima.trim()) scrivi(prima); } scrivi(b); mostrato = b; parlato = 0; lungo = !!promemoria && b.length > 400; manda({ toolResponse: { functionResponses: [{ id: c.id, name: c.name, response: { output: Tr('mostrato: se non manca nulla chiudi qui, senza ripetere o annunciare niente') } }] } }); }
            else { altre.push({ id: c.id, name: nomi.get(c.name) || c.name, args: c.args || {} }); s.attese.add(c.id); }
          }
          // 4 Live manda ogni richiesta in un messaggio a sé: rispondere solo alla prima lo lascerebbe ad aspettare le altre.
          if (altre.length) { chiamate.push(...altre); clearTimeout(raccolta); raccolta = setTimeout(() => fine(), /gemini-3/.test(modello) ? 25 : 120); return; }
        }
        const sc = j.serverContent; if (!sc) return;
        if (salta) { if (sc.turnComplete) salta = false; return; }
        if (sc.groundingMetadata?.groundingChunks?.length) onNonFidato?.();
        if (sc.outputTranscription?.text) {
          // Chi detta, dopo aver scritto una risposta lunga la commenta a voce. Si tiene da parte: serve solo se introduce un altro pezzo scritto.
          if (mostrato) { dopo += sc.outputTranscription.text; if (lungo) commento ||= setTimeout(primaDellAudio, COMMENTO); } else { const n = testo.length; scrivi(sc.outputTranscription.text); parlato += testo.length - n; parlaDa ||= Date.now(); }
        }
        // Un richiamo; se insiste a dettare scrive un altro modello, e solo se non c'è lo si lascia finire.
        const eterno = !promemoria && !consegna && parlato > 900 && Date.now() - parlaDa > PAZIENZA;
        if ((parlato > soglia || eterno) && !generata && !chiamate.length && (zittito < 1 || scrive)) {
          if (scrive && (zittito || dettature > 1)) { dettature++; return male(Object.assign(new Error(Tr`${modello} detta invece di scrivere`), { parla: true })); }
          zittito++; salta = inizio = true; testo = ''; parlato = 0; onAzzera?.(); return manda({ clientContent: { turns: [{ role: 'user', parts: [{ text: BASTA }] }], turnComplete: true } });
        }
        if (sc.generationComplete) generata = true;
        // Se dopo la fine arriva altro testo, si aspetta ancora: la trascrizione viaggia per conto suo. Una frase a metà vuol dire che manca il resto.
        if (generata && !pensa && testo && sessione && !sc.turnComplete && (sc.generationComplete || presto && sc.outputTranscription?.text)) { clearTimeout(presto); presto = setTimeout(primaDellAudio, /[.!?…:;)\]|`*»"]\s*$/.test(testo) ? 300 : 2500); }
        // Con il ragionamento in background il modello può parlare più volte: la fine vera è IDLE.
        if (sc.turnComplete && (!pensa || sc.interactionStatus !== 'IN_PROGRESS')) fine();
      };
      s.ws.on('close', cade); s.ws.on('message', arriva);
      if (continua && risultati.length) {
        s.attese.clear();
        manda({ toolResponse: { functionResponses: risultati.map((r, i) => ({ id: r.toolCallId, name: nomeSicuro(r.name), response: { output: r.content + (i === risultati.length - 1 && promemoria || '') }, ...conFoto(r.images) })) } });
        for (const d of s.tardivi.splice(0)) arriva(d);
      } else { const turns = continua ? [{ role: 'user', parts: parti(ultimo) }] : storia(messages, /gemini-live-1/.test(modello)); if (promemoria && turns.at(-1)?.role === 'user') turns.at(-1).parts.push({ text: promemoria.trim() }); manda({ clientContent: { turns, turnComplete: true } }); }
    });
  } catch (e) { butta(sessione, s); throw e; }
  finally {
    if (!sessione || s.scade) butta(sessione, s);
    else if (sessioni.get(sessione) === s) { s.libera = !s.attese.size; s.timer = setTimeout(() => butta(sessione, s), INATTIVITA); s.timer.unref?.(); }
  }
}
