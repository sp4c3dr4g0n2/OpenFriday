// Che cosa è cambiato con gli ultimi aggiornamenti. Ogni voce ha un pulsante che porta a provarla: un elenco da leggere non serve a nessuno.
import { Tr } from './lingua.js';
import { h, api, icona, prova } from './dom.js';
/** `vai` sa raggiungere le parti dell'interfaccia: scrivi, vista, impostazioni, apri. */
export async function novita(finestra, vai) {
  const s = await api('novita'), nuove = s.lista.filter(x => x.nuova), prime = nuove.length ? nuove : s.lista.slice(0, 1), altre = s.lista.filter(x => !prime.includes(x)); let d;
  const voce = ({ nome, testo, prova: p }) => h('li', {}, h('div', {}, h('b', {}, nome), h('p', {}, testo)), p && h('button', { type: 'button', 'aria-label': Tr('Prova: ') + nome, onclick: prova(async () => { d.close(); await vai(p); }) }, p.scrivi || p.apri ? Tr('Prova') : Tr('Apri'))), blocco = x => h('section', {}, h('h3', {}, x.titolo, h('small', {}, x.v)), h('ul', {}, x.voci.map(voce)));
  d = finestra(Tr('Novità'), h('div.dettaglio.novita', {}, h('p.nota', {}, nuove.length ? Tr`Versione ${s.versione}. Ecco che cosa è cambiato da quando hai guardato l'ultima volta.` : Tr`Versione ${s.versione}. Hai già visto tutto: qui sotto c'è l'ultima novità.`), prime.map(blocco), altre.length > 0 && h('details', {}, h('summary', {}, Tr('Versioni precedenti')), altre.map(blocco))), 'novita-largo'); api('novita_viste').catch(() => {}); return d;
}
