// Il cervello al lavoro, sotto la risposta. Ogni parte si legge, si corregge, si ferma o passa a un altro modello da sola.
import { Tr } from './lingua.js';
import { h, cambia, icona, api, prova } from './dom.js';
import { rendi } from './testo.js';

const piani = new Map(), quadri = new Set();   // id del piano → stato; quadri disegnati adesso
const VIVE = new Set(['attesa', 'corre']), FA = { ricerca: Tr('Cerca'), ragione: Tr('Ragiona'), codice: Tr('Scrive codice'), critico: Tr('Controlla'), memoria: Tr('Cerca nei ricordi'), visione: Tr('Guarda'), sub: Tr('Lavora') };
let regioni = [], servizi = {}, modelli, quando = 0; export const prepara = (r, p) => { regioni = r; servizi = p; };
const nomeR = id => id === 'sub' ? Tr('Subagente') : regioni.find(r => r.id === id)?.nome || id, chi = rif => { if (!rif) return ''; const id = rif.slice(0, rif.indexOf(':')); return id === 'ollama' ? Tr('sul PC') : id === 'gemini' ? 'Gemini' : servizi[id]?.nome || id; };
const secondi = ms => ms < 1000 ? '1 s' : ms < 90e3 ? Math.round(ms / 1000) + ' s' : `${Math.floor(ms / 60e3)} min ${Math.round(ms % 60e3 / 1000)} s`;
export const lavora = k => !!k?.parti.some(p => VIVE.has(p.stato)), conRegioni = k => !!k?.parti.some(p => p.regione !== 'sub'), pronte = k => k.parti.filter(p => p.stato === 'fatta').length, conto = k => { const p = pronte(k); return Tr`${p === 1 ? '1 parte pronta' : Tr`${p} parti pronte`} su ${k.parti.length}`; };

export function registra(k) { const v = piani.get(k.id); if (v && !k.nuovo && lavora(v) && !lavora(k)) return v; const n = Object.assign(v || { strumenti: {} }, k); piani.set(k.id, n); disegna(n); return n; }
/** Una parte è cambiata: si ridisegna solo la sua riga. */
export function parte(e) { const k = piani.get(e.piano); if (!k) return null; k.msg ??= e.msg; if (e.msg) k.msg = e.msg; k.parti[e.parte.n] = e.parte; if (e.parte.stato !== 'corre') delete k.strumenti[e.parte.n]; disegna(k); return k; }
export function fase(e) { const k = piani.get(e.piano); if (!k) return null; k.fase = e.fase; if (e.msg) k.msg = e.msg; disegna(k); return k; }
/** Che cosa sta facendo adesso una parte: "Cerca sul web", "Legge una pagina web". */
export function strumento(rif, titolo) { const [id, n] = String(rif || '').split(':'), k = piani.get(id); if (!k || !k.parti[n]) return; if (titolo) k.strumenti[n] = titolo; else delete k.strumenti[n]; disegna(k); }
const disegna = k => { for (const q of quadri) if (q.k === k) q.aggiorna(); };

async function elenco() { if (!modelli || Date.now() - quando > 300e3) { modelli = await api('modelli'); quando = Date.now(); } return [['auto', Tr('Scelta automatica')], ...Object.entries(modelli).flatMap(([id, x]) => x.modelli.filter(m => !m.solo).map(m => [`${id}:${m.nome}`, `${m.nome.split('/').at(-1)} · ${chi(id + ':')}`]))]; }
const comando = (k, n, d) => api('parte', { piano: k.id, msg: k.msg || undefined, n, ...d });

