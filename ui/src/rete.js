// La mappa neurale vista dall'utente: carica i dati, apre i pezzi, tira e toglie i fili. Il disegno sta in mappa-viva.js, le regole nel motore: qui niente si decide.
import { Tr, LOC } from './lingua.js';
import { h, cambia, api, avviso, prova, icona } from './dom.js';
import { A, finestra, conferma, assesta } from './main.js';
import { campo, inp, carica as caricaModelli, tuttiModelli } from './impostazioni.js';

let mappa = null, spalanca = () => {}, dati = { pezzi: [], fili: [] }, cose = null, tieni = false, tCarica, fin = null, barra = null, fumetto = null;
const TIPI = { centro: Tr('chi parla con te'), parte: Tr('parte del cervello'), modulo: Tr('modulo'), strumento: Tr('strumento'), skill: 'skill', sub: Tr('subagente') }, CHI = c => c === 'utente' ? Tr('tu') : c === 'entropia' ? Tr('l\'entropia') : c === 'friday' ? agente() : Tr('l\'uso');
const agente = () => A.cfg?.agenti.find(a => a.id === A.cfg.agente)?.nome || 'Friday', nome = id => dati.pezzi.find(p => p.id === id)?.nome || cose?.find(p => p.id === id)?.nome || id, forza = f => f >= 0.6 ? Tr('forte') : f >= 0.35 ? Tr('medio') : Tr('sottile');
/** Vero mentre un'altra scheda la vuole al centro anche se non c'è lavoro in corso. */
export const aperta = () => tieni;
export function apri(si) { tieni = !!si; spalanca(); }
/** L'ultimo cambiamento si annulla dal messaggio stesso: provare non costa niente. */
const fatto = testo => avviso(testo + ' ' + Tr('Premi per annullare.'), 'agenda', prova(async () => { const u = (await api('rete_storia', { n: 5 })).find(x => !x.annullata && x.cosa.fa !== 'annulla'); if (!u) return; await api('rete_annulla', { id: u.id }); avviso(Tr('Annullato')); }));
export async function carica() { dati = await api('rete'); cose = null; mappa?.dati(dati); }
/** Ogni agente ha la sua rete: quando cambi agente cambia tutta la mappa. */
export function altroAgente() { fin?._id && fin.close(); fumetto?.remove(); accendi([]); carica().catch(() => {}); if (fin?._storia) fin._ridisegna(); }
/** Uno strumento appena usato che nella mappa ancora non si vede: ci entra adesso. */
export const usato = e => { if (e.ok && !altrui(e) && mappa && !mappa.vive('strumento:' + e.nome)) presto(); };
const altrui = e => e.agente && e.agente !== A.cfg.agente;
const presto = () => { clearTimeout(tCarica); tCarica = setTimeout(() => carica().catch(() => {}), 150); };

