// Una richiesta sola attraversa più app: ogni tappa riceve il file della precedente, si salva, si controlla e si fotografa. Se una si ferma, si riparte da lì.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import path from 'node:path';
import { cfg } from '../config.js'; import { emetti } from '../bus.js'; import { reale, espandi, dentro, valuta } from '../regole.js'; import * as skill from '../skill.js';
import * as craft from '../craft.js'; import * as F from './formati.js'; import * as L from './lavori.js'; import * as modelli from './modelli.js';
const TAPPE = 6, TEMPO = () => +process.env.OPENFRIDAY_CRAFT_TEMPO || 0, vivi = new Set(), nome = a => craft.APP[a]?.[0] || a, vero = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
/** Chi impagina decide dove va un'immagine: a queste app il file si consegna, non lo si appoggia noi in un punto a caso. */
const POSA = new Set(['designcraft', 'wordcraft', 'deckcraft']);
/** Il lavoro si rilegge sempre prima di cambiarlo: intanto un'anteprima può averci scritto. */
const muta = (id, f) => { const l = L.leggi(id); if (!l) throw new Error(Tr('Questo lavoro non c\'è più')); f(l); return L.salva(l); };
const pulito = t => String(t || '').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 60);
const famiglia = x => [F.SUONO, F.VIDEO, F.FOTO, F.PAGINE].findIndex(l => l.includes(x));

/** Dalle tappe chieste a quelle che si possono fare davvero: app accese, formati che combaciano. */
function pianta(tappe) {
  if (!Array.isArray(tappe) || !tappe.length) throw new Error(Tr('Servono le tappe: per ognuna l\'app e che cosa deve fare')); if (tappe.length > TAPPE) throw new Error(Tr`Al massimo ${TAPPE} tappe per lavoro`);
  const l = tappe.map((t, i) => { const app = craft.quale(t.app); if (!F.lavora(app)) throw new Error(Tr`${nome(app)} non può stare in una catena: non produce file da passare`); if (!String(t.compito || '').trim() && !t.passi?.length) throw new Error(Tr`Alla tappa ${i + 1} manca che cosa deve fare`); return { app, compito: String(t.compito || '').trim().slice(0, 3000), esce: String(t.esce || '').trim().toLowerCase(), ...(t.passi?.length ? { fissi: t.passi } : {}), ...(t.apre?.length ? { apre: t.apre } : {}), ...(t.esempio ? { esempio: t.esempio } : {}), stato: 'attesa' }; });
  l.forEach((t, i) => { const x = t.esce && (F.est(t.esce) || t.esce.replace(/^\./, '').replace('jpeg', 'jpg')), dopo = l[i + 1]?.app; t.esce = x || dopo && F.ponte(t.app, dopo) || F.solita(t.app); if (!/^[a-z0-9]{2,12}$/.test(t.esce)) t.esce = F.solita(t.app); if (!F.scrive(t.app, t.esce)) t.scrive = F.uscite(t.app).find(y => famiglia(y) === famiglia(t.esce) && famiglia(y) >= 0) || F.solita(t.app); });
  return l;
}
const doveScrive = (l, n) => { const t = l.tappe[n], ult = n === l.tappe.length - 1; return ult ? path.join(l.cartella, `${pulito(l.titolo) || 'lavoro'}.${t.esce}`) : path.join(l.cartella, 'passaggi', `${n + 1}-${t.app}.${t.esce}`); };
/** I segnaposto dei passi già scritti: chi li ha preparati non sa in quale cartella finiranno. */
const riempi = (x, v) => typeof x === 'string' ? x.replace(/\{(entra|esce|cartella|file\d)\}/g, (m, k) => v[k] ?? m) : Array.isArray(x) ? x.map(y => riempi(y, v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, riempi(y, v)])) : x;
const passo = async (app, passi, o) => { const r = await craft.usa(app, passi, o); if (r.rotto) throw new Error(r.righe.slice(-2).join('\n').slice(0, 1200)); return r; };
/** In una catena si scrive solo nella cartella del lavoro: l'originale e gli altri file non si possono toccare nemmeno per sbaglio. */
export const recinto = cartella => f => { if (!dentro(f, reale(cartella))) throw new Error(Tr`In questo lavoro si scrive solo in ${cartella}`); };
async function esporta(app, o, f) { const b = F.BASE[app]; let doc; if (b.documento) { const r = await passo(app, [b.documento], o); doc = b.documento.leggi(r.righe[0].replace(/^1\. [^:]+: /, '')); } fs.mkdirSync(path.dirname(f), { recursive: true }); await passo(app, b.salva(f, doc), o); const g = F.sano(f); if (g) throw new Error(g); return f; }

