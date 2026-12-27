// La mappa dentro la scena: una nuvola di punti di luce per ogni cosa, un filo di polvere luminosa per ogni legame, fatti con le particelle del nucleo. I posti e i nomi li calcola mappa.js; qui si disegna, si accende chi lavora e si tocca.
import { Tr } from './lingua.js';
import * as T from 'three';
import { h } from './dom.js'; import { CENTRO, chiave, disponi, nomi, pieghe, ricorda, sorte, sullaCurva } from './mappa.js';

/** Quanto è larga la nuvola di ogni genere, in punti, e quante particelle del nucleo ci vanno a finire. */
const RAGGIO = { centro: 56, parte: 25, modulo: 22, sub: 8, strumento: 8, skill: 7.5 }, PESO = { centro: 15, parte: 4.6, modulo: 3.4, sub: 0, strumento: 0.8, skill: 0.7 }, TUTTI = 96, FILI = 460, PASSI = 24, ALONE = 2.4;
const VP = `attribute float g,l,s,d,v; attribute float t; uniform float uDpr; varying float vL,vS,vD,vV,vT,vG; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=uDpr*2.*${ALONE.toFixed(1)}*g; vG=g*uDpr; vL=l; vS=s; vD=d; vV=v; vT=t; }`;
// Qui c'è solo la luce al cuore della nuvola: il corpo sono le particelle del nucleo, che verso() dispone in una forma diversa per ognuno. `s` è il cerchio di chi è scelto.
const FP = `uniform vec3 uC,uS; uniform float uVis; varying float vL,vS,vD,vV,vT,vG; void main(){ float r=length(gl_PointCoord-.5)*2.*${ALONE.toFixed(1)}; if(r>${ALONE.toFixed(1)}) discard; float b=1./max(vG,1.), n=max(.075,1.7*b), cuore=exp(-r*r/(n*n)), corona=exp(-r*r/(.16+.1*vL)), alone=pow(max(0.,1.-r/${ALONE.toFixed(1)}),3.); vec3 c=mix(uC*1.35+.08,uS*1.05,vT);
float giro=vS*(1.-smoothstep(b,b*2.4,abs(r-1.35))); vec3 luce=mix(c,vec3(1.),.75)*cuore*(.75+.6*vL)+c*(corona*(.46+.62*vL)+alone*(.17+.42*vL))+mix(c,vec3(1.),.5)*giro*.7; gl_FragColor=vec4(luce*vV*uVis,1.);
#include <colorspace_fragment>
}`;
const VF = `attribute vec3 ia,ib,ic; attribute vec4 ik,ii,it; attribute float il,iz; uniform vec2 uSch; varying float vS,vT,vM,vD,vN,vZ; varying vec4 vK,vI;
vec4 punto(float t){ float u=1.-t; return projectionMatrix*modelViewMatrix*vec4(u*u*ia+2.*u*t*ic+t*t*ib,1.); }
void main(){ float t=mix(it.x,it.y,position.x); vec4 a=punto(t), b=punto(t+.01); vec2 n=normalize((b.xy/b.w-a.xy/a.w)*uSch+vec2(1e-5)); vM=max(ik.x*.5,2.4)+8.; a.xy+=vec2(-n.y,n.x)*position.y*vM/uSch*2.*a.w; gl_Position=a; vS=position.y; vT=position.x; vK=ik; vI=ii; vN=il; vZ=iz; vD=mix(it.z,it.w,position.x); }`;
// ik: spessore, luce, bloccato, velo. ii: quanto è cresciuto, quanto se n'è andato, dov'è l'impulso, se è andato male.
// Un filo è polvere di luce che scorre: ogni puntino ha un posto, una grandezza e una luce suoi. Più il filo è forte, più è fitta. Bloccato = i puntini stanno in due righe strette, come un binario.
const FF = `uniform vec3 uC,uS; uniform float uVis,uT; varying float vS,vT,vM,vD,vN,vZ; varying vec4 vK,vI;
float caso(float x){ return fract(sin(x*127.1+vZ*311.7)*43758.5453); }
float polvere(float x,float y,float passo,float corre,float largo,float fitta,float grande){ x+=uT*corre; float i=floor(x/passo), l=0.; for(float j=-1.;j<2.;j++){ float k=i+j, a=caso(k), b=caso(k+.37), c=caso(k+.71); if(caso(k+.13)>fitta) continue; float o=(b+caso(k+.53)-1.), cy=vK.z>.5?(b>.5?2.7:-2.7):o*largo, d=length(vec2(x-(k+.5+(a-.5)*.9)*passo,y-cy)), r=mix(.35,grande,c*c); l+=(exp(-d*d/(r*r+.25)))*mix(.3,1.15,c)*(.75+.25*sin(uT*(1.+a*2.)+a*40.)); } return l; }
void main(){ if(vT>vI.x) discard; float x=vT*vN, y=vS*vM, e=abs(y), f=vK.y; if(vI.y>0.&&caso(floor(x/4.)+.9)<vI.y*1.1) discard;
float apre=.45+.75*pow(abs(2.*vT-1.),2.5), largo=(3.2+6.5*f)*apre, q=x-vI.z*vN, imp=vI.z<-.5?0.:exp(-q*q/420.), p=(vT-vI.x)*vN, testa=vI.x<1.?exp(-p*p/160.):0., viva=clamp(imp+testa,0.,1.), bordo=1.-smoothstep(vM-2.,vM,e);
float l=polvere(x,y,4.6,-5.,largo,.34+.62*f,1.25)*(.34+1.05*f)+polvere(x+31.,y,9.7,-9.,largo*1.25,.25+.6*f,1.9)*(.3+1.1*f); l+=polvere(x+57.,y,3.4,-22.,largo*1.1,viva,1.7)*viva*2.1; float scia=exp(-e*e/(1.1+2.2*f))*(.17+.5*f+.45*viva)+exp(-e*e/26.)*(.03+.09*f+.16*viva);
vec3 c=mix(mix(uC*1.3+.06,uS,.18),vec3(1.,.36,.3),vI.w); gl_FragColor=vec4((c*(l+scia)+vec3(1.)*l*(.1+.45*viva))*bordo*vK.w*uVis,1.);
#include <colorspace_fragment>
}`;

