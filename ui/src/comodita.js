// Piccole cose che fanno risparmiare tempo: menu "/", modifiche ai file, esportazione, bozze.
import { Tr, LOC } from './lingua.js';
import { h, cambia, icona, api, avviso, prova } from './dom.js';
import { A, finestra, conferma } from './main.js';
import { punteggio } from './comandi.js';
/** Scrivendo "/" compaiono frasi pronte e skill. Restituisce il gestore dei tasti. */
export function menuBarra(testo, dove) {
  let l = [], i = 0, skill; const m = h('div.barra-menu', { role: 'listbox', 'aria-label': Tr('Frasi pronte, moduli e skill'), hidden: true }); dove.prepend(m);
  const segna = () => [...m.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); if (k === i) b.scrollIntoView({ block: 'nearest' }); }), chiudi = () => { m.hidden = true; l = []; };
  const usa = x => { testo.value = x.testo; chiudi(); testo.focus(); testo.setSelectionRange(testo.value.length, testo.value.length); testo.dispatchEvent(new Event('input')); };
  const aggiorna = async () => { const q = testo.value.match(/^\/([^\n]{0,30})$/)?.[1]; if (q === undefined) return chiudi(); skill ||= await api('skill').catch(() => []); if (!testo.value.startsWith('/')) return chiudi();
    l = [{ nome: Tr('Ricerca approfondita'), dove: Tr('Legge molte pagine e scrive una relazione'), testo: Tr('Fai una ricerca approfondita su: ') }, ...(A.cfg.frasi || []).map(f => ({ nome: f.nome, dove: Tr('Frase pronta'), testo: f.testo + ' ' })), ...(A.moduli || []).map(m => ({ nome: m.nome, dove: Tr('Modulo del cervello'), testo: Tr`Chiedi a ${m.nome}: ` })), ...skill.filter(s => !s.spenta).map(s => ({ nome: s.nome, dove: Tr('Skill'), testo: Tr`Usa la skill "${s.nome}": ` }))].map(x => ({ ...x, p: punteggio(q, x.nome) })).filter(x => x.p).sort((a, b) => b.p - a.p).slice(0, 8); i = 0; m.hidden = !l.length; cambia(m, l.map(x => h('button', { role: 'option', type: 'button', onclick: () => usa(x) }, h('span', {}, x.nome), h('small', {}, x.dove)))); segna(); };
  testo.addEventListener('input', aggiorna); testo.addEventListener('blur', () => setTimeout(chiudi, 150));
  return e => { if (m.hidden || !l.length) return false; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { i = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; segna(); } else if (e.key === 'Enter' || e.key === 'Tab') usa(l[i]); else if (e.key === 'Escape') chiudi(); else return false; e.preventDefault(); e.stopPropagation(); return true; };
}
export async function modifiche() {
  const c = h('div.dettaglio'), dis = async () => { const l = await api('copie'); cambia(c, h('p', {}, Tr('Ogni file che OpenFriday riscrive viene prima copiato. Da qui torni alla versione di prima.')), l.length ? h('ul.elenco', {}, l.map(x => h('li', {}, h('span', {}, x.percorso.split('/').at(-1)), h('small', {}, `${x.percorso} · ${new Date(x.quando).toLocaleString(LOC)}${x.copia ? '' : Tr(' · file nuovo')}`), h('div.riga', {}, x.annullata ? h('small', {}, Tr('annullata')) : h('button', { onclick: prova(async () => { if (!x.copia && !await conferma(Tr`Spostare ${x.percorso} nel cestino? Prima di questa modifica non esisteva.`, Tr('Sposta nel cestino'))) return; avviso(await api('annulla_modifica', { id: x.id })); dis(); }) }, x.copia ? Tr('Ripristina la versione di prima') : Tr('Togli il file')))))) : h('p.vuoto', {}, Tr('Nessuna modifica ai file.'))); };
  finestra(Tr('Modifiche ai file'), c); await dis();
}
export function esporta(conv) {
  const t = `# ${conv.titolo || 'Chat'}\n\n` + conv.messaggi.map(m => `**${m.ruolo === 'user' ? Tr('Tu') : A.cfg.agenti.find(a => a.id === conv.agente)?.nome || 'Friday'}** · ${new Date(m.quando).toLocaleString(LOC)}\n\n${m.testo}`).join('\n\n---\n\n') + '\n';
  const a = h('a', { href: URL.createObjectURL(new Blob([t], { type: 'text/markdown' })), download: (conv.titolo || 'chat').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) + '.md' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const K = id => 'bozza:' + (id || 'nuova');
export const bozza = { leggi: id => localStorage.getItem(K(id)) || '', salva: (id, t) => t.trim() ? localStorage.setItem(K(id), t) : localStorage.removeItem(K(id)) };