/** Il file della tappa prima, in un formato che questa app capisce. Prima lo si chiede a chi l'ha fatto, che ha ancora tutto aperto; poi si converte. */
async function consegna(l, n, f, o) {
  const app = l.tappe[n].app; if (F.legge(app, f) || F.mette(app, f)) return f; const da = l.tappe[n - 1], d = path.join(l.cartella, 'passaggi'), k = `catena:${l.id}:${n - 1}`, x = da && F.ponte(da.app, app); fs.mkdirSync(d, { recursive: true }); let r;
  if (x) try { if (!craft.viva(da.app, k)) { if (!vero(da.nativo)) throw 0; await passo(da.app, F.BASE[da.app].apri(da.nativo), { ...o, conv: k }); } r = await esporta(da.app, { ...o, conv: k }, path.join(d, `${n}-${da.app}-per-${app}.${x}`)); } catch { if (o.segnale?.aborted) throw o.segnale.reason; }
  r ||= await F.converti(f, [...F.BASE[app].legge, ...F.BASE[app].mette], d); muta(l.id, y => { y.tappe[n].convertito = `${F.est(f)} → ${F.est(r)}`; }); return r;
}
/** Chi fa il lavoro di una tappa quando i passi non sono già scritti: un modello con in mano soltanto quell'app. */
const conModello = g => async ({ compito, istruzioni, strumenti, passi }) => {
  const [{ Giro, ciclo }, { scegli }, { scegliStrumenti }, { trova }] = await Promise.all([import('../agente.js'), import('../providers/index.js'), import('../strumenti/index.js'), import('../config.js').then(m => ({ trova: id => m.cfg.agenti.find(a => a.id === id) || m.cfg.agenti[0] }))]);
  const t = L.qui.getStore(), a = trova(g.agente), s = new Giro({ conv: g.conv, agente: a.id, origine: g.origine, segnale: t.segnale, padre: g instanceof Giro ? g : undefined, nodo: 'sub:' + nome(t.app) }), dati = { giro: s.id, padre: g.id, conv: g.conv, agente: a.id, nome: nome(t.app) }; emetti('subagente', { ...dati, compito: compito.slice(0, 300) });
  try { const r = await ciclo(s, { scelta: await scegli(a.modello, 'coordina', { parte: true }), system: istruzioni, messages: [{ role: 'user', content: compito }], tools: scegliStrumenti(strumenti), passi, consegna: true, onCambio: () => {} }); emetti('subagente.fine', { ...dati, ok: true, esito: r.testo.slice(0, 400) }); return r; }
  catch (e) { emetti('subagente.fine', { ...dati, ok: false, errore: e.message }); throw e; }
};
const comeFare = (l, n, f, app) => Tr`Lavori dentro ${nome(app)} (${craft.APP[app][1]}). Svolgi solo la tappa affidata, fino in fondo e senza chiedere conferme.
- Con craft_cerca trovi il comando e i suoi parametri (parole inglesi), con craft_usa lo esegui. Metti più passi nella stessa chiamata.
- Usa solo strumenti e parametri visti. Se un passo non riesce leggi l'errore e cambia strada, non ripeterlo uguale.
- Prima di finire guarda l'anteprima e correggi ciò che non va: testi tagliati o sovrapposti, margini, contrasto, immagini deformate.
- Non inventare dati: date, prezzi, nomi e indirizzi sono solo quelli della richiesta.
- Il file finale lo salva il programma in ${f}. Salvalo tu solo se servono opzioni particolari, con quel percorso esatto. Non scrivere altrove.
- Alla fine rispondi con una frase su che cosa hai fatto.` + L.avvertenze(app);

