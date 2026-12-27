// Il companion sul desktop: lo stesso nucleo della finestra grande, in piccolo. Si legge allo stesso modo: gli anelli sono contesto, memoria video
// e limite di Gemini, le bobine le parti che lavorano. Quando il lavoro si divide diventa il cervello e si accendono le regioni.
import { Tr } from './lingua.js';
import * as T from 'three'; import { api } from './dom.js'; import { diAgente, tinte } from './tinte.js'; import { IDR, RIT, accesa, creaNucleo, luci } from './nucleo.js';
const $ = s => document.querySelector(s), tela = $('#tela'), b = $('#globo'), NOMI = { pensa: Tr('sta pensando'), strumento: Tr('sta usando uno strumento'), scrive: Tr('sta scrivendo'), attende: Tr('aspetta il tuo consenso'), ascolta: Tr('ti ascolta'), parla: Tr('sta parlando'), errore: Tr('si è fermato per un errore'), quiete: Tr('è pronto') }, FINE = ['fatto', 'errore', 'fermato'];
const ORDINE = ['attende', 'errore', 'ascolta', 'parla', 'scrive', 'strumento', 'pensa']; // se lavorano più chat insieme vince quella che ti riguarda di più
let attento = 0, cfg, chi, col, giri = new Map(), consensi = new Set(), nuove = 0, fuoco = false, piano = null, guasto = 0, livello = 0, squillo = false, n = 0, assegna = {};
const verso = x => { location.hash = `globo=${x}-${++n}`; };
const stato = () => consensi.size ? 'attende' : Date.now() - guasto < 6000 ? 'errore' : ORDINE.find(s => [...giri.values()].some(g => g.stato === s)) || (Date.now() - attento < 5000 ? 'ascolta' : 'quiete');
/** Le stesse regole della finestra grande: sempre con la mappa neurale, altrimenti solo mentre il lavoro è diviso. */
const cervello = () => cfg.cervello.modo === 'sempre' || !!piano;

/* ---------- il nucleo ---------- */
const parti = Object.fromEntries(IDR.map(id => [id, { meta: 0, giri: new Map() }])), DISTANZA = 1.62 / Math.sin(12 * Math.PI / 180), INCLINA = { x: 0.2, y: -0.38 };
let r, nu, scena, cam, inMoto = false, fino = 0, prima = 0, ultimo = 0, andatura = 1, battuto = 0, lato = 0;
try {
  r = new T.WebGLRenderer({ canvas: tela, alpha: true, antialias: true, powerPreference: 'low-power' }); r.setClearColor(0, 0); scena = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, 0.1, 40); luci(r, scena); nu = creaNucleo(5200); scena.add(nu.gruppo);
  nu.gruppo.rotation.set(INCLINA.x, INCLINA.y, 0);
  tela.addEventListener('webglcontextrestored', () => { lato = 0; desta(); });
} catch { r = null; b.classList.add('piatto'); }
/** A riposo si ferma del tutto, come la scena grande: la scheda video serve ai modelli. */
function desta(ms = 20e3) { fino = Math.max(fino, performance.now() + ms); if (!inMoto && r && cfg) { inMoto = true; prima = performance.now(); requestAnimationFrame(quadro); } }
const locale = () => [...giri.values()].some(g => g.qui);
function quadro(ora) {
  const s = stato(), C = cervello(), vivo = RIT[s][0] > 0 && s !== 'quiete' || squillo || nu.inOnda() || livello > 0.02 || Math.abs(nu.U.uM.value - +C) > 0.01; if (!vivo && ora > fino) { inMoto = false; return; }
  requestAnimationFrame(quadro); if (ora - ultimo < (livello > 0.02 ? 15 : locale() ? 50 : vivo ? 30 : 40)) return; ultimo = ora; const dt = Math.min(0.06, (ora - prima) / 1000), calmo = cfg.grafica.movimento === false || matchMedia('(prefers-reduced-motion: reduce)').matches; prima = ora;
  if (lato !== innerWidth) { lato = innerWidth; const d = Math.max(2, devicePixelRatio || 1); r.setPixelRatio(d); r.setSize(lato, lato, false); nu.U.uPx.value = lato * d * 0.055; }
  if (squillo && ora - battuto > 620) { battuto = ora; livello = 0.9; }
  andatura += ((vivo ? 1 : Math.max(0, Math.min(1, (fino - ora) / 4000))) - andatura) * (1 - Math.exp(-dt * 4)); const q = nu.passo(dt, { stato: s, cervello: C, livello, calmo, andatura, resa: 0.95 }); livello = q.livello;
  nu.ondeggia(dt); nu.accendi(q.k, { lavora: s !== 'quiete' && s !== 'errore', cervello: C, parte: i => parti[IDR[i]] }); const y = C ? 0.6 + (calmo ? 0 : Math.sin(nu.U.uT.value * 0.16) * 0.4) : INCLINA.y; nu.gruppo.rotation.y += (y - nu.gruppo.rotation.y) * q.k; nu.gruppo.rotation.x += ((C ? 0.16 : INCLINA.x) - nu.gruppo.rotation.x) * q.k; cam.position.z = DISTANZA * (1 + 0.2 * q.M); nu.U.uDa.value = cam.position.z + 1.7; nu.U.uA.value = cam.position.z - 1.5; r.render(scena, cam);
}
function scritta() {
  const s = stato(), t = `${chi.nome} ${NOMI[s]}${cfg.ascolto.attivo ? Tr(', ascolto continuo acceso') : ''}${nuove ? `. ${nuove === 1 ? Tr('Una risposta nuova') : nuove + Tr(' risposte nuove')}` : ''}`; b.title = t; b.setAttribute('aria-label', t + Tr('. Clic: apri il popup. Trascina: spostalo. Tasto destro: menu.')); b.dataset.stato = s; b.dataset.forma = cervello() ? 'cervello' : 'nucleo';
  $('#aspetta').hidden = s !== 'attende'; $('#nuove').hidden = !nuove; $('#nuove').textContent = nuove > 9 ? '9+' : nuove; $('#spia').hidden = !cfg.ascolto.attivo; $('#spia').classList.toggle('sente', Date.now() - attento < 5000); b.style.setProperty('--alone', s === 'quiete' ? 0.55 : 0.95);
}
let vestito = ''; function vesti(id) {
  chi = cfg.agenti.find(a => a.id === (id || cfg.agente)) || cfg.agenti[0]; col = tinte(diAgente(chi)).scena; const rosso = Date.now() - guasto < 6000, p = rosso ? { ...col, accento: '#ff5a4d' } : col, k = chi.id + JSON.stringify(p); b.style.setProperty('--ac', p.accento); b.style.setProperty('--fondo', p.fondo);
  if (nu) { nu.tinta(p); if (vestito && k !== vestito && cfg.grafica.movimento !== false) nu.onda(); } vestito = k; scritta(); desta();
}
/** La voce la sente dalla finestra che sta parlando o ascoltando. */
try { new BroadcastChannel('friday-voce').onmessage = e => { livello = Math.max(livello, Math.min(1, (+e.data || 0) * 1.6)); if (livello > 0.02) desta(1500); }; } catch {}

