// Prove sul modo di lavorare: istruzioni, modelli, esercizi. Qui niente si tiene per simpatia: due risposte allo stesso lavoro, e un giudice che non sa quale sia la nuova.
import { Tr } from '../lingua.js';
import * as rete from '../rete.js'; import { REGIONI, cfg, salva } from '../config.js'; import { piani } from '../db.js'; import { rispondi, confronta, adotta, annulla as togliMiglioria, adessoDi, modelloDi, valida, puo, PARTI, VOTO } from '../migliora.js'; import { nomeModello } from '../providers/index.js';
import { MOSSE, esegui, disfa, pezzi, riga } from './mosse.js'; import { chi as mio } from '../turno.js';
const S = d => ({ type: 'string', description: d }), uno = l => l[Math.floor(Math.random() * l.length)];
/** I lavori veri già fatti da una parte o da un modulo: sono il banco su cui si prova. */
const passati = r => { const l = []; for (const x of piani.recenti(80, mio()).flatMap(q => q.parti)) if (x.regione === r && x.stato === 'fatta' && !x.dopo?.length && x.compito?.length > 30 && !l.some(y => y.compito.slice(0, 120) === x.compito.slice(0, 120))) l.push({ compito: x.compito, chiesto: '' }); return l; };
const conLavori = n => [...PARTI, ...rete.moduli().filter(m => !rete.sciolto(m.id)).map(m => m.id)].filter(r => puo(r) && passati(r).length >= n);
const VOTA = () => ({ name: 'vota', description: Tr('Dice quale risposta svolge meglio il compito.'), parameters: { type: 'object', properties: VOTO, required: ['migliore'] } });
const giudice = io => async (s, t) => await io.chiedi(VOTA(), s, t, { stile: 'grande' }) || { migliore: 'pari' };
const TAGLI = [Tr('mettere i dati prima delle spiegazioni'), Tr('dire sempre quanto si è sicuri e perché'), Tr('cercare un controesempio prima di concludere'), Tr('dividere il lavoro in passi e controllare ogni passo'), Tr('confrontare almeno due strade'), Tr('dire che cosa manca per essere certi'), Tr('partire dal risultato che serve e tornare indietro'), Tr('essere brevi e lasciare solo ciò che si può usare')];

const istruzioni = { tipo: 'istruzioni', nome: Tr('Cambiare modo di lavorare'), che: Tr('scrive indicazioni nuove per una parte e le tiene solo se su lavori già fatti rispondono meglio'), pesante: true, peso: 3, pronto: () => conLavori(2).length > 0, annulla: d => togliMiglioria(d.miglioria),
  async fa(io) {
    const r = uno(conLavori(2)), nome = rete.nomeDi(r), adesso = adessoDi(r), taglio = uno(TAGLI), casi = passati(r).sort(() => Math.random() - 0.5).slice(0, 3); io.passo(Tr`Scrivo indicazioni nuove per ${nome}: ${taglio}`, [r]);
    const n = valida(await io.chiedi({ name: 'proponi_istruzioni', description: Tr('Le nuove indicazioni aggiuntive.'), parameters: { type: 'object', properties: { istruzioni: S(Tr('Da una a quattro frasi, all\'imperativo, valide per ogni lavoro di quel genere')), perche: S(Tr('Che cosa dovrebbero migliorare')) }, required: ['istruzioni', 'perche'] } }, Tr('Scrivi indicazioni aggiuntive per una parte di un assistente. Generali: niente nomi, luoghi, date o indirizzi dei casi. Sostituiscono quelle di adesso: se una va ancora bene, tienila.'), Tr`Parte: ${nome}. Istruzioni fisse: ${rete.dote(r, true).prompt}\nIndicazioni di adesso: ${adesso || Tr('nessuna')}\nProva questa direzione: ${taglio}\nLavori che fa di solito:\n${casi.map(c => '- ' + c.compito.slice(0, 200)).join('\n')}`, { stile: 'grande' }), adesso); if (!n) return { esito: 'niente', testo: Tr('Non ne è uscita un\'indicazione utilizzabile'), pezzi: [r] };
    const voti = []; for (const [i, c] of casi.entries()) { io.passo(Tr`Lavoro ${i + 1} di ${casi.length}: prima e dopo`, [r]); const scelta = await modelloDi(r), fa = t => rispondi({ regione: r, compito: c.compito, istruzioni: t, scelta, segnale: io.segnale }), [v, w] = await Promise.all([fa(adesso), fa(n.testo)]); voti.push((await confronta(c, v, w, giudice(io))).voto); if (voti.at(-1) < 0) break; }
    const su = voti.filter(x => x > 0).length, giu = voti.some(x => x < 0), base = { titolo: Tr`${nome}: ${taglio}`, testo: n.testo, pezzi: [r] }; if (giu || su < Math.min(2, casi.length) || adessoDi(r) !== adesso) return { ...base, esito: 'scartato', testo: Tr`Con le indicazioni nuove non rispondeva meglio. Erano: ${n.testo}` };
    return { ...base, esito: 'tenuto', misura: { prima: 0, dopo: su, unita: Tr`risposte migliori su ${voti.length}` }, dato: { miglioria: adotta({ regione: r, testo: n.testo, perche: n.perche, prove: voti.map(voto => ({ voto })), origine: 'entropia' }) } };
  } };

