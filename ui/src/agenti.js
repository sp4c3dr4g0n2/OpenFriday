// Chi è ogni agente: come parla, come lavora, che voce ha e di che colore diventa tutto quando tocca a lui.
import { Tr } from './lingua.js';
import { h, cambia, api, avviso, prova } from './dom.js';
import { A, finestra, conferma, tema, anteprima } from './main.js';
import { campo, inp, scelta, az, blocco, impostazioni, carica, tuttiModelli } from './impostazioni.js';
import { suona } from './audio.js';
import { TAVOLOZZE, diAgente } from './tinte.js';
const METODI = [['equilibrio', Tr('Equilibrato')], ['verifica', Tr('Controlla i dati prima di scriverli')], ['attacco', Tr('Cerca prima i punti deboli')]], EFFETTI = [['', Tr('Nessuno')], ['sistema', Tr('Sistema di bordo')], ['profonda', Tr('Profonda e metallica')]];
const campione = ({ accento, metallo, fondo }) => h('span.campione', { style: `background:linear-gradient(100deg,${fondo} 40%,${metallo} 40% 70%,${accento} 70%)` });

function scheda(a, dis) {
  const nome = inp(a.nome), chiama = inp(a.chiama, { placeholder: Tr('Nessun appellativo'), maxLength: 30 }), car = h('textarea', { rows: 7, value: a.carattere || '' }), metodo = scelta(a.metodo || 'equilibrio', METODI), modello = scelta(a.modello || 'auto', tuttiModelli(a.modello)), lib = h('input', { type: 'range', min: 0, max: 1.2, step: 0.05, value: a.liberta ?? 0.5 }),
    voce = inp(a.voce || 'Kore', { list: 'voci' }), tono = inp(a.tono, { placeholder: Tr('Per esempio: calma e sorridente'), maxLength: 300 }), effetto = scelta(a.effetto || '', EFFETTI), chi = a.nome || Tr('Nuovo agente');
  const dati = () => ({ id: a.id, nome: nome.value, chiama: chiama.value, carattere: car.value, metodo: metodo.value, modello: modello.value, liberta: +lib.value, voce: voce.value, tono: tono.value, effetto: effetto.value });
  const ascolta = az(Tr('Ascolta'), async () => { ascolta.textContent = Tr('Un momento…'); try { await suona(await api('prova_voce', dati()), effetto.value); } finally { ascolta.textContent = Tr('Ascolta'); } });
  return h('details.blocco', { open: a.id === A.cfg.agente }, h('summary', {}, chi), h('div.coppia', {}, campo(Tr('Nome'), nome), campo(Tr('Come ti chiama'), chiama)), campo(Tr('Carattere'), car, Tr('Le regole comuni, come dirti sempre se qualcosa non è riuscito, valgono per tutti e non dipendono da questo testo.')),
    h('div.coppia', {}, campo(Tr('Modo di lavorare'), metodo), campo(Tr('Modello'), modello)), campo(Tr('Libertà nelle risposte'), lib, Tr('A sinistra è prevedibile, a destra sorprende di più. Vale per i modelli su questo PC e per NVIDIA.')),
    h('div.coppia', {}, campo(Tr('Voce'), voce), campo(Tr('Effetto sulla voce'), effetto)), campo(Tr('Tono della voce'), tono), h('div.riga', {}, ascolta, h('small', {}, Tr('Si presenta con il carattere, la voce e l\'effetto scritti qui, anche se non li hai ancora salvati.'))),
    a.id && h('div.riga', {}, campione(diAgente(a)), az(Tr('Cambia i colori'), () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); colori(a.id); })),
    h('div.riga', {}, az(a.id ? Tr('Salva') : Tr('Crea'), async () => { await api('salva_agente', dati()); await dis(); avviso(Tr('Salvato')); }, 'primo'),
      a.base && az(Tr('Ripristina'), async () => { if (!await conferma(Tr`Rimettere ${a.nome} com'era all'inizio? Carattere, voce e colori tornano quelli di partenza.`, Tr('Ripristina'))) return; await api('ripristina_agente', { id: a.id }); await dis(); }),
      a.id && !a.base && az(Tr('Elimina'), async () => { if (!await conferma(Tr`Eliminare ${a.nome}? Le sue chat restano archiviate.`, Tr('Elimina'))) return; await api('elimina_agente', { id: a.id }); await dis(); })));
}
export async function pagina(v) {
  await carica(true); const dis = async () => { if (v.isConnected) await pagina(v); };
  cambia(v, h('p', {}, Tr('Ogni agente ha carattere, voce, colori, memoria e chat proprie. Lavora con subagenti temporanei e contatta gli altri solo se li nomini nel messaggio. Le conferme prima delle azioni rischiose sono uguali per tutti.')), A.cfg.agenti.map(a => scheda(a, dis)), scheda({}, dis), h('datalist', { id: 'voci' }, ['Kore', 'Aoede', 'Leda', 'Zephyr', 'Charon', 'Puck', 'Fenrir', 'Orus', 'Sulafat', 'Achird', 'Gacrux', 'Vindemiatrix', 'Algenib', 'Iapetus'].map(x => h('option', { value: x }))));
}

/** Il pannello dei colori lascia vedere tutto il resto, che cambia mentre scegli. Chiuderlo senza salvare rimette tutto com'era. */
export function colori(id) {
  const a = A.cfg.agenti.find(x => x.id === id); if (!a) return; let c = { ...diAgente(a) }; const nota = h('p.nota', { role: 'status' });
  const CAMPI = [['accento', Tr('Accento'), Tr('Luci, pulsanti e nucleo')], ['metallo', Tr('Metallo'), Tr('Cornici, anelli e linee')], ['fondo', Tr('Sfondo'), Tr('Pannelli e fondo della scena')]], uguale = p => p.accento === c.accento && p.metallo === c.metallo && p.fondo === c.fondo;
  const ing = Object.fromEntries(CAMPI.map(([k, n]) => [k, h('input', { type: 'color', value: c[k], 'aria-label': n, oninput: e => { c = { ...c, [k]: e.target.value }; mostra(); } })]));
  const pronte = Object.keys(TAVOLOZZE).map(k => { const p = diAgente({ tema: k }); return [p, k, h('button', { type: 'button', onclick: () => { c = { ...p }; for (const [x] of CAMPI) ing[x].value = c[x]; mostra(); } }, campione(p), TAVOLOZZE[k][0])]; });
  const mostra = () => { nota.textContent = anteprima(c).note.join(' '); for (const [p, , b] of pronte) b.setAttribute('aria-pressed', String(uguale(p))); };
  const d = finestra(Tr`Colori di ${a.nome}`, h('div.dettaglio', {}, h('div.tavolozze', {}, pronte.map(x => x[2])), h('div.tinte', {}, CAMPI.map(([k, n, t]) => h('label', {}, h('span', {}, n), h('small', {}, t), ing[k]))), nota,
    h('div.riga', {}, az(Tr('Salva'), async () => { const p = pronte.find(x => uguale(x[0])); await api('salva_agente', { id, ...(p ? { tema: p[1], colori: null } : { colori: c }) }); d.close(); avviso(id === A.cfg.agente ? Tr('Colori salvati') : Tr`Colori salvati: li vedi quando passi a ${a.nome}`); }, 'primo'), az(Tr('Annulla'), () => d.close()))), 'colori');
  d.addEventListener('close', () => tema()); mostra();
}
