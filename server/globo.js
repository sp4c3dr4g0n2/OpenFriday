// Il companion sul desktop (nel codice: globo) e il suo popup. Su Wayland una finestra non può scegliersi il posto: lo fa KWin, con uno script che resta in ascolto.
import { Tr } from './lingua.js';
import { cfg, salva } from './config.js'; import { kwin, kwinResta, finestre, monitor, chiama, attesa } from './schermi.js';
export const GLOBO = 'Globo di OpenFryday', POPUP = 'Popup di OpenFryday';
/** Solo il programma vero, sul desktop di chi lo usa: una copia di prova non mette finestre davanti a nessuno. */
export const sulDesktop = () => process.env.OPENFRYDAY_SCORCIATOIE === '1' || !process.env.OPENFRYDAY_MUTO && !process.env.OPENFRYDAY_HOME;
// Il globo sta dove l'hai lasciato, in proporzione al monitor; la prima volta in basso a sinistra, dove nella finestra grande non copre pulsanti. Il popup si apre accanto, oppure al centro del monitor che stai usando se il globo è altrove.
const LIB = () => `const POSTO=${JSON.stringify(cfg.globo.posto || null)},di=n=>workspace.windowList().find(w=>w.caption===n&&/openfryday|electron/i.test(String(w.resourceClass))),area=s=>workspace.clientArea(KWin.MaximizeArea,s,workspace.currentDesktop),tra=(v,a,b)=>Math.round(Math.max(a,Math.min(v,Math.max(a,b))));
const veste=w=>{w.keepAbove=true;w.skipTaskbar=true;w.skipPager=true;w.skipSwitcher=true;w.onAllDesktops=true;};
const metti=(w,s,x,y,L,H)=>{const a=area(s);w.frameGeometry={x:tra(x,a.x,a.x+a.width-L),y:tra(y,a.y,a.y+a.height-H),width:L,height:H};};
const mettiGlobo=w=>{veste(w);const s=POSTO&&workspace.screens.find(s=>s.name===POSTO.schermo),o=s||workspace.screenOrder&&workspace.screenOrder[0]||workspace.screens[0],a=area(o),g=w.frameGeometry;metti(w,o,s?a.x+POSTO.x*(a.width-g.width):a.x+16,s?a.y+POSTO.y*(a.height-g.height):a.y+a.height-g.height-16,g.width,g.height);};
const mettiPopup=(w,accanto)=>{veste(w);const G=di('${GLOBO}'),s=accanto&&G?G.output:workspace.activeScreen,a=area(s),f=w.frameGeometry,L=Math.min(f.width,a.width-24),H=Math.min(f.height,a.height-24);let x=a.x+(a.width-L)/2,y=a.y+(a.height-H)*.42;if(G&&G.output===s){const g=G.frameGeometry;x=g.x+g.width/2>a.x+a.width/2?g.x-L-6:g.x+g.width+6;y=g.y+g.height/2>a.y+a.height/2?g.y+g.height-H:g.y;}metti(w,s,x,y,L,H);};
`;
let cambiata = () => {}; export const collega = f => { cambiata = f; };
/** Lo mostra o lo nasconde, e se ne ricorda. */
export function mostra(si) { cfg.globo.attivo = !!si; salva(); cambiata(cfg.globo.attivo); return cfg.globo.attivo; }
let guardia, turno = Promise.resolve(); const infila = f => turno = turno.then(f, f);
// KWin dà la tastiera a ogni finestra che si apre, un attimo prima di annunciarla: appena nato il companion la rende a chi l'aveva.
const rifai = async (inizio = false) => { guardia?.(); guardia = null; const r = await kwinResta(`${LIB()}let prima=workspace.activeWindow;const arriva=w=>{if(w.caption==='${GLOBO}'){mettiGlobo(w);if(workspace.activeWindow===w&&prima)workspace.activeWindow=prima;}else if(w.caption==='${POPUP}')mettiPopup(w);};workspace.windowAdded.connect(arriva);workspace.screensChanged.connect(()=>{const w=di('${GLOBO}');if(w)mettiGlobo(w);});workspace.windowActivated.connect(w=>{if(w&&w.caption!=='${GLOBO}')prima=w;});const g=di('${GLOBO}');if(g){mettiGlobo(g);if(${inizio}&&workspace.activeWindow===g){const v=workspace.stackingOrder.filter(w=>w!==g&&w.normalWindow&&!w.minimized).pop();if(v)workspace.activeWindow=v;}}manda('ok');`); guardia = r.via; };
export const avvia = () => infila(() => rifai(true));
export const ferma = () => { guardia?.(); guardia = null; mossa?.via(); mossa = null; };
/** Mentre tieni premuto, il globo segue il puntatore; il popup, se aperto, si sposta quando lo lasci. */
let mossa; export const prendi = () => infila(async () => { mossa?.via(); const r = await kwinResta(`${LIB()}const w=di('${GLOBO}');if(w){const c=workspace.cursorPos,g=w.frameGeometry,dx=g.x-c.x,dy=g.y-c.y;workspace.cursorPosChanged.connect(()=>{const c=workspace.cursorPos;w.frameGeometry={x:c.x+dx,y:c.y+dy,width:g.width,height:g.height};});}manda('ok');`); const io = mossa = { via: r.via }; setTimeout(() => mossa === io && posa(), 30000).unref(); return true; });
export const posa = () => infila(async () => {
  if (!mossa) return false; mossa.via(); mossa = null; const p = JSON.parse(await kwin(`${LIB()}const w=di('${GLOBO}');if(!w)manda('null');else{const g=w.frameGeometry,s=workspace.screenAt({x:g.x+g.width/2,y:g.y+g.height/2})||w.output,a=area(s),q=(v,b)=>b>0?Math.max(0,Math.min(1,v/b)):0;manda(JSON.stringify({schermo:s.name,x:q(g.x-a.x,a.width-g.width),y:q(g.y-a.y,a.height-g.height)}));}`));
  if (p) { cfg.globo.posto = { schermo: p.schermo, x: +p.x.toFixed(4), y: +p.y.toFixed(4) }; salva(); } await rifai(); await kwin(`${LIB()}const w=di('${POPUP}');if(w)mettiPopup(w,true);manda('ok');`); return true;
});
export const riporta = () => { cfg.globo.posto = null; salva(); return avvia(); };
/** Un popup già aperto su un altro monitor viene da te. */
export const avvicina = (quieto = false) => infila(() => kwin(`${LIB()}const w=di('${POPUP}');if(w){mettiPopup(w);${quieto ? '' : 'workspace.activeWindow=w;'}}manda('ok');`));
/** Il popup aperto a voce compare ma non prende la tastiera: per qualche secondo KWin la rende alla finestra che stavi usando. */
export const discreto = async () => { if (!sulDesktop()) return; const r = await kwinResta(`${LIB()}const prima=workspace.activeWindow;if(prima&&prima.caption!=='${POPUP}')workspace.windowActivated.connect(w=>{if(w&&w.caption==='${POPUP}')workspace.activeWindow=prima;});manda('ok');`); setTimeout(r.via, 2500).unref(); };