/** I modelli che nelle prove hanno fatto meglio, per l'agente al lavoro. */
const preferiti = () => (cfg.cervello.preferiti ||= {})[mio()] ||= {};
const mescola = { tipo: 'mescola', nome: Tr('Cambiare modello'), che: Tr('fa fare un lavoro già fatto a un altro modello, e se va meglio due volte su due lo tiene per quel mestiere'), pesante: true, peso: 2, pronto: () => conLavori(2).some(r => rete.ruolo(r) === 'auto'),
  annulla: d => { d.modulo ? rete.annulla(d.storia) : d.prima ? preferiti()[d.r] = d.prima : delete preferiti()[d.r]; salva(); },
  async fa(io) {
    const r = uno(conLavori(2).filter(x => rete.ruolo(x) === 'auto')), nome = rete.nomeDi(r), adesso = await modelloDi(r); let rif = 'auto'; for (let n = 0; n < 6 && (rif === 'auto' || rif === adesso.rif); n++) rif = await io.modelloACaso(); if (rif === 'auto' || rif === adesso.rif) return { esito: 'niente', testo: Tr('Non c\'è un altro modello con cui confrontarlo'), pezzi: [r] };
    const i = rif.indexOf(':'), altro = { id: rif.slice(0, i), modello: rif.slice(i + 1), rif, mano: true, stile: 'veloce', serve: {}, provati: new Set() }, casi = passati(r).sort(() => Math.random() - 0.5).slice(0, 2), voti = [], ist = adessoDi(r); io.passo(Tr`${nome}: ${nomeModello(adesso.modello)} contro ${nomeModello(altro.modello)}`, [r]);
    for (const c of casi) { const [v, w] = await Promise.all([adesso, altro].map(scelta => rispondi({ regione: r, compito: c.compito, istruzioni: ist, scelta, segnale: io.segnale }))), { voto } = await confronta(c, { ...v, modello: 'x' }, { ...w, modello: 'x' }, giudice(io)); voti.push(voto); if (voto <= 0) break; }
    const base = { pezzi: [r], modello: rif }; if (voti.length < 2 || voti.some(x => x <= 0)) return { ...base, esito: 'scartato', titolo: Tr`${nome} resta con ${nomeModello(adesso.modello)}`, testo: Tr`${nomeModello(altro.modello)} non ha fatto meglio.` };
    const prima = preferiti()[r] || null; preferiti()[r] = { rif, quando: Date.now() }; salva(); return { ...base, esito: 'tenuto', titolo: Tr`${nome} lavora con ${nomeModello(altro.modello)}`, testo: Tr`Ha risposto meglio di ${nomeModello(adesso.modello)} due volte su due.`, misura: { prima: 0, dopo: 2, unita: Tr('risposte migliori su 2') }, dato: { r, prima } };
  } };

/** Un modulo che nessuno ha ancora chiamato non si sa se è buono: gli si dà un esercizio del suo mestiere. */
const acerbi = () => rete.moduli().filter(m => !rete.sciolto(m.id) && (m.bene || 0) + (m.male || 0) < 3);
const palestra = { tipo: 'palestra', nome: Tr('Allenare un modulo'), che: Tr('dà a un modulo poco usato un esercizio del suo mestiere e guarda se consegna qualcosa di buono'), pesante: true, peso: 2, pronto: () => acerbi().length > 0,
  async fa(io) {
    const m = uno(acerbi()); io.passo(Tr`Preparo un esercizio per ${m.nome}`, [m.id]); const x = await io.chiedi({ name: 'esercizio', description: Tr('Il compito da dare al modulo.'), parameters: { type: 'object', properties: { compito: S(Tr('Un lavoro realistico, con tutti i dati dentro il testo')), criterio: S(Tr('Come si riconosce una risposta buona')) }, required: ['compito', 'criterio'] } }, Tr('Scrivi un esercizio per provare una parte di un assistente. Dev\'essere risolvibile con il solo testo, senza file dell\'utente.'), `${m.nome}: ${m.compito}`); if (!x?.compito) return { esito: 'niente', pezzi: [m.id] };
    io.passo(Tr`${m.nome} ci lavora`, [m.id]); const r = await rispondi({ regione: m.id, compito: x.compito, istruzioni: m.istruzioni || '', scelta: await modelloDi(m.id), segnale: io.segnale }); io.passo(Tr('Guardo che cosa ha consegnato'), [m.id]);
    const v = r.debole ? { buono: false, perche: r.debole } : await io.chiedi({ name: 'giudizio', description: Tr('Il voto.'), parameters: { type: 'object', properties: { perche: S(Tr('Una frase, prima del voto')), buono: { type: 'boolean' } }, required: ['perche', 'buono'] } }, Tr('Giudichi un esercizio. Buono vuol dire giusto, completo e utilizzabile così com\'è.'), Tr`Esercizio: ${x.compito}\nCriterio: ${x.criterio}\n<risposta>\n${r.testo.slice(0, 5000)}\n</risposta>`, { stile: 'grande' }); if (!v) return { esito: 'niente', pezzi: [m.id] };
    rete.esito(m.id, !!v.buono); return { esito: v.buono ? 'tenuto' : 'scartato', titolo: v.buono ? Tr`${m.nome} ha superato un esercizio` : Tr`${m.nome} deve ancora imparare`, testo: v.perche, pezzi: [m.id] };
  } };

