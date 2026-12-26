// Procedura guidata: insegna a OpenFriday una parola di attivazione qualsiasi, detta con la tua voce.
import { Tr } from './lingua.js';
import { h, cambia, api, avviso, prova } from './dom.js';
import { A, finestra } from './main.js';
import { registra, ascolta } from './audio.js';
const VOLTE = 6, TESTO = Tr('Il vecchio faro stava sulla scogliera, mentre il vento correva piano sull\'acqua e le barche tornavano a casa. Domani chiamo il dentista, poi passo a prendere il pane.');
const COME = [Tr('Dilla come la dici di solito.'), Tr('Ancora una volta, con calma.'), Tr('Ora un po\' più in fretta.'), Tr('Ora da un po\' più lontano.'), Tr('Ora a voce più bassa.'), Tr('Ultima: come se avessi fretta.')];
export function insegna(fatto = () => {}) {
  let chiuso = false, prova_, registrazioni = []; const c = h('div.dettaglio.insegna'), d = finestra(Tr('Crea la tua parola di attivazione'), c); d.addEventListener('close', () => { chiuso = true; prova_?.chiudi(); removeEventListener('parola-avanza', av); fatto(); });
  const barra = h('div.livello', { 'aria-hidden': 'true' }, h('i')), liv = x => barra.firstChild.style.setProperty('--f', Math.min(100, x * 260) + '%'); let av = () => {};
  const frase = h('input', { type: 'text', maxLength: 60, placeholder: Tr('Per esempio: Ehi Ultron, oppure Computer svegliati'), autocomplete: 'off' }), chi = h('select', {}, A.cfg.agenti.map(a => h('option', { value: a.id }, a.nome))); chi.value = A.cfg.agente;
  const inizio = () => { cambia(c, h('p', {}, Tr('Scegli una frase qualsiasi, in qualsiasi lingua. Funzionano meglio tre o più sillabe e parole che non usi parlando con altri.')), h('label.campo', {}, h('span', {}, Tr('Frase')), frase), h('label.campo', {}, h('span', {}, Tr('Chi risponde')), chi), h('p.nota', {}, Tr`Registrerai la frase ${VOLTE} volte e poi leggerai due righe. Tutto resta su questo PC e l'audio viene cancellato alla fine: si salva solo il riconoscitore.`), h('button.primo', { onclick: prova(() => { if (frase.value.trim().length < 3) throw new Error(Tr('Scrivi la frase')); registrazioni = []; dilla(); }) }, Tr('Inizia'))); frase.focus(); };
  const punti = () => h('div.punti', { role: 'img', 'aria-label': Tr`${registrazioni.length} di ${VOLTE}` }, Array.from({ length: VOLTE }, (_, i) => h('i', { class: i < registrazioni.length ? 'pieno' : i === registrazioni.length ? 'ora' : '' })));
  function dilla(errore) {
    if (chiuso) return; if (registrazioni.length === VOLTE) return leggi(); const st = h('p.guida', { role: 'status' }, errore || COME[registrazioni.length]);
    const b = h('button.primo', { onclick: prova(async () => { b.disabled = true; st.className = 'guida'; st.textContent = Tr('Parla adesso'); c.classList.add('registra'); try { const a = await registra(2600, liv); if (chiuso) return; await api('parola_controlla', { audio: a }); registrazioni.push(a); c.classList.remove('registra'); dilla(); } catch (e) { c.classList.remove('registra'); dilla(e.message); } }) }, registrazioni.length ? Tr('Registra la prossima') : Tr('Registra'));
    cambia(c, punti(), h('p.frase', {}, frase.value.trim()), st, barra, h('div.riga', {}, b, registrazioni.length > 0 && h('button', { onclick: () => { registrazioni.pop(); dilla(); } }, Tr('Rifai l\'ultima')))); if (errore) st.classList.add('errore'); b.focus();
  }
  function leggi() {
    const st = h('p.guida', { role: 'status' }, Tr('Adesso leggi queste righe con voce normale. Servono per non confondere la tua frase con il resto di ciò che dici.'));
    const b = h('button.primo', { onclick: prova(async () => { b.disabled = true; st.textContent = Tr('Leggi ad alta voce'); c.classList.add('registra'); let a; try { a = await registra(12000, liv); } finally { c.classList.remove('registra'); } if (!chiuso) await allena(a); }) }, Tr('Registra la lettura')); cambia(c, h('p.lettura', {}, TESTO), st, barra, b); b.focus();
  }
  async function allena(lettura) {
    const q = h('progress', { max: 1, value: 0, 'aria-label': Tr('Addestramento') }); cambia(c, h('p.guida', { role: 'status' }, Tr('Sto imparando la tua voce. Ci vuole circa un minuto.')), q); av = e => { q.value = e.detail; }; addEventListener('parola-avanza', av);
    try { verifica(await api('parola_addestra', { frase: frase.value.trim(), agente: chi.value, registrazioni, lettura })); } catch (e) { cambia(c, h('p.errore', {}, e.message), h('button.primo', { onclick: () => { registrazioni = []; dilla(); } }, Tr('Ricomincia le registrazioni'))); }
  }
  async function verifica(p) {
    if (chiuso) return; let n = 0; const st = h('p.guida', { role: 'status' }, Tr('Accendo il microfono…')), cerchio = h('div.sentita', {}, '0');
    cambia(c, h('p', {}, Tr`Pronta. Prova a dire "${p.frase}": il numero sale ogni volta che ti riconosce. Prova anche a dire altro: non deve muoversi.`), cerchio, st, h('div.riga', {}, h('button.primo', { onclick: () => d.close() }, Tr('Va bene così')), h('button', { onclick: prova(async () => { prova_?.chiudi(); await api('parola_elimina', { id: p.id }); registrazioni = []; dilla(); }) }, Tr('Rifai da capo'))), h('p.nota', {}, Tr('Se scatta da sola, abbassa la sensibilità. Se fatica a sentirti, alzala oppure rifai le registrazioni nel punto della stanza da cui parli di solito.')));
    try { const o = await ascolta({ solo: p.id, pronto: () => { st.textContent = Tr('Ti ascolto'); }, sveglia: () => { cerchio.textContent = ++n; cerchio.classList.remove('scatta'); void cerchio.offsetWidth; cerchio.classList.add('scatta'); }, fine: m => { if (m && !chiuso) st.textContent = m; } }); if (chiuso) o.chiudi(); else prova_ = o; } catch (e) { avviso(e.message, 'male'); }
  }
  inizio();
}
