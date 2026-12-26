// Su Windows non c'è KWin. I piccoli script che il resto del programma scrive per lui girano qui, su una copia della scrivania:
// si leggono le finestre, lo script le modifica, e le modifiche partono tutte insieme verso l'aiutante.
import { mano, eventi } from './mano.js';
const NOSTRE = /openfryday|electron/i, mio = f => NOSTRE.test(f.app), R = g => ({ x: g.x, y: g.y, width: g.width, height: g.height });
let schermi = new Map(), finestre = new Map(), pila = [], punta = { x: 0, y: 0 }, davanti = null; const ops = new Map();
const op = (f, d) => ops.set(f.internalId, { ...ops.get(f.internalId), id: f.internalId, ...d });
class Finestra {
  constructor(id) { this.internalId = id; this.g = { x: 0, y: 0, width: 0, height: 0 }; }
  segna(d) { Object.assign(this, { caption: d.titolo, resourceClass: d.app, pid: d.pid, normalWindow: d.normale, dialog: d.dialogo, popupWindow: d.tendina, g: { x: d.x, y: d.y, width: d.w, height: d.h }, clientGeometry: { x: d.cx, y: d.cy, width: d.cw, height: d.ch }, max: d.max, giu: d.ridotta, sopra: d.sopra, arnese: d.arnese }); if (this.velata) { this.g = this.velata; } const m = this.output?.geometry; // Molte finestre senza barra del titolo dichiarano comunque la cornice: conta se il contenuto comincia davvero più in basso.
    this.pieno = !!m && !d.max && !(d.cornice && d.cy - d.y > 3) && d.x <= m.x && d.y <= m.y && d.x + d.w >= m.x + m.width && d.y + d.h >= m.y + m.height; }
  /** Il monitor su cui sta la parte più grande. */
  get output() { let r = null, v = -1; for (const s of schermi.values()) { const m = s.geometry, a = Math.max(0, Math.min(this.g.x + this.g.width, m.x + m.width) - Math.max(this.g.x, m.x)) * Math.max(0, Math.min(this.g.y + this.g.height, m.y + m.height) - Math.max(this.g.y, m.y)); if (a > v) { v = a; r = s; } } return r; }
  get active() { return davanti === this; } get skipTaskbar() { return this.arnese && !mio({ app: this.resourceClass }); } set skipTaskbar(v) {} set skipPager(v) {} set skipSwitcher(v) {} set onAllDesktops(v) {} set tile(v) {}
  get keepAbove() { return this.sopra; } set keepAbove(v) { if (this.sopra !== v) { this.sopra = v; op(this, { sopra: v }); } }
  get minimized() { return this.giu; } set minimized(v) { if (this.giu === v) return; this.giu = v; op(this, { ridotta: v }); }
  get frameGeometry() { return R(this.g); } set frameGeometry(g) { this.g = R(g); this.max = this.pieno = false; op(this, { x: Math.round(g.x), y: Math.round(g.y), w: Math.round(g.width), h: Math.round(g.height), max: undefined }); }
  get maximizeMode() { return this.max ? 3 : 0; } setMaximize(a, b) { const v = !!(a && b); if (v === !!this.max) return; this.max = v; op(this, { max: v }); }
  // Una finestra altrui a schermo intero non esiste, su Windows: diventa massimizzata. Le nostre non hanno cornice e coprono davvero tutto il monitor.
  get fullScreen() { return this.pieno; } set fullScreen(v) { if (!v) { this.pieno = false; return; } if (this.pieno) return; if (mio({ app: this.resourceClass })) { this.frameGeometry = this.output.geometry; this.pieno = true; } else this.setMaximize(true, true); }
  /** Trasparente per un attimo, per fotografare ciò che c'è sotto: qui la si porta fuori dallo schermo e poi la si rimette. */
  set opacity(v) { if (!v && !this.velata) { this.velata = this.g; op(this, { x: -32000, y: -32000, w: this.g.width, h: this.g.height }); } else if (v && this.velata) { const g = this.velata; this.velata = null; this.frameGeometry = g; } }
  closeWindow() { op(this, { chiudi: true }); }
}
class Segnale { constructor(nome) { this.nome = nome; this.l = new Set(); } connect(f) { attuale?.legami.push([this, f]); this.l.add(f); } disconnect(f) { this.l.delete(f); } }
const segnali = Object.fromEntries(['windowAdded', 'windowActivated', 'screensChanged', 'cursorPosChanged'].map(n => [n, new Segnale(n)]));
export const workspace = { ...segnali, currentDesktop: 1, get screens() { return [...schermi.values()]; }, get screenOrder() { return [...schermi.values()].sort((a, b) => b.primo - a.primo); }, get activeScreen() { return davanti?.output || this.screenAt(punta) || this.screens[0]; }, get cursorPos() { return { ...punta }; }, windowList: () => [...pila], get stackingOrder() { return [...pila]; },
  get activeWindow() { return davanti; }, set activeWindow(w) { if (!w) return; davanti = w; w.giu = false; op(w, { attiva: true }); }, clientArea: (che, s) => R((s || [...schermi.values()][0]).area), screenAt(p) { return [...schermi.values()].find(({ geometry: g }) => p.x >= g.x && p.x < g.x + g.width && p.y >= g.y && p.y < g.y + g.height) || null; } };