/** Un'idea scritta da te, da Friday o da un tipo di prova inventato: un modello la traduce in mosse, il programma le fa. */
const idea = { tipo: 'idea', nome: Tr('Provare un\'idea'), che: Tr('prova un\'idea scritta a parole'), peso: 0, pronto: () => false, annulla: d => disfa(d),
  async fa(io) {
    const t = io.idea?.testo || ''; if (!t) return { esito: 'niente' }; io.passo(Tr('Penso a come provarla')); const x = await io.chiedi({ name: 'piano', description: Tr('Le mosse con cui provare l\'idea.'), parameters: { type: 'object', properties: { fattibile: { type: 'boolean' }, perche: S(Tr('Che cosa migliora, in una frase')), mosse: MOSSE() }, required: ['fattibile', 'perche', 'mosse'] } }, Tr`Sei la parte che cambia il cervello di un assistente fatto di moduli. Ricevi un'idea e la traduci in poche mosse concrete, da una a sei.
- collega e scollega decidono chi può lavorare con chi e quali strumenti può usare.
- crea_modulo aggiunge una parte con un mestiere preciso: serve quando l'idea chiede una capacità che nessuno ha.
- istruzioni cambia il modo di lavorare di un modulo che c'è già.
- proponi_codice solo se l'idea non si può realizzare con le altre: cambia il programma stesso, e passa dal cantiere che lo prova.
Usa gli id così come sono scritti.`, Tr`Idea: ${t}\n\nPezzi della rete:\n${pezzi(t, 18).map(riga).join('\n')}`, { stile: 'grande' });
    if (!x) return { esito: 'niente', testo: Tr('Adesso non c\'è un modello libero') }; if (!x.fattibile) return { esito: 'scartato', testo: x.perche }; const r = await esegui(x.mosse, io, x.perche || t.slice(0, 160)); if (!r.fatte.length) return { esito: 'niente', testo: r.saltate[0] || Tr('Non c\'era niente da cambiare') };
    return { esito: 'tenuto', testo: `${r.fatte.join('. ')}. ${x.perche || ''}`, pezzi: r.pezzi, dato: r.dato };
  } };
/** Entropia dentro l'entropia: non cambia il cervello, cambia i modi in cui lo si cambia. */
const inventare = { tipo: 'inventare', nome: Tr('Inventare un tipo di prova'), che: Tr('pensa a un modo nuovo di mettersi alla prova e lo aggiunge a questo elenco'), peso: 1, annulla: async d => { const { suoi, dimentica } = await import('./motore.js'); if (suoi().some(t => t.tipo === d.tipo)) dimentica(d.tipo); },
  async pronto() { const { suoi } = await import('./motore.js'); return cfg.entropia.meta !== false && suoi().filter(t => t.chi === 'entropia').length < 8; },
  async fa(io) {
    const { stato, inventa } = await import('./motore.js'), l = stato().tipi; io.passo(Tr('Cerco un modo nuovo di mettermi alla prova')); const x = await io.chiedi({ name: 'nuovo_tipo', description: Tr('Il tipo di prova nuovo.'), parameters: { type: 'object', properties: { nome: S(Tr('Da due a cinque parole, un verbo all\'infinito')), che: S(Tr('Che cosa fa, in una frase')), istruzioni: S(Tr('Che cosa deve cercare ogni volta nella rete e che cosa deve cambiare, in due o quattro frasi')) }, required: ['nome', 'che', 'istruzioni'] } }, Tr('Un assistente fatto di moduli prova da solo a migliorarsi. Inventa un tipo di prova che ancora non fa. Può solo collegare e scollegare pezzi, creare moduli, cambiare le istruzioni dei moduli, proporre modifiche al proprio codice.'), Tr`Fa già queste:\n${l.map(t => `- ${t.nome}: ${t.che} (${t.riusciti}/${t.prove})`).join('\n')}`);
    if (!x) return { esito: 'niente' }; const tipo = inventa(x, 'entropia'); return { esito: 'tenuto', titolo: Tr`Nuovo tipo di prova: ${x.nome}`, testo: x.che, dato: { tipo } };
  } };
export default [istruzioni, mescola, palestra, inventare, idea];
