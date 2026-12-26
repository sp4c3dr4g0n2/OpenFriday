// Lo squillo e i comandi durante una telefonata con Fryday.
import { Tr } from './lingua.js';
import { h, icona, api, avviso, prova } from './dom.js';
import { veste } from './tinte.js';
let aperto, suono;
/** Due note che si ripetono finché qualcuno risponde. Il telefono vibra allo stesso ritmo. */
function squillo() {
  let c; try { c = new AudioContext(); } catch { return () => {}; } let vivo = true;
  const giro = () => { if (!vivo) return; navigator.vibrate?.([350, 120, 350]); if (c.state === 'suspended') c.resume().catch(() => {}); if (c.state === 'running') for (const [f, t] of [[587, 0], [880, .16], [587, .42], [880, .58]]) { const o = c.createOscillator(), g = c.createGain(), i = c.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(.22, i + .02); g.gain.exponentialRampToValueAtTime(.001, i + .3); o.connect(g).connect(c.destination); o.start(i); o.stop(i + .32); } };
  giro(); const t = setInterval(giro, 2200); return () => { vivo = false; clearInterval(t); navigator.vibrate?.(0); c.close(); };
}
/** La campanella di un timer: tre rintocchi, tre volte. Un clic ovunque la ferma. */
export function campanella() {
  let c; try { c = new AudioContext(); } catch { return; } let n = 0, t; const basta = () => { clearInterval(t); removeEventListener('pointerdown', basta, true); removeEventListener('keydown', basta, true); setTimeout(() => c.close().catch(() => {}), 60); }, giro = () => { if (++n > 3) return basta(); if (c.state === 'suspended') c.resume().catch(() => {}); navigator.vibrate?.([120, 80, 120]); for (const [f, k] of [[784, 0], [988, .18], [1319, .36]]) { const o = c.createOscillator(), g = c.createGain(), i = c.currentTime + k; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(.2, i + .01); g.gain.exponentialRampToValueAtTime(.001, i + .9); o.connect(g).connect(c.destination); o.start(i); o.stop(i + .95); } };
  giro(); t = setInterval(giro, 2000); addEventListener('pointerdown', basta, true); addEventListener('keydown', basta, true);
}
export function smetti(id) { if (!aperto || id && aperto.dataset.id !== id) return; suono?.(); suono = null; aperto.remove(); aperto = null; }
/** Il fuoco va al riquadro e non ai pulsanti: chi sta scrivendo non deve rispondere per sbaglio con la barra spaziatrice. */
function schermata(id, titolo, testo, pulsanti) { smetti(); aperto = h('dialog.squillo', { role: 'alertdialog', oncancel: e => e.preventDefault(), 'aria-label': titolo, tabIndex: -1 }, h('div.scheda-squillo', {}, h('span.onda', { 'aria-hidden': 'true' }, icona('telefono')), h('h2', {}, titolo), h('p', {}, testo), h('div.riga', {}, pulsanti))); aperto.dataset.id = id; document.body.append(aperto); aperto.showModal(); aperto.focus(); }
/** Chi chiama si riconosce anche dal colore, qualunque agente sia in uso. */
export function arriva(e, rispondi, vestito) {
  const b = (t, c, f) => h('button', { class: c, onclick: () => { smetti(); prova(f)(); } }, t);
  schermata(e.id, Tr`${e.nome} ti chiama`, e.motivo, [b(Tr('Rifiuta'), 'rifiuta', () => api('rifiuta', { id: e.id })), b(Tr('Tra 10 minuti'), '', async () => { await api('rifiuta', { id: e.id, minuti: 10 }); avviso(Tr('Ti richiamo tra 10 minuti')); }), b(Tr('Rispondi'), 'rispondi', () => rispondi(e.id))]); veste(vestito, aperto); aperto.classList.add('tinta'); suono = squillo();
}
/** Aperta da un collegamento la pagina non può accendere l'audio da sola: serve un tocco. */
export const proponi = (nome, chiama) => schermata('mia', Tr`Chiama ${nome}`, Tr('La voce passa dal tuo PC. Non usa la rete telefonica.'), [h('button', { onclick: () => smetti() }, Tr('Annulla')), h('button.rispondi', { onclick: () => { smetti(); prova(chiama)(); } }, Tr('Chiama'))]);
/** Durata, microfono e chiusura. Lo schermo resta acceso, altrimenti il telefono sospende la pagina e la voce si interrompe. */
export function comandi(dove, { nome, muto, chiudi }) {
  const inizio = Date.now(), t = h('time', {}, '0:00'), m = h('button', { 'aria-pressed': 'false', onclick: () => { const si = m.getAttribute('aria-pressed') !== 'true'; m.setAttribute('aria-pressed', String(si)); m.lastChild.textContent = si ? Tr('Microfono spento') : Tr('Microfono'); muto(si); } }, icona('mic'), h('span', {}, Tr('Microfono'))), e = h('div.in-linea', { role: 'group', 'aria-label': Tr('Chiamata con ') + nome }, h('span.con', {}, nome, t), m, h('button.rifiuta', { onclick: chiudi }, Tr('Chiudi')));
  const k = setInterval(() => { const s = Math.floor((Date.now() - inizio) / 1000); t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000); let blocco; const sveglio = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then(b => blocco = b).catch(() => {}); sveglio(); document.addEventListener('visibilitychange', sveglio);
  dove.append(e); document.body.classList.add('al-telefono'); return () => { clearInterval(k); document.removeEventListener('visibilitychange', sveglio); blocco?.release().catch(() => {}); e.remove(); document.body.classList.remove('al-telefono'); };
}