function riga(k, n) {
  let aperta = false, letto; const nome = h('b'), sotto = h('small'), tempo = h('time'), fa = h('button', { type: 'button' }), dentro = h('div.dentro', { hidden: true });
  const testa = h('button.nome-parte', { type: 'button', 'aria-expanded': 'false', onclick: prova(() => apri(!aperta)) }, nome, sotto), el = h('div.parte', {}, h('i'), testa, tempo, fa, dentro);
  async function apri(si) { aperta = si; testa.setAttribute('aria-expanded', String(si)); dentro.hidden = !si; if (si) await riempi(); }
  async function riempi() {
    const p = k.parti[n], firma = p.stato + (p.a || p.ms) + p.note.length; if (letto === firma) return; letto = firma; const d = (await api('piano', { piano: k.id, msg: k.msg || undefined })).parti[n], testo = h('div.corpo.esito'); if (d.esito) rendi(testo, d.esito, true);
    const c = dentro.querySelector('form') || modulo(p); cambia(dentro, h('p.compito', {}, d.compito), d.note.length > 0 && h('p.compito', {}, Tr`Le tue indicazioni: ${d.note.join(' · ')}`), d.esito ? testo : h('p.vuoto', {}, VIVE.has(p.stato) ? Tr('Il risultato compare qui appena è pronto.') : Tr('Nessun risultato.')), fonti(d.fonti), h('p.nota', {}, [p.modello && Tr`Modello: ${p.modello.slice(p.modello.indexOf(':') + 1)}`, d.motivo && p.riserva && Tr`Motivo del cambio: ${d.motivo}`].filter(Boolean).join('. ')), c);
  }
  function modulo(p) {
    const nota = h('input', { type: 'text', placeholder: Tr('Che cosa cambiare? (facoltativo)'), 'aria-label': Tr('Che cosa cambiare in questa parte') }), m = h('select', { 'aria-label': Tr('Modello per questa parte') }, h('option', { value: p.scelto || 'auto' }, p.scelto ? p.scelto.split('/').at(-1) : Tr('Scelta automatica')));
    m.addEventListener('pointerdown', carica, { once: true }); m.addEventListener('focus', carica, { once: true }); let fatto; async function carica() { if (fatto) return; fatto = true; const l = await elenco().catch(() => null), v = m.value; if (l) cambia(m, l.map(([x, t]) => h('option', { value: x, selected: x === v }, t))); }
    return h('form.correggi', { onsubmit: e => { e.preventDefault(); prova(async () => { const t = nota.value.trim(); await comando(k, n, { fa: 'rifai', ...(t ? { nota: t } : {}), ...(m.value !== (k.parti[n].scelto || 'auto') ? { modello: m.value } : {}) }); nota.value = ''; })(); } }, nota, m, h('button.primo', {}, Tr('Rifai questa parte')));
  }
  el.aggiorna = () => {
    const p = k.parti[n], vive = VIVE.has(p.stato); el.dataset.s = p.debole ? 'debole' : p.stato; nome.textContent = p.titolo;
    const dopo = p.dopo.filter(x => VIVE.has(k.parti[x]?.stato)).map(x => k.parti[x].titolo);
    sotto.textContent = p.stato === 'corre' ? (p.rifatta ? Tr('La rifaccio') : p.note.length ? Tr('Riparte con la tua indicazione') : nomeR(p.regione)) + ' · ' + (k.strumenti[n] || FA[p.regione] || Tr('Lavora')) + (p.riserva ? ' · ' + p.riserva : '')
      : p.stato === 'attesa' ? p.sfondo ? Tr('Comincia dopo la risposta') : dopo.length ? Tr`Aspetta: ${dopo.join(', ')}` : Tr('Sta per cominciare') : p.stato === 'ferma' ? Tr('Fermata') : p.stato === 'fallita' ? Tr('Non riuscita: ') + p.errore : p.errore || [nomeR(p.regione), p.riserva || chi(p.modello), p.debole && Tr('risultato incompleto'), p.conferma === true && Tr('nessun errore importante'), p.conferma === false && Tr('ha trovato errori'), p.quante > 0 && (p.quante === 1 ? '1 fonte' : Tr`${p.quante} fonti`)].filter(Boolean).join(' · ');
    const t = p.stato === 'corre' ? Date.now() - p.da : p.ms; tempo.textContent = t ? secondi(t) : ''; fa.textContent = vive ? Tr('Ferma') : p.stato === 'ferma' ? Tr('Riprendi') : p.stato === 'fallita' ? Tr('Riprova') : Tr('Rifai'); fa.setAttribute('aria-label', `${fa.textContent}: ${p.titolo}`); fa.onclick = prova(() => comando(k, n, { fa: VIVE.has(k.parti[n].stato) ? 'ferma' : 'rifai' }));
    if (aperta) riempi().catch(() => {});
  };
  return el;
}
export const fonti = l => l?.length > 0 && h('div.fonti', {}, h('small', {}, Tr('Fonti')), l.map(f => { let sito = ''; try { sito = new URL(f.indirizzo).hostname.replace(/^www\./, ''); } catch {} return h('a.fonte', { href: f.indirizzo, target: '_blank', rel: 'noopener noreferrer', title: f.indirizzo }, icona('finestra'), h('span', {}, f.titolo && f.titolo !== f.indirizzo ? `${f.titolo} · ${sito}` : sito || f.indirizzo)); }));