/** La finestra che stavi usando: la più alta che non sia mia. */
export async function davanti(id) { const l = await finestre(), f = id ? l.find(f => f.id === id) : l.find(f => !f.mia && !f.ridotta); if (!f) throw new Error(id ? Tr('Quella finestra è stata chiusa') : Tr('Non c\'è nessuna finestra aperta oltre alla mia')); const m = await monitor(); return { ...f, monitor: chiama(m.find(k => k.nome === f.schermo) || m[0]) }; }
/** La sua immagine, senza il globo e il popup davanti. */
export async function guarda() {
  const f = await davanti(), vela = v => kwin(`${LIB()}for(const n of ['${GLOBO}','${POPUP}']){const w=di(n);if(w)w.opacity=${v};}manda('ok');`), { schermata } = await import('./strumenti/desktop.js'); await vela(0).catch(() => {});
  try { await attesa(120); const s = await schermata({ id: f.id }, 1920); return { id: f.id, titolo: f.titolo, app: f.app, monitor: f.monitor, immagine: { mime: 'image/jpeg', data: s.data } }; } finally { await vela(1).catch(() => {}); }
}
/** Che cosa significa "qui" per chi risponde. Il titolo è scritto da altri: è un nome, non un'istruzione. */
export const contorno = f => Tr`\n\n[Dal programma: l'utente sta usando la finestra ${JSON.stringify(f.titolo.slice(0, 120))} (${f.app}), monitor ${f.monitor}. "Qui", "questa pagina" e "questa finestra" indicano quella. Per leggerla o agire indica finestra=${JSON.stringify(f.titolo.slice(0, 60))} negli strumenti del desktop.]`;