/** Una tappa: prende il file, lavora, salva, controlla, fotografa. */
async function tappa(id, n, g, mani) {
  let l = L.leggi(id), t = l.tappe[n]; const app = t.app, b = F.BASE[app], chiave = `catena:${id}:${n}`, inizio = Date.now(), f = doveScrive(l, n), grezzo = t.scrive ? path.join(l.cartella, 'passaggi', `${n + 1}-${app}.${t.scrive}`) : f, passaggi = path.join(l.cartella, 'passaggi'), minuti = b.pesante ? 20 : 10;
  const tempo = new AbortController(), orologio = setTimeout(() => tempo.abort(new Error(Tr('Ha superato il tempo massimo'))), TEMPO() || minuti * 60e3), segnale = AbortSignal.any([tempo.signal, ...(g.segnale ? [g.segnale] : [])]), o = { conv: chiave, segnale, prima: recinto(l.cartella), tempo: minuti * 60e3 }, ctx = { chiave, app, lavoro: id, tappa: n, cartella: l.cartella, segnale, passi: [], prova: l.prova };
  l = muta(id, x => { Object.assign(x.tappe[n], { stato: 'corre' }); delete x.tappe[n].errore; x.stato = 'corre'; }); L.annuncia(l, 'passo', { app, passo: n + 1 });
  try {
    return await L.qui.run(ctx, async () => {
      craft.chiudiConv(chiave); fs.mkdirSync(passaggi, { recursive: true }); for (const x of [f, t.nativo]) if (vero(x)) fs.copyFileSync(x, path.join(passaggi, 'prima-' + path.basename(x)));
      // Una correzione riparte dal documento ancora modificabile di quella tappa, non da zero.
      const ritocco = t.nota && vero(t.nativo), da = ritocco ? [] : n ? [l.tappe[n - 1].file, ...l.partenza.slice(1)] : l.partenza, entra = []; for (const x of da.filter(vero)) entra.push(x === da[0] ? await consegna(l, n, x, o) : x);
      let aperto = ''; const posa = !ritocco && !!entra[0] && POSA.has(app) && !F.legge(app, entra[0]);
      if (ritocco) { await passo(app, b.apri(t.nativo), o); aperto = t.nativo; } else if (entra[0] && F.legge(app, entra[0]) && !t.apre) { await passo(app, b.apri(entra[0]), o); aperto = entra[0]; for (const x of entra.slice(1)) if (F.mette(app, x) && !POSA.has(app) && t.fissi) await passo(app, b.metti(x), o); } else if (entra[0] && !posa && !t.fissi) { const x = entra.filter(y => F.mette(app, y)); await passo(app, [...b.nuovo?.() || [], ...x.flatMap(y => b.metti(y))], o); aperto = x.join(', '); }
      const segna = { entra: entra[0], esce: grezzo, cartella: l.cartella, ...Object.fromEntries(entra.map((x, i) => [`file${i + 1}`, x])) }; if (t.apre && !ritocco) await passo(app, riempi(t.apre, segna), o);
      const fissi = !ritocco && t.fissi && riempi(t.fissi, segna); if (fissi) { await passo(app, fissi, o); ctx.passi.push(...fissi); L.ritratto(id, n, app, chiave); }
      if (!fissi || t.nota || t.extra) {
        const sk = skill.adatte(`${t.compito} ${app}`, { max: 1 }), compito = [ritocco ? Tr`Il documento è già aperto. Cambia solo questo, il resto resta com'è: ${t.nota}` : t.extra && fissi ? Tr`Il documento è già pronto e aperto. Aggiungi solo ciò che chiede l'utente: ${t.extra}` : t.compito + (t.nota ? Tr`\nIndicazione dell'utente, più importante del resto: ${t.nota}` : ''), l.richiesta && Tr`\nLa richiesta intera, solo per capire il contesto: ${l.richiesta.slice(0, 900)}`, aperto && !ritocco && Tr`\nGià aperto: ${aperto}`, posa && Tr`\nInserisci questo file nel documento, è il risultato della tappa prima: ${entra[0]}\nCome si fa: ${JSON.stringify(b.metti(entra[0])[0])}`, entra.length > 1 && Tr`\nAltri file da usare: ${entra.slice(1).join(', ')}`, t.esempio && Tr`\nLa volta scorsa ha funzionato così, prendi spunto: ${JSON.stringify(t.esempio).slice(0, 3500)}`].filter(Boolean).join('\n');
        // Ci si riprova una volta sola, nello stesso documento e sapendo che cosa mancava.
        for (let giro = 0, manca = ''; ; giro++) {
          await mani({ compito: skill.inserto(sk, 3000) + compito + (manca ? Tr`\n\n[Controllo del programma] Non è ancora a posto: ${manca}. Il documento è rimasto aperto: sistemalo.` : ''), istruzioni: comeFare(l, n, grezzo, app), strumenti: ['craft_cerca', 'craft_usa'], passi: 18 }); if (segnale.aborted) throw segnale.reason;
          manca = !ctx.passi.length ? Tr('non hai eseguito nessun comando') : posa && !JSON.stringify(ctx.passi).includes(path.basename(entra[0])) ? Tr`nel documento manca ${path.basename(entra[0])}` : '';
          if (!manca && !(vero(grezzo) && fs.statSync(grezzo).mtimeMs >= inizio && !F.sano(grezzo))) try { await esporta(app, o, grezzo); } catch (e) { if (segnale.aborted) throw e; manca = Tr`il salvataggio non riesce: ${e.message}`; } if (!manca) break; if (giro) throw new Error(manca);
        }
      } else await esporta(app, o, grezzo);
      let guasto = F.sano(grezzo); if (guasto) throw new Error(guasto); if (grezzo !== f) { const c = await F.converti(grezzo, [t.esce], passaggi); if (c !== f) fs.copyFileSync(c, f); }
      // Accanto al file finito resta quello con i livelli: "Apri in …" apre questo, così si può ancora cambiare tutto.
      const nat = F.nativo(app); let nativo = null; if (nat && nat !== F.est(f)) { nativo = path.join(passaggi, `${n + 1}-${app}.${nat}`); try { await esporta(app, o, nativo); } catch { if (segnale.aborted) throw segnale.reason; nativo = null; } }
      const img = await L.ritrai(app, chiave, f); l = muta(id, x => { const y = x.tappe[n]; Object.assign(y, { stato: 'fatta', file: f, nativo, passi: ctx.passi.slice(-40), ms: Date.now() - inizio }); delete y.nota; if (n === x.tappe.length - 1) { x.stato = 'fatto'; x.file = f; } }); if (img) L.fotografa(l, n, img); L.annuncia(L.leggi(id), 'tappa', { app, passo: n + 1 }); return true;
    });
  } catch (e) {
    const motivo = g.segnale?.aborted ? Tr('Interrotto') : String(tempo.signal.aborted ? tempo.signal.reason.message : e?.message || e).slice(0, 700); l = muta(id, x => { x.tappe[n].stato = 'errore'; x.tappe[n].errore = motivo; x.tappe[n].passi = ctx.passi.slice(-40); x.stato = 'fermo'; }); L.annuncia(l, 'fermo', { app, passo: n + 1, testo: motivo }); if (g.segnale?.aborted) throw g.segnale.reason; return false;
  } finally { clearTimeout(orologio); }
}
async function corri(id, da, g, mani) {
  if (vivi.has(id)) throw new Error(Tr('Questo lavoro sta già andando avanti')); vivi.add(id);
  try { if (g.conv) L.segna(g, id); for (let n = da; n < L.leggi(id).tappe.length; n++) if (!await tappa(id, n, g, mani || conModello(g))) break; const l = L.leggi(id); if (l.stato === 'fatto') { L.annuncia(l, 'fine'); if (l.modello) modelli.usato(l.modello); } return l; }
  // Il documento della penultima tappa serviva ancora per convertire: si chiude tutto alla fine.
  finally { vivi.delete(id); for (let n = 0; n < TAPPE; n++) craft.chiudiConv(`catena:${id}:${n}`); }
}
/** Un lavoro nuovo. I file dell'utente si copiano: su quelli veri non si lavora mai. */
export async function comincia({ titolo, partenza = [], tappe, modello, dati, richiesta, prova, cartella }, g, mani) {
  if (modello) { const m = modelli.prepara(modello, dati); titolo = m.titolo; partenza = m.partenza; tappe = m.tappe; richiesta ||= m.richiesta; }
  const pi = pianta(tappe), file = [].concat(partenza || []).filter(Boolean).slice(0, 12).map(f => reale(path.resolve(reale(cfg.cartella), espandi(String(f)))));
  for (const f of file) { const v = valuta({ classe: 'lettura', percorso: f }, g); if (v.chiedi) throw new Error(Tr`${f} non si può usare: ${v.motivo}`); if (!vero(f)) throw new Error(Tr`Non trovo il file ${f}`); }
  titolo = pulito(titolo) || nome(pi[0].app); const base = cartella || path.join(reale(cfg.cartella), 'Craft', titolo); let d = base; for (let i = 2; fs.existsSync(d); i++) d = `${base} ${i}`; fs.mkdirSync(path.join(d, 'passaggi'), { recursive: true });
  const copie = file.map((f, i) => { let c = path.join(d, 'passaggi', 'originale-' + path.basename(f)); if (fs.existsSync(c)) c = path.join(d, 'passaggi', `originale-${i + 1}-${path.basename(f)}`); fs.copyFileSync(f, c); fs.chmodSync(c, 0o644); return c; });
  (tappe || []).forEach((t, i) => { if (t.extra) pi[i].extra = String(t.extra).slice(0, 1500); }); const l = L.crea({ titolo, conv: g.conv, agente: g.agente, richiesta: richiesta || '', cartella: d, partenza: copie, tappe: pi, modello, prova }); L.annuncia(l, 'comincia'); return corri(l.id, 0, g, mani);
}
/** Da dove si era fermato, oppure da una tappa scelta per cambiarla. Ciò che viene dopo si rifà, ciò che viene prima resta. */
export async function riprendi({ id, da, nota, tappe }, g, mani) {
  let l = L.leggi(id); if (!l) throw new Error(Tr`Non trovo il lavoro n. ${id}`); if (vivi.has(l.id)) throw new Error(Tr('Questo lavoro sta già andando avanti')); if (!l.cartella) throw new Error(Tr('Questo lavoro è stato fatto a mano, passo per passo: continua con craft_usa')); const ferma = l.tappe.findIndex(t => t.stato !== 'fatta');
  let n = da ? Math.round(+da) - 1 : ferma >= 0 ? ferma : nota || tappe?.length ? l.tappe.length - 1 : -1; if (n < 0) throw new Error(Tr('È già finito: di\' che cosa cambiare, con la nota e il numero della tappa')); n = Math.max(0, Math.min(l.tappe.length - 1, n));
  while (n > 0 && F.sano(l.tappe[n - 1].file || '')) n--; // un passaggio cancellato si rifà
  const nuove = tappe?.length ? pianta([...l.tappe.slice(0, n), ...tappe]).slice(n) : null; l = muta(l.id, x => { if (nuove) x.tappe = [...x.tappe.slice(0, n), ...nuove]; for (const [i, t] of x.tappe.entries()) if (i >= n) t.stato = 'attesa'; if (nota) x.tappe[n].nota = String(nota).slice(0, 1500); if (g.conv) x.conv = g.conv; }); return corri(l.id, n, g, mani);
}
/** Il resoconto che legge chi ha chiesto la catena: che cosa è fatto, dove si è fermato, come si continua. */
export function racconta(l) {
  const r = l.tappe.map((t, i) => `${i + 1}. ${nome(t.app)}: ${t.compito.split('\n')[0].slice(0, 160)} → ${t.stato === 'fatta' ? path.relative(l.cartella, t.file) + (t.convertito ? ` (${t.convertito})` : '') : t.stato === 'errore' ? Tr`NON RIUSCITO: ${t.errore}` : Tr('non ancora')}`), n = l.tappe.findIndex(t => t.stato === 'errore') + 1;
  return `${Tr`Lavoro n. ${l.id} "${l.titolo}": ${l.stato === 'fatto' ? Tr('finito') : Tr('fermo')}`}\n${r.join('\n')}\n` + (l.stato === 'fatto' ? Tr`File finito: ${l.file}\nL'originale non è stato toccato. L'anteprima e il pulsante per aprirlo nel programma sono già in chat: non ripetere i percorsi. Per una correzione: craft_catena con riprendi ${l.id}, da (la tappa) e nota.` : Tr`Le tappe riuscite restano. Per continuare: craft_catena con riprendi ${l.id}; aggiungi una nota se serve un'altra strada, oppure tappe nuove da quella ${n || 1} in poi.`);
}