export function quadro(id) {
  const k = piani.get(id); if (!k) return null; let chiusa = !lavora(k) && !k.parti.some(p => p.stato !== 'fatta'), toccata = false; const righe = [], quante = h('span', { role: 'status' }), titolo = h('b'), nota = h('p.fase', { hidden: true }), lista = h('div.righe'), testa = h('button.testa-squadra', { type: 'button', onclick: () => { chiusa = !chiusa; toccata = true; q.aggiorna(); } }, titolo, quante, icona('giu')), q = h('section.squadra', { 'aria-label': Tr('Parti del lavoro') }, testa, nota, lista); let prima = lavora(k);
  q.k = k; q.aggiorna = () => {
    if (!q.isConnected && q.stato) { quadri.delete(q); return; } q.stato = true; const ora = lavora(k), n = k.parti.length, p = pronte(k); if (prima && !ora && !toccata && k.parti.every(x => x.stato === 'fatta')) chiusa = true; if (ora && !prima && !toccata) chiusa = false; prima = ora;
    while (righe.length < n) { const r = riga(k, righe.length); righe.push(r); lista.append(r); } for (const r of righe) r.aggiorna();
    titolo.textContent = conRegioni(k) ? ora ? Tr('Il cervello al lavoro') : Tr('Il lavoro del cervello') : ora ? Tr('Subagenti al lavoro') : Tr('Il lavoro dei subagenti'); const da = Math.min(...k.parti.map(x => x.da || Infinity)), a = Math.max(...k.parti.map(x => (x.da || 0) + (x.ms || 0)));
    quante.textContent = ora ? conto(k) : [n === 1 ? '1 parte' : Tr`${n} parti`, p < n && Tr`${p} pronte`, p === n && Number.isFinite(da) && a - da < 36e5 && secondi(Math.max(...k.parti.map(x => x.ms || 0)))].filter(Boolean).join(' · ');
    const f = k.fase === 'compone' ? Tr('Aggiorno la risposta con quello che è arrivato.') : k.fase === 'continua' && ora ? Tr('Ho risposto con quello che era pronto: il resto si aggiunge da solo.') : k.fase === 'controlla' && ora ? Tr('Un altro modello ricontrolla i dati: se trova un errore correggo la risposta.') : ''; nota.hidden = !f; nota.textContent = f; lista.hidden = chiusa; testa.setAttribute('aria-expanded', String(!chiusa)); q.classList.toggle('chiusa', chiusa); q.classList.toggle('viva', ora);
  };
  quadri.add(q); q.aggiorna(); q.stato = false; batti(); return q;
}
// I secondi scorrono solo mentre qualcuno lavora.
let orologio; function batti() { orologio ||= setInterval(() => { let vivo = false; for (const q of quadri) { if (!q.isConnected && q.stato) { quadri.delete(q); continue; } if (lavora(q.k)) { vivo = true; q.aggiorna(); } } if (!vivo) { clearInterval(orologio); orologio = null; } }, 1000); }
/** Dopo un aggiornamento si vede che cosa è cambiato: solo i pezzi nuovi si illuminano per un momento. */
export function evidenzia(vecchio, nuovo) {
  const pezzi = e => [...e.querySelectorAll('p,li,td,th,h1,h2,h3,h4,pre')].filter(x => !x.querySelector('p,li,td,pre')), t = x => x.textContent.replace(/\s+/g, ' ').trim(), gia = new Set(pezzi(vecchio).map(t)); for (const x of pezzi(nuovo)) if (t(x) && !gia.has(t(x))) { x.classList.add('cambiato'); setTimeout(() => x.classList.remove('cambiato'), 3200); }
}