export function collega({ scena, spalanca: f }) {
  spalanca = f || spalanca; mappa = scena?.mappa || null; if (!mappa) return;
  mappa.comanda({ pezzo: id => prova(dettagli)(id), filo: (a, b, dove) => prova(filo)(a, b, dove), effetto: (a, b) => api('rete_effetto', { a, b }), tira: prova(async (a, b) => { const r = await api('rete_collega', { a, b }); r.gia ? avviso(Tr('Sono già collegati')) : fatto((r.effetto || Tr('Collegati')) + '.'); }) });
  barra = h('div.barra-mappa', { role: 'toolbar', 'aria-label': Tr('Mappa neurale') }, h('button', { type: 'button', onclick: () => nuovoModulo() }, icona('piu'), Tr('Nuovo modulo')), h('button', { type: 'button', onclick: prova(storia) }, Tr('Cambiamenti')), h('button', { type: 'button', title: Tr('Rimette ogni pezzo al posto più ordinato'), onclick: () => mappa.dimentica() }, Tr('Riordina')),
    // Sul telefono la chat occupa metà schermo: la mappa si guarda intera, e da lì si torna alla chat.
    h('button.solo-mobile.mappa-intera', { type: 'button', title: Tr('Mappa a tutto schermo'), 'aria-label': Tr('Mappa a tutto schermo'), 'aria-pressed': 'false', onclick: e => { const su = document.body.classList.toggle('tutta-mappa'); if (su) document.body.classList.remove('largo'); e.currentTarget.setAttribute('aria-pressed', String(su)); assesta(); } }, icona('largo'))); document.querySelector('#etichette').after(barra); carica().catch(() => {}); setInterval(() => { if (!document.hidden && document.body.classList.contains('brain')) presto(); }, 90e3);
}
/** Gli eventi del motore: un filo nuovo, un modulo arrivato, una prova in corso. */
export function arriva(e) {
  if (altrui(e)) return;
  if (e.tipo === 'rete') { const c = e.cosa || {}; if (c.fa === 'base') { clearTimeout(tCarica); carica().then(() => mappa?.dimentica()).catch(() => {}); } else presto(); const ids = [c.a, c.b, c.id].filter(Boolean); if (ids.length) setTimeout(() => mappa?.segna(ids), 500); if (fin?._id && ids.includes(fin._id)) c.fa === 'togli' ? fin.close() : fin._ridisegna(); if (fin?._storia) fin._ridisegna(); return; }
  if (e.tipo !== 'entropia') return; if (e.fase === 'passo') accendi(e.pezzi || []); if (['fine', 'comincia'].includes(e.fase)) mappa?.prova(null, false);
}
let accesi = []; export function accendi(ids) { if (accesi.length) mappa?.prova(accesi, false); accesi = ids; if (ids.length) mappa?.prova(ids); clearTimeout(accendi.t); accendi.t = setTimeout(() => { mappa?.prova(accesi, false); accesi = []; }, 9000); }

/* ---------- un filo */
function filo(a, b, { x, y }) {
  const f = dati.fili.find(f => f.a === a && f.b === b || f.a === b && f.b === a); if (!f) return; fumetto?.remove(); const via = () => { fumetto?.remove(); fumetto = null; removeEventListener('pointerdown', fuori, true); removeEventListener('keydown', esc, true); }, fuori = e => { if (!fumetto?.contains(e.target)) via(); }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); via(); } };
  const che = h('p', {}, '…'); api('rete_effetto', { a, b }).then(t => { che.textContent = t || Tr('Si usano spesso insieme'); }).catch(() => {});
  fumetto = h('div.fumetto-filo', { role: 'dialog', 'aria-label': Tr('Filo') }, h('b', {}, `${nome(a)} · ${nome(b)}`), che, h('small', {}, `${forza(f.f)}, ${f.bloccato ? Tr('bloccato') : f.chi ? Tr`messo da ${CHI(f.chi)}` : Tr('cresce con l\'uso')}`), h('div.riga', {}, h('button', { type: 'button', onclick: prova(async () => { via(); await api('rete_blocca', { a, b, si: !f.bloccato }); avviso(f.bloccato ? Tr('Sbloccato: può cambiare con l\'uso') : Tr('Bloccato: resta così finché non lo cambi tu')); }) }, f.bloccato ? Tr('Sblocca') : Tr('Blocca')), h('button', { type: 'button', onclick: prova(async () => { via(); await api('rete_scollega', { a, b }); fatto(Tr('Filo tolto.')); }) }, Tr('Togli'))));
  document.body.append(fumetto); const r = fumetto.getBoundingClientRect(); fumetto.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; fumetto.style.top = Math.max(8, y + r.height + 18 > innerHeight ? y - r.height - 12 : y + 12) + 'px'; addEventListener('pointerdown', fuori, true); addEventListener('keydown', esc, true); fumetto.querySelector('button').focus({ preventScroll: true });
}

