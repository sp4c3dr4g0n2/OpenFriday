// Le liste nella sezione Agenda: si spuntano, si allungano, si svuotano. Le stesse di voce, telefono e Telegram.
import { Tr } from './lingua.js';
import { h, cambia, icona, api, avviso, prova } from './dom.js';
import { conferma } from './main.js';
const dove = h('div.liste'), titolo = n => n[0].toUpperCase() + n.slice(1); let tutte = [];
const chiama = (nome, dati) => prova(() => api(nome, dati));
function scheda(l) {
  const campo = h('input', { placeholder: Tr('Aggiungi: latte, uova'), 'aria-label': Tr`Aggiungi a ${l.nome}`, 'data-lista': l.id, maxLength: 300 }), fatte = l.voci.filter(v => v.fatta).length;
  return h('section.lista-cose', { 'aria-label': Tr('Lista ') + l.nome }, h('header', {}, h('b', {}, titolo(l.nome)), h('small', {}, l.voci.length - fatte || ''), h('span.spazio'), fatte ? h('button.piccolo', { title: Tr('Toglie dalla lista ciò che hai già spuntato'), onclick: chiama('svuota_lista', { id: l.id, fatte: true }) }, Tr('Togli i fatti')) : null, h('button.icona', { title: Tr('Elimina la lista'), 'aria-label': Tr('Elimina la lista ') + l.nome, onclick: prova(async () => { if (!l.voci.length || await conferma(Tr`Eliminare la lista "${l.nome}" con ${l.voci.length === 1 ? Tr('la sua voce') : Tr`le sue ${l.voci.length} voci`}?`, Tr('Elimina'))) await api('elimina_lista', { id: l.id }); }) }, icona('cestino'))),
    l.voci.length ? h('ul', {}, l.voci.map(v => h('li', { class: v.fatta ? 'fatta' : '' }, h('label', {}, h('input', { type: 'checkbox', checked: v.fatta, onchange: e => chiama('spunta_voce', { id: v.id, si: e.target.checked })() }), h('span', {}, v.testo)), h('button.icona', { title: Tr('Togli'), 'aria-label': Tr('Togli ') + v.testo, onclick: chiama('togli_voce', { id: v.id }) }, icona('chiudi'))))) : null,
    h('form', { onsubmit: async e => { e.preventDefault(); const t = campo.value.trim(); if (!t) return; campo.value = ''; try { await api('aggiungi_lista', { nome: l.nome, voci: t }); dove.querySelector(`[data-lista="${l.id}"]`)?.focus(); } catch (er) { campo.value = t; avviso(er.message, 'male'); } } }, campo));
}
export function aggiorna(l) { tutte = l; const a = document.activeElement, id = dove.contains(a) && a.dataset?.lista, scritto = id && a.value; const nuova = h('input', { placeholder: Tr('Nuova lista: valigia'), 'aria-label': Tr('Nome della nuova lista'), maxLength: 40 });
  cambia(dove, h('h3.titoletto', {}, Tr('Liste')), tutte.map(scheda), h('form.riga', { onsubmit: async e => { e.preventDefault(); const n = nuova.value.trim(); if (!n) return; try { const x = await api('crea_lista', { nome: n }); dove.querySelector(`[data-lista="${x.id}"]`)?.focus(); } catch (er) { avviso(er.message, 'male'); } } }, nuova, h('button', { type: 'submit' }, Tr('Crea')))); if (id) { const c = dove.querySelector(`[data-lista="${id}"]`); if (c) { c.value = scritto; c.focus(); } } }
export const liste = () => dove;