/** `etichetta(id)`: il nome che la scena ha già per le parti del cervello. `desta()`: c'è qualcosa da disegnare. */
export function creaMappa({ U, strato, etichetta, desta, calmo }) {
  const gruppo = new T.Group(), comuni = { uC: U.uC, uS: U.uS, uT: U.uT, uVis: { value: 0 }, uDpr: { value: 1 }, uSch: { value: new T.Vector2(1, 1) } }, visFili = { value: 0 }; gruppo.visible = false;
  const attr = (g, n, k, dim, C = T.BufferAttribute) => { const a = new C(new Float32Array(n * dim), dim).setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; };
  const gp = new T.BufferGeometry(), ap = { pos: attr(gp, TUTTI, 'position', 3) }; for (const k of 'glsdvt') ap[k] = attr(gp, TUTTI, k, 1); const palle = new T.Points(gp, new T.ShaderMaterial({ uniforms: comuni, vertexShader: VP, fragmentShader: FP, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); palle.renderOrder = 6;
  const gf = new T.InstancedBufferGeometry(), af = {}; { const v = [], ix = []; for (let i = 0; i <= PASSI; i++) { v.push(i / PASSI, -1, 0, i / PASSI, 1, 0); if (i < PASSI) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } gf.setAttribute('position', new T.Float32BufferAttribute(v, 3)); gf.setIndex(ix); } for (const [k, d] of [['ia', 3], ['ib', 3], ['ic', 3], ['ik', 4], ['ii', 4], ['it', 4], ['il', 1], ['iz', 1]]) af[k] = attr(gf, FILI, k, d, T.InstancedBufferAttribute);
  const corde = new T.Mesh(gf, new T.ShaderMaterial({ uniforms: { ...comuni, uVis: visFili }, vertexShader: VF, fragmentShader: FF, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending })); corde.renderOrder = 5; palle.frustumCulled = corde.frustumCulled = false; gruppo.add(corde, palle);

  const pezzi = new Map(), fili = new Map(), ospiti = new Map(); let grezzi = { pezzi: [], fili: [] }, q = null, posti = {}, daSistemare = false, sistemata = false, visibile = 0, sopra = null, tiro = null, mano = null, aperta = false, scelti = new Map(), bersagliNuovi = false, tRiquadro;
  /** Di chi è la rete che si vede, e quanto ingrandirla: con pochi pezzi c'è spazio per farli grandi. */
  let diChi, largo = 1; const casella = () => 'mappa:' + (diChi || 'friday'); delete localStorage.mappa;
  const dice = h('div.tiro-dice', { hidden: true, role: 'status' }); strato.append(dice);

  /* ---------- che cosa c'è */
  function nuovo(x) {
    const p = { id: x.id, tipo: x.tipo, nome: x.nome, x: 0, y: 0, tx: 0, ty: 0, prof: x.id === CENTRO ? 1 : 0.35, // quanto è luminoso, non quanto è vicino: la mappa è piana
      vita: 0, via: false, luce: 0, fino: 0, uso: 0, velo: 1, cerchio: 0, fase: sorte(x.id, 9) * 6.283 };
    p.et = etichetta(x.id) || (x.tipo === 'modulo' ? h('button.regione.modulo', {}, h('b'), h('span')) : x.tipo === 'sub' ? h('button.satellite.ospite') : h('button.pezzo')); p.et.dataset.pezzo = x.id; p.et.dataset.tipo = x.tipo; p.et.tabIndex = -1; p.et.style.opacity = 0; p.et.onclick = () => clic(p.id); if (!p.et.isConnected) strato.append(p.et); return p;
  }
  /** Che cosa fa, in poche parole: il resto si legge aprendo il pezzo. */
  const breve = t => { t = String(t || '').split(/[.\n;:(]/)[0].trim(); if (t.length <= 46) return t; const s = t.slice(0, 45); return s.slice(0, Math.max(24, s.lastIndexOf(' '))).replace(/[\s,]+$/, '') + '…'; };
  /** Su due righe di lunghezza simile: il nome occupa solo il posto che gli serve. */
  const aCapo = t => { if (t.length < 23) return t; let bene = -1; for (let i = t.indexOf(' '); i > 0; i = t.indexOf(' ', i + 1)) if (bene < 0 || Math.abs(i - t.length / 2) < Math.abs(bene - t.length / 2)) bene = i; return bene < 0 ? t : t.slice(0, bene) + '\n' + t.slice(bene + 1); };
  const scrivi = (e, t) => { if (e.textContent !== t) { e.textContent = t; return true; } };
  function testo(p, x) {
    let nuova = false; if (p.tipo === 'modulo') { nuova = scrivi(p.et.firstChild, x.nome) | scrivi(p.et.lastChild, p.sciolto ? Tr('Aspetta una decisione') : aCapo(breve(p.che))); p.et.classList.toggle('sciolto', p.sciolto); } else if (['centro', 'parte'].includes(p.tipo)) nuova = scrivi(p.et.firstChild, x.nome) | scrivi(p.et.lastChild, p.et.dataset.manca || aCapo(p.tipo === 'centro' ? Tr('Parla con te e divide il lavoro') : breve(p.che))); else nuova = scrivi(p.et, x.nome);
    p.et.setAttribute('aria-label', `${x.nome}, ${{ centro: Tr('chi parla con te'), parte: Tr('parte del cervello'), modulo: Tr('modulo'), strumento: Tr('strumento'), skill: 'skill', sub: Tr('subagente') }[p.tipo]}${p.sciolto ? ', ' + Tr('sciolto') : ''}`); if (nuova) p.w = 0;
  }
  /** I dati della rete, appena cambiano. Chi non c'è più si spegne, chi arriva si accende, i fili crescono o si sciolgono. */
  function dati(d) {
    if (diChi !== (d.agente || 'friday')) { diChi = d.agente || 'friday'; sopra = null; try { posti = JSON.parse(localStorage.getItem(casella()) || '{}'); } catch { posti = {}; } }
    grezzi = d; const tutti = [...d.pezzi, ...[...ospiti].map(([id, o]) => ({ id: 'sub:' + id, tipo: 'sub', nome: o.nome }))].slice(0, TUTTI), ci = new Set(tutti.map(x => x.id)), F = [...d.fili, ...[...ospiti.keys()].map(id => ({ a: CENTRO, b: 'sub:' + id, f: 0.45 }))].filter(f => ci.has(f.a) && ci.has(f.b)), legati = new Set(F.flatMap(f => [f.a, f.b])), prima = pezzi.size > 0;
    for (const x of tutti) { let p = pezzi.get(x.id); if (!p) pezzi.set(x.id, p = nuovo(x)); p.via = false; p.nome = x.nome; p.che = x.che; p.modello = x.modello; p.sciolto = x.tipo === 'modulo' && !legati.has(x.id); testo(p, x); } for (const p of pezzi.values()) if (!ci.has(p.id)) p.via = true;
    const vivi = new Set(); for (const f of F.slice(0, FILI - 4)) { const k = chiave(f.a, f.b); vivi.add(k); const x = fili.get(k); if (x && !x.via) Object.assign(x, { meta: f.f, bloccato: !!f.bloccato, chi: f.chi, ospite: false }); else fili.set(k, { k, a: f.a, b: f.b, f: f.f, meta: f.f, bloccato: !!f.bloccato, chi: f.chi, cresce: prima && aperta && !calmo() ? 0 : 1, via: 0, luce: 0, velo: 1, uso: 0, piega: x?.piega || 0, imp: null }); }
    for (const [k, f] of fili) if (!vivi.has(k) && !f.ospite) f.via ||= 0.001; daSistemare = true; if (aperta || !prima) sistema(); else (window.requestIdleCallback || setTimeout)(() => sistema()); desta(2500);
  }

  /* ---------- dove sta */
  const inVista = p => !p.via && !(q?.poco && !['centro', 'parte', 'modulo', 'sub'].includes(p.tipo));
  /** `q`: { w, h, cx, cy: il centro del riquadro, nx, ny: dove cade l'origine, z: quanto è lontana la camera, ppu: punti per unità, ostacoli, poco, W, H, dpr }. */
  function riquadro(n) {
    const uguale = q && Math.abs(q.w - n.w) < 1 && Math.abs(q.h - n.h) < 1 && q.poco === n.poco; if (q && !uguale) for (const p of pezzi.values()) for (const k of ['x', 'tx']) { p[k] *= n.w / q.w; p[k === 'x' ? 'y' : 'ty'] *= n.h / q.h; } q = n; comuni.uDpr.value = n.dpr; comuni.uSch.value.set(n.W, n.H); if (uguale) { bersagliNuovi = true; return; }
    daSistemare = true; clearTimeout(tRiquadro); tRiquadro = setTimeout(() => { sistema(); desta(600); }, sistemata ? 160 : 0);
  }
  function sistema() {
    if (!daSistemare || !q || !grezzi.pezzi.length) return; daSistemare = false; const misura = Math.max(0.62, Math.min(1.12, Math.sqrt(Math.min(q.w / 900, q.h / 470)))), P = [...pezzi.values()].filter(inVista), ampio = Math.round(Math.max(1, Math.min(1.35, Math.sqrt(25 / (P.length + 8)))) * 20) / 20;
    if (ampio !== largo) { largo = ampio; strato.style.setProperty('--nomi', q.poco ? 1 : ampio); for (const p of P) p.w = 0; }
    for (const p of P) { p.r = (RAGGIO[p.tipo] || 5) * misura * (p.id === CENTRO ? Math.min(1.2, largo) : largo) * (1 + 0.2 * p.prof); if (!p.w) { p.w = p.et.offsetWidth; p.h = p.et.offsetHeight; } } const mis = P.map(p => ({ id: p.id, tipo: p.tipo, r: p.r, w: q.muta ? 26 : p.w || p.nome.length * 7 + 20, h: q.muta ? 6 : p.h || 18, sciolto: p.sciolto })), F = [...fili.values()].filter(f => !f.via && P.some(p => p.id === f.a) && P.some(p => p.id === f.b)).map(f => ({ a: f.a, b: f.b, f: f.meta, x: f }));
    const ricordi = q.poco ? {} : posti, D = disponi(mis, F, q, ricordi), k = pieghe(D, F), punti = []; F.forEach((f, i) => { f.x.piega = k[i]; }); if (!q.poco) { posti = ricorda(D, q); try { localStorage.setItem(casella(), JSON.stringify(posti)); } catch {} }
    const di = new Map(D.map(p => [p.id, p])); F.forEach((f, i) => { const a = di.get(f.a), b = di.get(f.b), c = [(a.x + b.x) / 2 - (b.y - a.y) * k[i], (a.y + b.y) / 2 + (b.x - a.x) * k[i]]; for (let j = 1; j < 14; j++) punti.push(sullaCurva([a.x, a.y], c, [b.x, b.y], j / 14)); });
    for (const d of D) { const p = pezzi.get(d.id); p.tx = d.x; p.ty = d.y; if (!sistemata || !p.vita || calmo()) { p.x = d.x; p.y = d.y; } }
    const forza = new Map(); for (const f of F) for (const id of [f.a, f.b]) forza.set(id, (forza.get(id) || 0) + f.f); const N = q.muta ? new Map() : nomi(D.map(p => ({ ...p, w: pezzi.get(p.id).w, h: pezzi.get(p.id).h, sempre: ['centro', 'parte', 'modulo', 'sub'].includes(p.tipo), conta: forza.get(p.id) || 0 })), punti, q); for (const p of P) { p.posto = N.get(p.id) || null; p.sotto = [0, p.r + 5 + p.h / 2]; }
    sistemata = true; bersagliNuovi = true; evidenzia();
  }
  const mondo = (x, y, z) => { const k = (q.z - z) / q.z / q.ppu; return [(q.cx + x - q.nx) * k, (q.ny - q.cy - y) * k, z]; };
  /** Dove vanno le particelle del nucleo: dentro i pallini, in proporzione a quanto contano. */
  function bersagli() { if (!sistemata || !bersagliNuovi) return null; bersagliNuovi = false; const s = 1 / 1.12, m = (x, y, z) => mondo(x, y, z).map(v => v * s); return { punti: [...pezzi.values()].filter(inVista).map(p => [...m(p.tx, p.ty, z(p)), p.r / q.ppu, PESO[p.tipo] ?? 1, p.tipo === 'centro' ? -1 : sorte(p.id, 5)]), polvere: c => { const a = c() * 6.283, r = Math.sqrt(c()) * 0.56; return m(Math.cos(a) * r * q.w, Math.sin(a) * r * q.h, -0.02); } }; }
  const z = () => 0;

  /* ---------- un quadro */
  function passo(dt, M, k) {
    visibile = M; gruppo.visible = M > 0.3 && sistemata; if (!q || !sistemata) return false; const piano = calmo(), corre = 1 - Math.exp(-dt * 4.5), ora = performance.now(); comuni.uVis.value = sfuma(0.42, 0.9, M); visFili.value = sfuma(0.7, 0.99, M); let mosso = false, n = 0;
    for (const p of pezzi.values()) {
      const vede = inVista(p), dx = p.tx - p.x, dy = p.ty - p.y; if (Math.abs(dx) + Math.abs(dy) > 0.4) { const v = piano ? 1 : corre; p.x += dx * v; p.y += dy * v; mosso = true; }
      const meta = vede ? 1 : 0; if (Math.abs(meta - p.vita) > 0.01) { p.vita += (meta - p.vita) * (piano ? 1 : 1 - Math.exp(-dt * 5)); mosso = true; } else p.vita = meta; if (p.via && p.vita <= 0.01) { p.et.remove(); pezzi.delete(p.id); continue; }
      const attivo = p.uso > 0 || p.meta === 1 || p.fino > ora || scelti.has(p.id) ? 1 : p.meta > 0 ? 0.25 : 0, batte = p.sciolto && !piano ? 0.22 + 0.22 * Math.sin(U.uT.value * 1.7 + p.fase) : 0; if (Math.abs(attivo - p.luce) > 0.02) { p.luce += (attivo - p.luce) * Math.min(1, corre * 1.4); mosso = true; } p.velo += (velo(p) - p.velo) * Math.min(1, corre * 3); p.cerchio += ((sopra?.id === p.id || tiro?.verso === p.id || tiro?.da === p.id ? 1 : 0) - p.cerchio) * Math.min(1, corre * 4);
      const su = p.sciolto && !piano ? Math.sin(U.uT.value * 0.9 + p.fase) * 3 : 0; p.X = q.cx + p.x; p.Y = q.cy + p.y + su; if (!p.vita || n >= TUTTI) continue; const w = mondo(p.x, p.y + su, z(p)); ap.pos.array.set(w, n * 3); ap.g.array[n] = p.r * (0.35 + 0.65 * p.vita) * (1 + p.luce * 0.16); ap.l.array[n] = Math.min(1, p.luce * (p.tipo === 'centro' ? 0.45 : 1) + batte + (sopra?.id === p.id ? 0.35 : 0)); ap.s.array[n] = p.cerchio; ap.d.array[n] = (p.prof + 1) / 2; ap.v.array[n] = p.vita * p.velo; ap.t.array[n] = p.tipo === 'modulo' ? 1 : p.tipo === 'skill' ? 0.45 : 0; n++;
    }
    gp.setDrawRange(0, n); for (const a of Object.values(ap)) a.needsUpdate = true; n = 0;
    for (const f of [...fili.values()]) {
      const a = pezzi.get(f.a), b = pezzi.get(f.b); if (f.via) { f.via = piano ? 1 : f.via + dt / 0.9; mosso = true; } if (f.via >= 1 || !a || !b) { fili.delete(f.k); continue; } if (f.ospite && !f.uso && ora > f.ospite) f.via = 0.001; if (f.cresce < 1) { f.cresce = Math.min(1, f.cresce + dt / 0.7); mosso = true; } if (Math.abs(f.meta - f.f) > 0.004) { f.f += (f.meta - f.f) * corre; mosso = true; }
      const lav = f.uso > 0 ? 1 : 0; if (Math.abs(lav - f.luce) > 0.02) { f.luce += (lav - f.luce) * corre; mosso = true; } if (f.uso > 0 && !f.imp && !piano) manda(f, f.verso); if (f.imp) { f.imp.t += dt * 1000 / f.imp.dur; mosso = true; if (f.imp.t >= 1) { const v = pezzi.get(f.imp.verso > 0 ? f.b : f.a); if (v) v.fino = Math.max(v.fino, ora + 420); f.imp = null; } }
      f.velo += (veloFilo(f) - f.velo) * Math.min(1, corre * 3); if (!a.vita || !b.vita || n >= FILI) continue; corda(n++, a, b, f.piega, 0.75 + f.f * f.f * 2.5 + f.luce * 0.9 + (sopra?.k === f.k ? 1 : 0), Math.min(1, f.f * 0.62 + f.luce * 0.5 + (sopra?.k === f.k || sopra?.id && (f.a === sopra.id || f.b === sopra.id) ? 0.35 : 0)), f.bloccato, f.velo * Math.min(a.vita, b.vita), f.cresce, f.via, f.imp ? (f.imp.verso > 0 ? f.imp.t : 1 - f.imp.t) : -1, f.imp?.male ? 1 : 0, f.seme ??= sorte(f.k, 3));
    }
    if (tiro?.attivo) { const a = pezzi.get(tiro.da), v = pezzi.get(tiro.verso); if (a) corda(n++, a, v || { x: tiro.x - q.cx, y: tiro.y - q.cy, prof: a.prof, r: 2 }, 0.06, 1.9, tiro.puo === false ? 0.25 : 0.95, false, 1, 1, 0, -1, tiro.puo === false ? 1 : 0); }
    gf.instanceCount = n; for (const a of Object.values(af)) a.needsUpdate = true; scritte(M > 0.75 && aperta); return mosso;
  }
  const sfuma = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function corda(n, a, b, piega, spesso, luce, bloccato, velo, cresce, via, imp, male, seme = 0.5) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) + 0.01, za = z(a), zb = z(b); af.ia.array.set(mondo(a.x, a.y, za), n * 3); af.ib.array.set(mondo(b.x, b.y, zb), n * 3); af.ic.array.set(mondo((a.x + b.x) / 2 - dy * piega, (a.y + b.y) / 2 + dx * piega, (za + zb) / 2), n * 3);
    af.ik.array.set([spesso * (1 + 0.18 * (a.prof + b.prof) / 2), luce, bloccato ? 1 : 0, velo], n * 4); af.ii.array.set([cresce, via, imp, male], n * 4); af.it.array.set([Math.min(0.45, a.r * 0.8 / l), Math.max(0.55, 1 - b.r * 0.8 / l), (a.prof + 1) / 2, (b.prof + 1) / 2], n * 4); af.il.array[n] = l; af.iz.array[n] = seme;
  }
  const manda = (f, verso = 1, male = false, dur) => { f.imp = { t: 0, verso, male, dur: dur || Math.max(420, Math.min(1100, lungo(f) * 3.2)) }; }, lungo = f => { const a = pezzi.get(f.a), b = pezzi.get(f.b); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 100; };

  /* ---------- i nomi */
  const vicino = (p, id) => p.id === id || fili.has(chiave(p.id, id)) && !fili.get(chiave(p.id, id)).via, velo = p => tiro?.attivo ? 1 : sopra?.id && !vicino(p, sopra.id) ? 0.38 : sopra?.k && ![fili.get(sopra.k)?.a, fili.get(sopra.k)?.b].includes(p.id) ? 0.5 : 1, veloFilo = f => tiro?.attivo ? 0.55 : sopra?.id && f.a !== sopra.id && f.b !== sopra.id ? 0.16 : sopra?.k && sopra.k !== f.k ? 0.35 : 1;
  /** Passando su un pallino si leggono anche i nomi dei suoi vicini che di solito non trovano posto. */
  function evidenzia() {
    const id = sopra?.id, f = sopra?.k && fili.get(sopra.k), chi = id ? [...pezzi.values()].filter(p => vicino(p, id)).map(p => p.id) : f ? [f.a, f.b] : null; for (const p of pezzi.values()) { p.vivo = p.posto; p.forte = false; } if (!chi || !q) return;
    const s = new Set(chi), P = [...pezzi.values()].filter(inVista), D = P.map(p => ({ id: p.id, x: p.tx, y: p.ty, r: p.r, w: s.has(p.id) ? p.w : 0, h: p.h, sempre: p.id === id || !!f, conta: p.id === id ? 99 : 1 })), gia = new Map(P.filter(p => s.has(p.id) && p.posto).map(p => [p.id, p.posto])), N = nomi(D, [], q, gia), quadro = (p, l) => [p.tx + l[0] - p.w / 2, p.ty + l[1] - p.h / 2, p.tx + l[0] + p.w / 2, p.ty + l[1] + p.h / 2], nuovi = P.filter(p => N.has(p.id) && !p.posto).map(p => quadro(p, N.get(p.id)));
    for (const p of P) { if (N.has(p.id)) { p.vivo = N.get(p.id); p.forte = true; } else if (p.posto) { const b = quadro(p, p.posto); if (nuovi.some(c => c[0] < b[2] && b[0] < c[2] && c[1] < b[3] && b[1] < c[3])) p.vivo = null; } }
  }
  function scritte(si) {
    for (const p of pezzi.values()) { const l = p.vivo || null, op = !si || p.via || !inVista(p) || !l && !p.forte ? 0 : p.forte || !sopra && !tiro?.attivo ? Math.min(1, p.vita) * (['strumento', 'skill'].includes(p.tipo) ? 0.9 : 1) : tiro?.attivo ? 0.75 : 0.22, [dx, dy] = l || p.sotto || [0, 20];
      const t = `translate(${(p.X + dx).toFixed(1)}px,${(p.Y + dy).toFixed(1)}px) translate(-50%,-50%)`; if (p.dT !== t) p.et.style.transform = p.dT = t; const o = op.toFixed(2); if (p.dO !== o) { p.et.style.opacity = p.dO = o; p.et.style.pointerEvents = op > 0.1 ? 'auto' : 'none'; p.et.classList.toggle('vivo', p.forte && si); p.et.style.zIndex = p.forte ? 1400 : 1000 + Math.round(p.prof * 50); } }
  }

  /* ---------- chi lavora */
  const scorri = (da, a, ok = true) => { let f = fili.get(chiave(da, a)); if (f?.via) f = null; if (!f) { if (!pezzi.has(da) || !pezzi.has(a) || da === a) return null; f = { k: chiave(da, a), a: da, b: a, f: 0.1, meta: 0.1, cresce: calmo() ? 1 : 0, via: 0, luce: 0, velo: 1, uso: 0, piega: 0.12, imp: null, ospite: performance.now() + 6000 }; fili.set(f.k, f); } manda(f, f.a === da ? 1 : -1, !ok); return f; };
  const vive = id => pezzi.has(id) && inVista(pezzi.get(id));
  /** Uno strumento comincia o finisce: si accendono lui e il filo di chi lo usa. Falso se nella mappa non c'è. */
  function usa(id, su, da = CENTRO) {
    if (!vive(id)) return false; const p = pezzi.get(id), chi = vive(da) ? da : CENTRO; p.uso = Math.max(0, p.uso + (su ? 1 : -1)); if (!su) p.fino = performance.now() + 1600; const f = scorri(su ? chi : id, su ? id : chi); if (f) { f.uso = Math.max(0, f.uso + (su ? 1 : -1)); f.verso = f.a === chi ? 1 : -1; if (f.ospite) f.ospite = performance.now() + 6000; } desta(3000); return true;
  }

  /* ---------- toccarla */
  const scherno = (f, x, y) => { const a = pezzi.get(f.a), b = pezzi.get(f.b); if (!a?.vita || !b?.vita || f.via) return Infinity; const dx = b.x - a.x, dy = b.y - a.y, c = [(a.X + b.X) / 2 - dy * f.piega, (a.Y + b.Y) / 2 + dx * f.piega]; let m = Infinity, [px, py] = [a.X, a.Y]; for (let i = 1; i <= 16; i++) { const [nx, ny] = sullaCurva([a.X, a.Y], c, [b.X, b.Y], i / 16), l = (nx - px) ** 2 + (ny - py) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - px) * (nx - px) + (y - py) * (ny - py)) / l)); m = Math.min(m, Math.hypot(px + (nx - px) * t - x, py + (ny - py) * t - y)); px = nx; py = ny; } return m; };
  /** Che cosa c'è sotto il puntatore: prima i pallini, poi i fili. */
  function sotto(x, y, dito = false, soloPezzi = false) {
    if (!aperta || visibile < 0.75 || !q) return null; let bene = null, m = dito ? 24 : 11; for (const p of pezzi.values()) { if (!p.vita || !inVista(p)) continue; const d = Math.hypot(p.X - x, p.Y - y) - p.r; if (d < m) { m = d; bene = { id: p.id }; } } if (bene || soloPezzi) return bene; m = dito ? 14 : 6; for (const f of fili.values()) { const d = scherno(f, x, y); if (d < m) { m = d; bene = { k: f.k, a: f.a, b: f.b }; } } return bene;
  }
  const uguali = (a, b) => a?.id === b?.id && a?.k === b?.k;
  function guarda(s) { if (uguali(s, sopra)) return; sopra = s; evidenzia(); desta(1200); }
  function clic(id) { if (tiro?.fatto) return; const p = pezzi.get(id); if (!p) return; const o = p.tipo === 'sub' && ospiti.get(id.slice(4)); o ? o.apri?.() : mano ? mano.pezzo(id) : etichetta(id) && mano === null && legge?.(id); }
  let legge = null, cheFa = 0;
  function giu(e, id) { const dito = e.pointerType !== 'mouse', s = id ? { id } : sotto(e.clientX, e.clientY, dito); if (!s) return false; tiro = { da: s.id || null, filo: s.k ? s : null, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, attivo: false, verso: null, daNome: !!id, pid: e.pointerId, dito }; return true; }
  function muovi(e) {
    if (tiro && !tiro.fatto) { tiro.x = e.clientX; tiro.y = e.clientY; if (!tiro.attivo && mano && tiro.da && !tiro.da.startsWith('sub:') && Math.hypot(tiro.x - tiro.x0, tiro.y - tiro.y0) > (tiro.dito ? 10 : 6)) { tiro.attivo = true; sopra = null; evidenzia(); } if (tiro.attivo) { const v = sotto(tiro.x, tiro.y, tiro.dito, true)?.id, verso = v && v !== tiro.da && !v.startsWith('sub:') ? v : null; if (verso !== tiro.verso) { tiro.verso = verso; tiro.puo = verso ? undefined : null; chiedi(verso); } if (!verso) di(Tr('Portalo su un altro pallino')); mettiDice(); desta(1500); } return true; }
    if (e.pointerType === 'mouse' && e.buttons === 0) guarda(sotto(e.clientX, e.clientY)); return !!sopra;
  }
  const di = t => { dice.hidden = !t; if (t) dice.textContent = t; }, mettiDice = () => { const w = dice.offsetWidth, x = Math.max(8, Math.min(q.W - w - 8, tiro.x + 16)), y = tiro.dito ? tiro.y - 62 : tiro.y + 18; dice.style.transform = `translate(${x}px,${Math.max(6, y)}px)`; };
  /** La scritta vicino al puntatore dice che cosa cambierebbe davvero, prima di lasciare il filo. */
  async function chiedi(verso) { const n = ++cheFa; if (!verso) return; const f = fili.get(chiave(tiro.da, verso)), nomeA = pezzi.get(tiro.da).nome, nomeB = pezzi.get(verso).nome; di(`${nomeA} → ${nomeB}`); let r = null; try { r = await mano.effetto(tiro.da, verso); } catch {} if (n !== cheFa || !tiro) return; tiro.puo = !!r; di(!r ? Tr`${nomeA} e ${nomeB} non hanno modo di aiutarsi` : f && !f.via ? Tr`Sono già collegati: ${r}` : r); mettiDice(); desta(1500); }
  function su(e) {
    const t = tiro; if (!t || t.fatto) return false; di(''); cheFa++; if (!t.attivo) { tiro = null; if (e.type === 'pointercancel') return true; if (t.filo) mano?.filo(t.filo.a, t.filo.b, { x: t.x, y: t.y }); else if (!t.daNome) clic(t.da); return true; }
    // Il clic che il browser manda dopo il trascinamento non deve aprire il pezzo.
    t.attivo = false; t.fatto = true; setTimeout(() => { if (tiro === t) tiro = null; }, 60); if (e.type !== 'pointercancel' && t.verso && t.puo !== false) mano.tira(t.da, t.verso); evidenzia(); desta(1500); return true;
  }
  strato.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-pezzo]'); if (b && e.button === 0 && aperta) { giu(e, b.dataset.pezzo); if (e.pointerType !== 'mouse') b.releasePointerCapture?.(e.pointerId); } });
  strato.addEventListener('pointerover', e => { const b = e.target.closest?.('[data-pezzo]'); if (b && e.pointerType === 'mouse' && !tiro) guarda({ id: b.dataset.pezzo }); });
  // Con la tastiera: Tab entra nella mappa, le frecce vanno al pallino più vicino da quella parte, Invio lo apre.
  strato.addEventListener('focusin', e => { const b = e.target.closest?.('[data-pezzo]'); if (!b || !aperta) return; for (const p of pezzi.values()) p.et.tabIndex = p.et === b ? 0 : -1; if (b.matches(':focus-visible')) guarda({ id: b.dataset.pezzo }); }); strato.addEventListener('focusout', e => { if (sopra?.id === e.target.dataset?.pezzo) guarda(null); });
  strato.addEventListener('keydown', e => { const v = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key], o = v && pezzi.get(e.target.dataset?.pezzo); if (!o) return; e.preventDefault(); let bene = null, m = Infinity; for (const p of pezzi.values()) { if (p === o || !inVista(p)) continue; const dx = p.X - o.X, dy = p.Y - o.Y, avanti = dx * v[0] + dy * v[1], lato = Math.abs(dx * v[1]) + Math.abs(dy * v[0]); if (avanti > 4 && avanti + lato * 2.2 < m) { m = avanti + lato * 2.2; bene = p; } } if (bene) { bene.et.style.pointerEvents = 'auto'; bene.et.focus(); guarda({ id: bene.id }); } });

  document.fonts?.ready.then(() => { for (const p of pezzi.values()) p.w = 0; if (pezzi.size) { daSistemare = true; sistema(); } });
  return {
    gruppo, dati, riquadro, passo, bersagli, usa, giu, muovi, su, sotto, guarda, vive, scorri: (a, b, ok) => vive(a) && vive(b) && !!scorri(a, b, ok), get sopra() { return sopra; }, get tiro() { return !!tiro; },
    apri(si) { if (aperta === si) return; aperta = si; if (si) sistema(); else { sopra = null; tiro = null; di(''); evidenzia(); } const c = pezzi.get(CENTRO); for (const p of pezzi.values()) p.et.tabIndex = si && p === c ? 0 : -1; },
    /** Chi può cambiarla: { pezzo(id), filo(a, b, dove), tira(a, b), effetto(a, b) }. Senza, la mappa si guarda soltanto. */
    comanda(m) { mano = m; }, chiLegge(f) { legge = f; },
    /** Punto della scena dove sta un pezzo. */
    dove: id => { const p = pezzi.get(id); return p && q ? mondo(p.x, p.y, z(p)) : null; }, pezzo: id => pezzi.get(id), nome: id => pezzi.get(id)?.nome,
    regione(id, meta) { const p = pezzi.get(id); if (p) p.meta = meta; }, rimisura(id) { const p = pezzi.get(id); if (p) { testo(p, p); p.w = 0; daSistemare = true; clearTimeout(tRiquadro); tRiquadro = setTimeout(() => { sistema(); desta(600); }, 200); } },
    /** Accende dei pezzi finché qualcosa li sta provando, o per qualche secondo se sono appena cambiati. */
    prova(ids, si = true) { for (const id of ids || []) si ? scelti.set(id, 1) : scelti.delete(id); if (!ids) scelti.clear(); desta(2500); }, segna(ids, ms = 3500) { const t = performance.now() + ms; for (const id of ids) { const p = pezzi.get(id); if (p) p.fino = t; } desta(ms + 1500); },
    ospite(id, nome, f) { if (ospiti.has(id)) return; ospiti.set(id, { nome, apri: f }); dati(grezzi); }, viaOspite(id) { if (ospiti.delete(id)) dati(grezzi); }, spegni() { for (const p of pezzi.values()) { p.uso = 0; p.meta = 0; } for (const f of fili.values()) f.uso = 0; }, dimentica() { posti = {}; daSistemare = true; sistema(); }, elenco: () => [...pezzi.values()], legami: () => [...fili.values()],
  };
}