/** Due o tre note brevi: ti ho sentito, oppure clip salvata. */
function suono(note) { try { const a = new AudioContext(), g = a.createGain(), o = a.createOscillator(); note.forEach((f, i) => o.frequency.setValueAtTime(f, a.currentTime + i * 0.08)); g.gain.setValueAtTime(0.05, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + note.length * 0.08 + 0.1); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + note.length * 0.08 + 0.12); o.onended = () => a.close(); } catch {} }

/* ---------- mano ---------- */
let giu = null; b.addEventListener('pointerdown', e => { if (e.button) return; giu = { x: e.screenX, y: e.screenY, X: e.clientX, Y: e.clientY }; b.setPointerCapture(e.pointerId); });
b.addEventListener('pointerenter', () => desta()); b.addEventListener('pointermove', e => { if (!giu || giu.mosso || Math.hypot(e.clientX - giu.X, e.clientY - giu.Y) < 5) return; giu.mosso = true; b.style.cursor = 'grabbing'; api('globo', { fai: 'prendi' }).catch(() => {}); });
const lascia = e => { const g = giu; giu = null; b.style.cursor = ''; if (!g) return; if (g.mosso) return api('globo', { fai: 'posa' }).catch(() => {}); if (e.type === 'pointerup') apri(); }; b.addEventListener('pointerup', lascia); b.addEventListener('pointercancel', lascia);
const apri = () => { nuove = 0; scritta(); verso('clic'); }; b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apri(); } }); b.addEventListener('contextmenu', e => { e.preventDefault(); verso('menu'); });

