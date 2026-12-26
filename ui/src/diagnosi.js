// Dietro le misure in alto: chi sta usando processore, memoria e scheda video, che cosa non va, che cosa occupa il disco.
import { Tr, IT } from './lingua.js';
import { h, api, cambia, icona, avviso } from './dom.js'; import { finestra, chiediDi, A } from './main.js';
const G = 2 ** 30, peso = b => b >= 10 * G ? Math.round(b / G) + ' GB' : b >= G ? (b / G).toFixed(1).replace('.', IT ? ',' : '.') + ' GB' : Math.round(b / 2 ** 20) + ' MB', MISURE = { cpu: Tr('Processore'), ram: Tr('Memoria'), vram: Tr('Memoria video') };
const barra = (nome, f, valore, sotto) => h('li', { style: `--q:${Math.max(0.5, Math.min(100, f * 100)).toFixed(1)}%` }, h('span', {}, nome, sotto && h('small', {}, sotto)), h('b', {}, valore), h('i'));
export function diagnosi(da = 'cpu') {
  let che = da, ultima, giro; const segni = h('ul.segni', {}, h('li', {}, Tr('Ascolto il PC per un secondo e mezzo…'))), scelta = h('div.segmenti', { role: 'group', 'aria-label': Tr('Che cosa guardare') }), lista = h('ul.barre'), piede = h('p.nota'), disco = h('button', { onclick: () => spazio() }, Tr('Che cosa occupa il disco')), corpo = h('div.diagnosi', {}, segni, scelta, lista, piede, h('div.riga', {}, disco, h('button.primo', { onclick: () => { d.close(); chiediDi(Tr('Fai una diagnostica del PC e dimmi che cosa conviene fare.'), true); } }, Tr`Chiedi a ${A.cfg.agenti.find(a => a.id === A.cfg.agente).nome}`)));
  const d = finestra(Tr('Diagnostica'), corpo); d.addEventListener('close', () => clearTimeout(giro));
  const disegna = () => {
    const { sistema: s, programmi: p } = ultima, tutto = { cpu: 100, ram: s.ram, vram: s.gpu?.vram }[che]; cambia(scelta, Object.entries(MISURE).filter(([k]) => k !== 'vram' || s.gpu).map(([k, t]) => h('button', { 'aria-pressed': String(k === che), onclick: () => { che = k; disegna(); } }, t)));
    cambia(segni, ultima.segni.length ? ultima.segni.map(x => h('li', { 'data-p': x.peso }, h('i'), x.testo)) : h('li', { 'data-p': 'ok' }, h('i'), Tr('Niente da segnalare: il PC sta bene')));
    const l = p.filter(x => x[che] > (che === 'cpu' ? 0.2 : 2 ** 26)).sort((a, b) => b[che] - a[che]).slice(0, 7); cambia(lista, l.length ? l.map(x => barra(x.nome, x[che] / tutto, che === 'cpu' ? (x.cpu < 1 ? '<1' : Math.round(x.cpu)) + '%' : peso(x[che]), x.parti > 1 ? Tr`${x.parti} processi` : '')) : h('li.vuoto', {}, Tr('Nessuno la sta usando in modo rilevante')));
    piede.textContent = che === 'cpu' ? Tr`In tutto ${s.cpu}% di ${s.core} core${s.gradi ? Tr`, ${s.gradi} gradi` : ''}` : che === 'ram' ? Tr`${peso(s.ramUsata)} in uso su ${peso(s.ram)}${s.scambio > G ? Tr`, altri ${peso(s.scambio)} parcheggiati sul disco` : ''}` : Tr`${peso(s.gpu.vramUsata)} in uso su ${peso(s.gpu.vram)}, ${Math.round(s.gpu.gradi)} gradi`;
  };
  const leggi = async () => { try { const r = await api('diagnosi'); if (!corpo.isConnected || giro === null) return; ultima = r; disegna(); giro = setTimeout(leggi, 3000); } catch (e) { if (corpo.isConnected) cambia(segni, h('li', { 'data-p': 2 }, h('i'), e.message)); } }; leggi();
  /** Il disco si misura solo se lo chiedi: con molti file ci vuole mezzo minuto. */
  async function spazio() {
    clearTimeout(giro); giro = null; disco.disabled = true; cambia(scelta); cambia(lista, h('li.vuoto', {}, Tr('Misuro le cartelle, ci vuole circa mezzo minuto…'))); piede.textContent = '';
    try { const r = await api('diagnosi', { che: 'spazio' }), max = r.totale || r.voci[0]?.byte || 1; if (!corpo.isConnected) return; cambia(segni, h('li', { 'data-p': r.libero / r.disco < 0.1 ? 2 : 'ok' }, h('i'), Tr`${peso(r.libero)} liberi su ${peso(r.disco)}`)); cambia(lista, r.voci.map(v => barra(v.nome, v.byte / max, peso(v.byte), v.dentro.map(x => `${x.nome} ${peso(x.byte)}`).join(', ')))); piede.textContent = Tr`La tua cartella personale: ${r.intero ? peso(r.totale) : Tr('conto interrotto dopo un minuto e mezzo')}${r.modelli?.quanti ? Tr`. I ${r.modelli.quanti} modelli di Ollama: ${peso(r.modelli.byte)}` : ''}`; } catch (e) { avviso(e.message, 'male'); }
    cambia(disco, Tr('Torna ai programmi')); disco.disabled = false; disco.onclick = () => { cambia(disco, Tr('Che cosa occupa il disco')); disco.onclick = () => spazio(); giro = 0; leggi(); };
  }
}