/** Rilegge la scrivania. Gli oggetti restano gli stessi finché la finestra esiste, così gli script possono confrontarli. */
export function aggiorna(d) {
  const s = new Map(); for (const m of d.monitor) { const o = schermi.get(m.nome) || { name: m.nome }; Object.assign(o, { geometry: { x: m.x, y: m.y, width: m.w, height: m.h }, area: { x: m.ax, y: m.ay, width: m.aw, height: m.ah }, primo: !!m.principale }); s.set(m.nome, o); } schermi = s;
  const f = new Map(), nuove = [], prima = davanti; davanti = null; for (const x of d.finestre) { let w = finestre.get(x.id); if (!w) nuove.push(w = new Finestra(x.id)); w.segna(x); f.set(x.id, w); if (x.attiva) davanti = w; } finestre = f; pila = d.finestre.map(x => f.get(x.id)).reverse(); punta = { x: d.cursore[0], y: d.cursore[1] }; return { nuove, cambiata: davanti !== prima };
}
let attuale = null; const spedisci = () => { if (!ops.size) return; const lista = [...ops.values()].map(o => o.max === undefined ? (({ max, ...r }) => r)(o) : o); ops.clear(); return mano('sposta', { lista }); };
// Un aggiornamento alla volta. La prima lettura non annuncia come nuove le finestre che c'erano già.
let turno = Promise.resolve(), partita = false; const infila = f => { const p = turno.then(f, f); turno = p.catch(() => {}); return p; };
const leggi = async () => { const r = aggiorna(await mano('finestre')); if (!partita) { partita = true; return { nuove: [], cambiata: false }; } return r; };
const chiama = (s, ...a) => { for (const f of [...segnali[s].l]) try { f(...a); } catch (e) { console.error('kwin:', e.message); } };
const annuncia = async () => { const { nuove, cambiata } = await leggi(); for (const w of nuove) chiama('windowAdded', w); if (cambiata && davanti) chiama('windowActivated', davanti); await spedisci(); };
eventi.on('finestre', () => infila(annuncia).catch(() => {})); eventi.on('schermi', () => infila(async () => { await leggi(); chiama('screensChanged'); await spedisci(); }).catch(() => {}));
eventi.on('cursore', ([x, y]) => { punta = { x, y }; chiama('cursorPosChanged'); spedisci()?.catch(() => {}); });
let veloci = 0; const regola = () => mano('sorveglia', { finestre: segnali.windowAdded.l.size + segnali.windowActivated.l.size + segnali.screensChanged.l.size > 0, cursore: !segnali.cursorPosChanged.l.size ? 0 : veloci ? 15 : 500 }).catch(() => {});
// Se l'aiutante riparte, chi era in ascolto torna ad ascoltare.
eventi.on('caduta', () => setTimeout(() => { if (Object.values(segnali).some(s => s.l.size)) regola(); }, 3000).unref());
/** Come lo farebbe KWin: la prima cosa detta con `manda` è la risposta; con `resta` lo script rimane in ascolto finché non si chiama `via`. */
export const esegui = (js, resta) => infila(async () => {
  const { nuove, cambiata } = await leggi(), io = attuale = { legami: [] }; let r, detto = false; const manda = s => { if (!detto) { detto = true; r = s; } else if (typeof resta === 'function') resta(s); }, veloce = resta && /cursorPosChanged[\s\S]*frameGeometry/.test(js);
  try { new Function('workspace', 'KWin', 'manda', js)(workspace, { MaximizeArea: 2 }, manda); } finally { attuale = null; } if (!resta) for (const [s, f] of io.legami) s.disconnect(f); await spedisci(); for (const w of nuove) chiama('windowAdded', w); if (cambiata && davanti) chiama('windowActivated', davanti); await spedisci();
  if (!detto) throw new Error('kwin'); if (!resta) return r; if (veloce) veloci++; if (io.legami.length) regola(); let viva = true; return { r, via: () => { if (!viva) return; viva = false; if (veloce) veloci--; for (const [s, f] of io.legami) s.disconnect(f); return regola(); } };
});
