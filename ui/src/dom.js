import { Tr, IT } from './lingua.js';
export function h(tag, p = {}, ...figli) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div'); if (cl.length) e.className = cl.join(' ');
  for (const [k, v] of Object.entries(p || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className += ' ' + v; else if (k in e && !['list', 'form'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  metti(e, figli); return e;
}
export const metti = (e, f) => { for (const x of f.flat(9)) if (x !== null && x !== undefined && x !== false) e.append(x); return e; };
export const cambia = (e, ...f) => { e.replaceChildren(); return metti(e, f); };
export const $ = s => document.querySelector(s);
const I = {
  atomo: 'M12 10.800a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400M4.500 5.500a1.500 1.500 0 1 0 .01 0M19 7a1.500 1.500 0 1 0 .01 0M7 18.500a1.500 1.500 0 1 0 .01 0M17.500 17a1.500 1.500 0 1 0 .01 0M5.700 7.900l5 3.500M17.700 9.200l-4.500 2.300M8 18.800l3.200-5.700M16.500 17.300l-3.500-4.300',
  cubo: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
  muto: 'M4 10v4h3l5 4V6L7 10zM16 9.500l5 5M21 9.500l-5 5', prec: 'M18 6l-9 6 9 6zM6 6v12', succ: 'M6 6l9 6-9 6zM18 6v12',
  telefono: 'M7 4l3 4-2 2.500c1 2.500 3 4.500 5.500 5.500L16 14l4 3-1.500 3C11 20 4 13 4 5.500z',
  ripeti: 'M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4', matita: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', lente: 'M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M15.500 15.500L20 20', ramo: 'M7 5v14M7 12c6 0 10-1 10-7M14 7l3-3 3 3', spilla: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', scarica: 'M12 4v11M7 11l5 5 5-5M5 20h14', finestra: 'M5 5h14v14H5zM14 5h5v5M19 5l-7 7',
  stella: 'M12 4l2.300 5.200 5.700.500-4.300 3.700 1.300 5.600-5-3-5 3 1.300-5.600L4 9.700l5.700-.500z', spunta: 'M4 12.500l5 5L20 6.500', mira: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M12 2v4M12 18v4M2 12h4M18 12h4', chat: 'M4 5h16v11H10l-4 4v-4H4z', cartella: 'M4 6h6l2 2h8v11H4z', agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', fulmine: 'M13 3L6 13h5l-1 8 8-11h-5z', libro: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14', storia: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2', foglio: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', indietro: 'M19 12H5M11 6l-6 6 6 6', su: 'M12 19V5M6 11l6-6 6 6', giu: 'M12 5v14M6 13l6 6 6-6', detta: 'M4 6h9M4 11h6M4 16h5M17 4a2 2 0 0 1 2 2v5a2 2 0 0 1-4 0V6a2 2 0 0 1 2-2zM12.500 11a4.500 4.500 0 0 0 9 0M17 15.500V20', foto: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z',
  monitor: 'M3 6h5v9H3zM9.500 5h5v11h-5zM16 6h5v9h-5zM12 16v3M9 19h6', avvia: 'M8 5l11 7-11 7z', graffetta: 'M19 11l-7.5 7.5a4 4 0 0 1-5.7-5.7L14 4.6a2.7 2.7 0 0 1 3.8 3.8L9.6 16.6a1.3 1.3 0 0 1-1.9-1.9L15 7.5', comandi: 'M4 6h16v12H4zM8 10l2.5 2L8 14M12.5 14.5H16',
  occhio: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', tastiera: 'M3 7h18v10H3zM7 10.500h.01M11 10.500h.01M15 10.500h.01M8 14h8',
  lucchetto: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', invia: 'M5 12h14M13 6l6 6-6 6', cuore: 'M3 12h4l2-5 4 11 3-8 1.5 2H21', suona: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', pausa: 'M9 6v12M15 6v12', mic: 'M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21', chiudi: 'M6 6l12 12M18 6L6 18', piu: 'M12 5v14M5 12h14', immagine: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', ingranaggio: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z', lista: 'M4 6h16M4 12h16M4 18h10', cestino: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', orecchio: 'M4 12h2M8 8v8M12 5v14M16 8v8M20 12h-2', largo: 'M9 5L4 12l5 7M15 5l5 7-5 7', copia: 'M8 8h12v12H8zM4 16V4h12', cerca: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20',
};
export function icona(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ic'); p.setAttribute('d', I[n]); s.append(p); return s; }
export async function api(nome, dati = {}) {
  const r = await fetch('/api/' + nome, { method: 'POST', headers: { 'x-friday': '1', 'content-type': 'application/json' }, body: JSON.stringify(dati) }).catch(() => { throw new Error(Tr('OpenFriday non risponde')); });
  const j = await r.json().catch(() => ({ errore: Tr('OpenFriday ha dato una risposta incompleta: riprova') })); if (r.status === 401 && nome !== 'entra') { const e = new Error(j.errore); e.accesso = true; e.password = j.password; throw e; } if (!j.ok) throw new Error(j.errore || Tr('Errore')); return j.dati;
}
export function avviso(testo, tipo = '', apri) {
  let c = $('#avvisi'); if (!c) document.body.append(c = h('div', { id: 'avvisi', role: 'status', popover: 'manual' })); for (const x of [...c.children]) if (x.textContent === testo) x.remove(); // lo stesso avviso si rinnova, non si ripete
  const a = apri ? h('button.avviso', { class: tipo, title: Tr('Apri'), onclick: () => { a.remove(); apri(); } }, testo) : h('div.avviso', { class: tipo }, testo); c.append(a);
  // Le finestre aperte stanno in un piano che lo z-index non raggiunge: l'avviso va riportato sopra ogni volta.
  if (c.showPopover) { if (c.matches(':popover-open')) c.hidePopover(); c.showPopover(); } setTimeout(() => { a.remove(); if (!c.children.length && c.matches?.(':popover-open')) c.hidePopover(); }, tipo ? 9000 : 4000);
}
export const prova = f => async (...a) => { try { return await f(...a); } catch (e) { avviso(e.message, 'male'); } };
/** Sul telefono il gesto "indietro" chiude ciò che è aperto davanti, invece di uscire dall'app. */
export const conIndietro = chiudi => { if (!window.CloseWatcher || !matchMedia('(pointer:coarse)').matches) return () => {}; try { const w = new CloseWatcher(); w.onclose = chiudi; return () => w.destroy(); } catch { return () => {}; } };
export const gb = b => (b / 1073741824).toFixed(1).replace('.', IT ? ',' : '.');
