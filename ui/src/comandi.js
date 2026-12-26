// Ctrl+K: ogni funzione raggiungibile scrivendo due lettere.
import { Tr } from './lingua.js';
import { h, cambia, api, prova } from './dom.js';
const norma = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export function punteggio(q, t) { q = norma(q).trim(); t = norma(t); if (!q) return 1; if (t.startsWith(q)) return 100; if (t.includes(' ' + q)) return 80; if (t.includes(q)) return 60; return q.split(/\s+/).every(p => t.includes(p)) ? 40 : 0; }
export function comandi(finestra, voci, chiedi) {
  let l = [], i = 0, turno = 0; const lista = h('div.comandi', { role: 'listbox', id: 'lista-comandi' }), q = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'lista-comandi', 'aria-label': Tr('Cerca un comando o una chat'), placeholder: Tr('Cerca un comando, una chat, oppure fai una domanda'), autocomplete: 'off', spellcheck: false });
  const d = finestra(Tr('Comandi'), h('div.tavolozza', {}, q, lista)), vai = x => { d.close(); prova(x.fai)(); };
  const segna = () => { [...lista.querySelectorAll('[role=option]')].forEach((b, k) => { b.setAttribute('aria-selected', k === i); if (k === i) { b.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', b.id); } }); };
  const disegna = chat => { const t = q.value.trim(); l = voci.map(v => ({ ...v, p: punteggio(t, v.nome + ' ' + (v.alias || '')) * (v.tipo === Tr('Impostazioni') ? 0.7 : 1) })).filter(v => v.p).sort((a, b) => b.p - a.p).slice(0, 9); l.push(...chat.slice(0, 6).map(c => ({ nome: c.titolo || Tr('Nuova chat'), tipo: 'Chat', fai: () => chiedi.apri(c.id) }))); if (t) l.push({ nome: Tr`Chiedi: ${t}`, tipo: Tr('Nuova chat'), fai: () => chiedi.nuova(t) }); i = 0; cambia(lista, l.map((x, k) => h('button', { role: 'option', id: 'cmd-' + k, tabIndex: -1, onclick: () => vai(x), onpointermove: () => { if (i !== k) { i = k; segna(); } } }, h('span', {}, x.nome), h('small', {}, x.tasti || x.tipo || '')))); segna(); };
  q.addEventListener('input', () => { const n = ++turno, t = q.value.trim(); disegna([]); if (t.length > 1) setTimeout(async () => { if (n !== turno) return; const c = await api('conversazioni', { cerca: t }).catch(() => []); if (n === turno && d.open) { const k = i; disegna(c); i = Math.min(k, l.length - 1); segna(); } }, 140); });
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; segna(); } else if (e.key === 'Enter' && l[i]) { e.preventDefault(); vai(l[i]); } });
  disegna(chiedi.recenti()); q.focus();
}
