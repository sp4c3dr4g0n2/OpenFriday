// Che cosa il cervello ha imparato dai propri errori: si legge, si capisce perché, si torna indietro.
import { Tr, LOC } from './lingua.js';
import { h, cambia, api, avviso } from './dom.js';
import { A } from './main.js';
import { interr, az } from './impostazioni.js';
const giorno = t => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'long' }), nome = r => A.regioni.find(x => x.id === r)?.nome || r;
/** "Provate su 3 lavori: meglio in 2, uguali in 1." */
function prove(m) { const n = m.prove.length, c = v => m.prove.filter(p => Math.sign(p.voto) === v).length, l = [[c(1), Tr('meglio')], [c(0), Tr('uguali')], [c(-1), Tr('peggio')]].filter(([k]) => k).map(([k, t]) => n === 1 ? t : k === n ? Tr`${t} in tutti` : Tr`${t} in ${k}`); return n ? Tr`Provate su ${n === 1 ? Tr('un lavoro') : n + Tr(' lavori')}: ${l.join(', ')}.` : ''; }
export async function imparato(dove) {
  const s = await api('miglioramenti'), im = Object.entries(A.cfg.cervello.imparato || {}), dis = () => { if (dove.isConnected) return imparato(dove); }; document.removeEventListener('migliora', dove._ridisegna); document.addEventListener('migliora', dove._ridisegna = () => dove.isConnected ? dis().catch(() => {}) : document.removeEventListener('migliora', dove._ridisegna));
  const inCorso = s.inCorso && h('p', { role: 'status' }, s.inCorso.fase === 'prova' ? Tr`${nome(s.inCorso.regione)}: provo le istruzioni nuove sul lavoro ${s.inCorso.fatti + 1} di ${s.inCorso.totale}…` : Tr`${nome(s.inCorso.regione)}: cerco istruzioni migliori…`), scartate = s.storia.filter(m => ['scartata', 'nessuna'].includes(m.esito)).slice(0, 3);
  cambia(dove, interr(A.cfg.cervello.migliora !== false, Tr('Correggi in automatico le istruzioni delle parti che sbagliano'), x => api('cervello', { migliora: x })), h('p.nota', {}, Tr('Quando una parte sbaglia più volte, o la fai rifare tu, cerca un\'istruzione migliore. La prova insieme a quella vecchia sugli stessi lavori e la tiene solo se i risultati sono migliori. Lo fa quando il PC è libero, e durante le prove legge e cerca senza modificare nulla.')), inCorso,
    im.map(([r, x]) => { const m = s.storia.find(y => y.regione === r && y.testo === x.testo); return h('div.imparata', {}, h('b', {}, nome(r)), h('p', {}, x.testo), h('small', {}, [Tr`Dal ${giorno(x.quando)}.`, m?.perche, m && prove(m)].filter(Boolean).join(' ')), az(Tr('Torna a prima'), async () => { await api('indietro_miglioria', { regione: r }); avviso(Tr('Rimesse le istruzioni di prima')); setTimeout(dis, 150); })); }),
    !s.inCorso && Object.entries(s.lezioni).map(([r, n]) => h('div.riga', {}, h('span', {}, Tr`${nome(r)}: ${n === 1 ? Tr('un errore') : n + Tr(' errori')} da cui imparare`), az(Tr('Prova adesso'), () => api('migliora_adesso', { regione: r })))),
    scartate.length > 0 && h('small', {}, Tr('Tentativi senza esito: ') + scartate.map(m => `${nome(m.regione)}, ${giorno(m.quando)}${m.esito === 'nessuna' ? Tr(' (nessuna causa comune)') : ''}`).join('; ') + '.'));
}