/* ---------- un pezzo da vicino */
function apriFinestra(titolo, id) { fin?.close(); const corpo = h('div.dettaglio.pezzo-vicino'), d = finestra(titolo, corpo); fin = d; d._id = id; d._corpo = corpo; d.addEventListener('close', () => { if (fin === d) fin = null; }); return d; }
const sceltaModello = v => { const s = h('select', {}, h('option', { value: 'auto' }, Tr('Automatico')), (v && v !== 'auto' ? [v] : []).map(m => h('option', { value: m }, m))); s.value = v || 'auto'; caricaModelli().then(() => { for (const g of tuttiModelli()) { const l = Array.isArray(g) ? g : [g.id || g.valore, g.nome]; if (l[0] && ![...s.options].some(o => o.value === l[0])) s.append(h('option', { value: l[0] }, l[1] || l[0])); } s.value = v || 'auto'; }).catch(() => {}); return s; };
export async function dettagli(id) {
  const d = apriFinestra(nome(id), id); d._ridisegna = prova(async () => {
    const [x, tutte] = await Promise.all([api('rete_pezzo', { id }), cose ? cose : api('rete_cose')]); cose = tutte; if (!d.isConnected) return; d.querySelector('h2').textContent = x.nome; const mio = x.tipo === 'modulo', ci = new Set([id, ...x.fili.map(f => f.id)]), cerca = h('input', { type: 'text', list: 'cose-mappa', placeholder: Tr('Collega a…'), 'aria-label': Tr('Collega a'), autocomplete: 'off' });
    const lega = prova(async () => { const t = cerca.value.trim().toLowerCase(), o = t && (tutte.find(c => !ci.has(c.id) && c.nome.toLowerCase() === t) || tutte.find(c => !ci.has(c.id) && c.nome.toLowerCase().includes(t))); if (!o) return cerca.focus(); await api('rete_collega', { a: id, b: o.id }); cerca.value = ''; }); cerca.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); lega(); } });
    let modifica = null; if (mio) { const n = inp(x.nome, { maxLength: 28 }), c = h('textarea', { rows: 4, maxLength: 1600 }), i = h('textarea', { rows: 3, maxLength: 1200, placeholder: Tr('Vuoto: non ha ancora imparato niente') }), m = sceltaModello(x.modello); c.value = x.che; i.value = x.istruzioni; modifica = h('details', { open: d._aperto, ontoggle: e => { d._aperto = e.target.open; } }, h('summary', {}, Tr('Cambia')), campo(Tr('Nome'), n), campo(Tr('Che cosa deve fare'), c), campo(Tr('Che cosa ha imparato'), i), campo(Tr('Modello'), m), h('div.riga', {}, h('button.primo', { type: 'button', onclick: prova(async () => { await api('rete_ritocca', { id, nome: n.value, compito: c.value, istruzioni: i.value, modello: m.value }); avviso(Tr('Salvato')); }) }, Tr('Salva')), h('button', { type: 'button', onclick: prova(async () => { if (!await conferma(Tr`Togliere il modulo «${x.nome}»? Lo ritrovi in Cambiamenti.`, Tr('Togli'))) return; await api('rete_togli', { id }); fin?.close(); }) }, Tr('Togli il modulo')))); }
    cambia(d._corpo, h('p.nota', {}, [TIPI[x.tipo], mio && Tr`fatto da ${CHI(x.chi)}`, mio && Tr`${x.usi} lavori, ${x.bene} riusciti`, x.ruolo && x.ruolo !== 'auto' && x.ruolo].filter(Boolean).join(' · ')), h('p', {}, x.che), mio && !x.fili.length && h('p.vuoto', {}, Tr('È sciolto: non lavora finché non lo colleghi a qualcosa.')),
      h('h3', {}, Tr`Collegato a ${x.fili.length}`), h('ul.elenco.fili-pezzo', {}, x.fili.map(f => h('li', { onpointerenter: () => mappa?.guarda({ id: f.id }) }, h('div', {}, h('b', {}, f.nome), h('small', {}, `${f.effetto || Tr('Si usano spesso insieme')} · ${forza(f.f)}${f.bloccato ? ' · ' + Tr('bloccato') : ''}`)), h('button', { type: 'button', 'aria-label': Tr`Togli il filo con ${f.nome}`, onclick: prova(async () => { await api('rete_scollega', { a: id, b: f.id }); }) }, Tr('Togli'))))),
      h('div.riga.lega-pezzo', {}, cerca, h('button', { type: 'button', onclick: lega }, Tr('Collega'))), h('datalist', { id: 'cose-mappa' }, tutte.filter(c => !ci.has(c.id)).map(c => h('option', { value: c.nome }, TIPI[c.tipo]))), x.senza.length > 0 && h('p.nota', {}, Tr`Filo tolto: ${x.senza.map(s => s.nome).join(', ')}`), modifica);
  }); await d._ridisegna();
}
/** Le due parti di riserva lavorano dietro le quinte: qui si mettono nella mappa, dove può chiamarle anche il coordinatore. */
const riserve = () => (A.regioni || []).filter(r => ['critico', 'visione'].includes(r.id) && !dati.pezzi.some(p => p.id === r.id));
/** Un modulo nuovo: bastano un nome e che cosa sa fare. I fili li propone il motore da ciò che c'è scritto. */
export function nuovoModulo() {
  const d = apriFinestra(Tr('Nuovo modulo')), n = inp('', { maxLength: 28, placeholder: Tr('Per esempio: Ricette') }), c = h('textarea', { rows: 4, maxLength: 1600, placeholder: Tr('Che cosa sa fare e come deve lavorare') }), m = sceltaModello('auto'), proposte = h('div.filtri'), scelti = new Set(['coordinatore']); let t;
  const mostra = l => cambia(proposte, l.map(x => { const b = h('button', { type: 'button', 'aria-pressed': String(scelti.has(x.id)), onclick: () => { scelti.has(x.id) ? scelti.delete(x.id) : scelti.add(x.id); b.setAttribute('aria-pressed', String(scelti.has(x.id))); } }, x.nome); return b; })), base = { id: 'coordinatore', nome: agente() }; mostra([base]);
  c.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { if (c.value.trim().length < 12) return; const l = await api('rete_suggerisci', { testo: `${n.value} ${c.value}`, n: 6 }).catch(() => []); for (const x of l) scelti.add(x.id); mostra([base, ...l.filter(x => x.id !== base.id).map(x => ({ id: x.id, nome: x.nome || nome(x.id) }))]); }, 500); });
  const pronti = riserve(); cambia(d._corpo, pronti.length > 0 && h('div.pronti', {}, h('p.nota', {}, Tr('Già pronti')), h('div.filtri', {}, pronti.map(r => h('button', { type: 'button', title: r.compito || null, onclick: prova(async () => { await api('rete_collega', { a: 'coordinatore', b: r.id }); d.close(); fatto(Tr`${r.nome} è nella mappa.`); }) }, r.nome)))), h('form', { onsubmit: e => { e.preventDefault(); prova(async () => { await api('rete_crea', { nome: n.value, compito: c.value, modello: m.value, con: [...scelti] }); d.close(); fatto(Tr`${n.value.trim()} è nella mappa.`); })(); } }, campo(Tr('Nome'), n), campo(Tr('Che cosa deve fare'), c), campo(Tr('Modello'), m), h('p.nota', {}, Tr('Collegato a')), proposte, h('div.riga', {}, h('button.primo', { type: 'submit' }, Tr('Crea'))))); n.focus();
}
const FA = { base: Tr('Tornata alla base'), ripresa: Tr('Ripresa una rete salvata'), collega: Tr('Collegati'), scollega: Tr('Tolto il filo'), blocca: Tr('Bloccato'), sblocca: Tr('Sbloccato'), crea: Tr('Modulo nuovo'), togli: Tr('Tolto il modulo'), ritocca: Tr('Cambiato il modulo') };
/** Che cosa è cambiato nella mappa e chi l'ha cambiata: ogni riga si annulla. */
export async function storia() {
  const d = apriFinestra(Tr('Cambiamenti')); d._storia = true; d._ridisegna = prova(async () => { const l = (await api('rete_storia', { n: 60 })).filter(x => x.cosa.fa !== 'annulla'); if (!d.isConnected) return; cambia(d._corpo, l.length ? h('ul.elenco.fili-pezzo', {}, l.map(x => h('li', { class: x.annullata ? 'spento' : '' }, h('div', {}, h('b', {}, `${FA[x.cosa.fa] || x.cosa.fa}: ${x.cosa.nomi?.join(' · ') || x.cosa.nome || ''}`), h('small', {}, `${CHI(x.chi)}, ${new Date(x.quando).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${x.perche ? ' · ' + x.perche : ''}`)), x.annullata ? h('small', {}, Tr('Annullato')) : h('button', { type: 'button', onclick: prova(async () => { await api('rete_annulla', { id: x.id }); }) }, Tr('Annulla'))))) : h('p.vuoto', {}, Tr('Ancora nessuno. Trascina da un pallino a un altro per collegarli.'))); }); await d._ridisegna();
}
