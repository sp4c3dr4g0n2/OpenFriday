// La plancia: ogni monitor mostra una zona. "macchina" è il PC, "ponte" è l'agente, "giornata" è ciò che è successo e ciò che arriva.
import { Tr } from './lingua.js';
import { h, $, api, icona, prova } from './dom.js'; import { diAgente, tinte, veste } from './tinte.js'; import { fili } from './fili.js';
import { macchina } from './plancia-macchina.js'; import { giornata } from './plancia-giornata.js'; import { ponte } from './plancia-ponte.js';
const Q = new URLSearchParams(location.search), FINESTRA = Q.has('finestra'), NOMI = { macchina: Tr('Il PC'), ponte: Tr('Il ponte'), giornata: Tr('La giornata') }, zona = NOMI[Q.get('zona')] ? Q.get('zona') : 'ponte', lato = Q.get('lato') || '';
let n = 0; /** La pagina non comanda la finestra: glielo chiede cambiando l'àncora dell'indirizzo. */ const verso = x => { location.hash = `${x}-${++n}`; };
const S = { zona, lato, finestra: FINESTRA, verso, cfg: null, locale: false, gruppi: {}, regioni: [], agente: id => S.cfg.agenti.find(a => a.id === (id || S.cfg.agente)) || S.cfg.agenti[0], tinta: id => tinte(diAgente(S.agente(id))) };
const testata = (...f) => h('header.pl-testata', {}, h('nav.zone', { 'aria-label': Tr('Zone della plancia') }, Object.entries(NOMI).map(([k, t]) => h('a', { href: `?zona=${k}&lato=${lato}${FINESTRA ? '&finestra' : ''}`, 'aria-current': String(k === zona) }, t))), ...f,
  FINESTRA ? h('div.fuori', {}, h('button', { title: Tr('Chiude solo questa finestra: le altre restano'), onclick: () => verso('plancia=via') }, Tr('Libera questo monitor')), h('button', { title: 'Esc', onclick: () => verso('plancia=chiudi') }, icona('chiudi'), Tr('Chiudi la plancia'))) : h('div.fuori', {}, h('a.bottone', { href: '/' }, Tr('Torna a OpenFriday'))));
S.testata = testata; const vesti = () => { const t = S.tinta(); veste(t); z?.tema?.(t); F?.misura(); };
let z, F, primo = true; function canale() {
  const w = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/eventi`);
  w.onopen = () => { document.body.classList.remove('staccato'); if (!primo) location.reload(); primo = false; }; w.onclose = () => { document.body.classList.add('staccato'); setTimeout(canale, 1500); };
  w.onmessage = m => { const e = JSON.parse(m.data); if (/^(battito:|briefing$)/.test(e.conv) && ['messaggio', 'giro', 'stato', 'testo', 'pensiero', 'errore'].includes(e.tipo)) return; if (e.tipo === 'config') { const p = S.cfg.agente + JSON.stringify(S.cfg.agenti.map(a => [a.tema, a.colori])); S.cfg = e.config; if (e.assegnazione) S.assegnazione = e.assegnazione; if (p !== S.cfg.agente + JSON.stringify(S.cfg.agenti.map(a => [a.tema, a.colori]))) vesti(); } try { z.su[e.tipo]?.(e); z.su['*']?.(e); } catch (x) { console.error(e.tipo, x); } };
}
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || !FINESTRA || document.querySelector('dialog[open]')) return; if (z.esc?.()) return; verso('plancia=chiudi'); });
addEventListener('plancia', ({ detail }) => z?.vicino?.(detail));
(async () => {
  const g = location.hash.match(/^#g=([\w-]+)/)?.[1]; if (g) { sessionStorage.g = g; history.replaceState(null, '', location.pathname + location.search); } let d;
  for (;;) { try { if (sessionStorage.g) await api('entra', { gettone: sessionStorage.g }); d = await api('avvio'); break; } catch (e) { if (e.password) { location.href = '/'; return; } await new Promise(r => setTimeout(r, 1500)); } }
  Object.assign(S, { cfg: d.config, locale: d.locale, regioni: d.regioni, assegnazione: d.assegnazione, avvio: d }); S.gruppi = Object.fromEntries((await api('strumenti')).map(t => [t.nome, t.gruppo])); document.title = Tr`Plancia di OpenFriday · ${NOMI[zona]}`; document.body.dataset.zona = zona; document.body.dataset.lato = lato; veste(S.tinta());
  z = await { macchina, giornata, ponte }[zona](S, $('#plancia'), () => F); F = fili({ zona, lato, centro: z.centro }); vesti(); canale(); requestAnimationFrame(() => { F.pronti(); document.body.classList.add('pronta'); window.__pronta = true; }); new ResizeObserver(() => F.misura()).observe($('#plancia'));
})();