/* ---------- eventi ---------- */
const pronte = a => { for (const [id, m] of Object.entries(a || {})) if (parti[id]) parti[id].pronta = !!m; };
/** Una parte può lavorare per più chat: resta accesa finché ne ha una. */
function regione(e) { const p = parti[String(e.nodo || '').split(':')[0]]; if (!p) return; FINE.includes(e.stato) ? p.giri.delete(e.giro) : p.giri.set(e.giro, e.stato); p.meta = accesa([...p.giri.values()].at(-1) || (cervello() ? e.stato : '')); }
const su = {
  config(e) { const p = cfg.agente; cfg = e.config; if (e.assegnazione) pronte(e.assegnazione); vesti(p === cfg.agente ? chi.id : null); },
  sistema(e) { const s = e.sistema, g = s.gpu; if (nu && [nu.misura('vram', g ? g.vramUsata / g.vram : 0), nu.misura('gemini', s.gemini ? s.gemini.usati / s.gemini.limite : 0)].some(Boolean)) desta(2500); },
  uso(e) { if (e.limite && (!e.nodo || e.nodo === 'coordinatore') && nu?.misura('contesto', e.ingresso / e.limite)) desta(2500); },
  giro(e) { giri.set(e.conv, { stato: 'pensa', giro: e.giro }); }, stato(e) { regione(e); if (e.padre) return; if (FINE.includes(e.stato)) { if (e.stato === 'errore') { guasto = Date.now(); vesti(chi.id); setTimeout(() => vesti(chi.id), 6100); } giri.delete(e.conv); if (!giri.size) for (const p of Object.values(parti)) p.giri.clear(); setTimeout(() => { for (const p of Object.values(parti)) if (!p.giri.size) p.meta = 0; desta(3000); }, 1200); if (piano?.conv === e.conv && !piano.dopo) piano = null; } else giri.set(e.conv, { stato: e.stato, giro: e.giro, qui: e.qui }); },
  memoria(e) { parti.memoria.meta = e.fase === 'riordina' ? 1 : 0; }, tornato() { if (cfg.grafica.movimento !== false) nu?.onda(); },
  piano(e) { piano = Object.assign(e.piano.parti.map(p => p.stato), { id: e.piano.id, conv: e.conv, chi: e.piano.parti.map(p => p.id) }); }, parte(e) { if (piano?.id !== e.piano) return; const i = piano.chi.indexOf(e.parte.id); if (i < 0) { piano.chi.push(e.parte.id); piano.push(e.parte.stato); } else piano[i] = e.parte.stato; if (piano.every(x => ['fatta', 'fallita', 'ferma'].includes(x))) { const p = piano; setTimeout(() => { if (piano === p) piano = null; scritta(); desta(); }, 1500); } },
  ascolto(e) { if (e.fase === 'ascolta') { attento = Date.now(); setTimeout(scritta, 5100); vesti(e.agente); suono([660, 990]); } if (e.fase === 'clip') suono([990, 660, 990]); if (e.fase === 'niente') attento = 0; },
  consenso(e) { consensi.add(e.id); }, 'consenso.chiuso'(e) { consensi.delete(e.id); }, chiamata(e) { squillo = e.stato === 'squilla'; },
  messaggio(e) { if (e.messaggio.ruolo === 'assistant' && !fuoco) nuove++; }, 'agenda.avviso'() { if (!fuoco) nuove++; },
};
function canale() { const w = new WebSocket(`ws://${location.host}/ws/eventi`); w.onmessage = m => { const e = JSON.parse(m.data); if (su[e.tipo] && !/^(battito:|briefing$)/.test(e.conv)) { try { su[e.tipo](e); scritta(); if (!['sistema', 'uso'].includes(e.tipo)) desta(); } catch {} } }; w.onclose = () => setTimeout(() => location.reload(), 2000); }
// Da Electron: se una finestra di Friday è davanti, e quale agente sta usando il popup.
addEventListener('azione', ({ detail: d }) => { if (d.fuoco !== undefined) { fuoco = d.fuoco; if (fuoco) nuove = 0; } if (d.agente !== undefined && cfg && (d.agente || cfg.agente) !== chi.id) vesti(d.agente); if (cfg) scritta(); });
(async () => {
  const g = location.hash.match(/^#g=([\w-]+)/)?.[1]; if (g) { sessionStorage.g = g; history.replaceState(null, '', location.pathname); } let d;
  for (;;) { try { if (sessionStorage.g) await api('entra', { gettone: sessionStorage.g }); d = await api('avvio'); break; } catch { await new Promise(r => setTimeout(r, 1500)); } }
  cfg = d.config; for (const a of d.attivi) giri.set(a.conv, { stato: a.stato || 'pensa' }); for (const x of d.consensi) consensi.add(x.id); pronte(d.assegnazione); vesti(); canale(); window.__pronta = true; window.__prova = e => { su[e.tipo]?.(e); scritta(); desta(); }; for (const x of (window.__attesa || []).splice(0)) dispatchEvent(new CustomEvent('azione', { detail: x }));
})();
