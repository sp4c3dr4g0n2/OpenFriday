// Il nucleo e il cervello, senza ciò che sta attorno. Li disegnano così sia la scena grande sia il companion sul desktop: è lo stesso oggetto.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ANCORE, caso, puntoCervello, puntoNucleo } from './forme.js';

export const IDR = Object.keys(ANCORE), TACCHE = 72;
/** Per ogni stato: quanto gira in fretta e quanta luce fa. */
export const RIT = { quiete: [0.05, 0.7], ascolta: [0.12, 0.85], pensa: [0.85, 0.95], strumento: [0.5, 0.95], scrive: [0.32, 1.05], parla: [0.25, 1.1], attende: [0, 0.6], errore: [0, 0.45] };
/** Di una parte che lavora la bobina e la regione sono piene; di una che ha finito restano appena accese. */
export const accesa = st => ['pensa', 'scrive', 'strumento', 'attende'].includes(st) ? 1 : st === 'fatto' ? 0.25 : 0;
// `po`: 1 per la polvere sparsa attorno alla mappa, più fioca. Nella mappa ogni particella brilla per conto suo. Con `uMap` a zero, come nel companion, il nucleo si apre nella forma del cervello.
const VS = `attribute vec3 b; attribute float reg; attribute float cs; attribute float po; uniform float uM,uT,uPx,uGiro,uLiv,uSc,uDa,uA,uMap; uniform float uAtt[8]; varying float vA,vR; varying float vL,vN,vO;
void main(){ float m=smoothstep(0.,1.,clamp(uM*1.7-cs*.7,0.,1.)); vec3 p=position; float an=uGiro*(length(p.xy)>.95?-.35:length(p.xy)>.6?0.:1.); p.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*p.xy; if(length(position)<.5) p*=1.+uLiv*.35+.03*sin(uT*1.7+cs*6.); p*=1.+uSc*(.25+cs*1.1); p.z+=uSc*(cs-.5)*2.2;
vec3 q=mix(p,b,m); q+=sin(m*3.1416)*.55*normalize(b+vec3(.001))*(cs-.2); vA=uAtt[int(reg)]*m; q+=normalize(b)*vA*.025*sin(uT*9.+cs*40.);
vec4 v=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; gl_PointSize=uPx*(1.+vA*1.1+(1.-m)*uLiv)*(.55+cs*.75)/-v.z; vR=m; vN=(1.-step(.5,length(position)))*(1.-m); vL=1.-smoothstep(uA,uDa,-v.z); vO=1.+uMap*m*(.5*sin(uT*(.6+cs*1.6)+cs*90.)-po*.45); }`;
const FS = `uniform vec3 uC,uS; uniform float uForza; varying float vA,vR,vL,vN,vO; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d); if(r>.25) discard; float a=smoothstep(.25,.02,r); vec3 c=mix(mix(uC,uS,.3+.08*vR),uC*1.5+.12,vA); c=mix(c,uC*1.35+.1,vN); gl_FragColor=vec4(c,a*(.2+.55*vL)*(uForza+vA*1.4+vN*1.1)*vO); }`;

/** Riflessi da stanza chiara e una luce di taglio: è ciò che fa sembrare metallo il metallo. */
export function luci(r, scena) { const pm = new T.PMREMGenerator(r); scena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scena.environmentIntensity = 0.32; pm.dispose(); const l = new T.DirectionalLight('#fff', 1.5); l.position.set(-3, 4, 5); scena.add(l); return l; }
const posto = new T.Object3D(), fermo = () => { posto.position.set(0, 0, 0); posto.rotation.set(0, 0, 0); posto.scale.setScalar(1); };
/** `n` blocchi uguali in cerchio, dalle dodici in senso orario. */
export function corona(n, raggio, geo, mat, da = 0) { const m = new T.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { const a = Math.PI / 2 - (i + 0.5 + da) / n * 2 * Math.PI; posto.position.set(Math.cos(a) * raggio, Math.sin(a) * raggio, 0); posto.rotation.z = a; posto.updateMatrix(); m.setMatrixAt(i, posto.matrix); } fermo(); m.frustumCulled = false; return m; }

export function creaNucleo(N) {
  const gruppo = new T.Group(), anelli = new T.Group(), U = { uM: { value: 0 }, uT: { value: 0 }, uPx: { value: 16 }, uGiro: { value: 0 }, uLiv: { value: 0 }, uSc: { value: 0 }, uDa: { value: 7.4 }, uA: { value: 3.2 }, uMap: { value: 0 }, uAtt: { value: new Array(8).fill(0) }, uC: { value: new T.Color() }, uS: { value: new T.Color() }, uForza: { value: 0.8 } }; gruppo.add(anelli);
  const g = new T.BufferGeometry(); { const a = [], b = [], reg = [], cs = []; for (let i = 0; i < N; i++) { a.push(...puntoNucleo(i, N)); const q = puntoCervello(); b.push(...q); let m = 9, k = 7; IDR.forEach((id, j) => { const c = ANCORE[id], d = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]); if (d < m) { m = d; k = j; } }); reg.push(m < 0.8 ? k : 7); cs.push(caso()); }
    for (const [n, v, s] of [['position', a, 3], ['b', b, 3], ['reg', reg, 1], ['cs', cs, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(v, s)); g.boundingSphere = new T.Sphere(new T.Vector3(), 4); gruppo.add(new T.Points(g, new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); }
  // Anelli di misura: contesto della conversazione, memoria video, consumo Gemini al minuto. Ogni tacca è un blocco di metallo: quelle accese sono la parte occupata.
  const metallo = new T.MeshStandardMaterial({ color: '#59626e', metalness: 0.95, roughness: 0.34, transparent: true });
  const anello = (raggio, sp, prof, forte) => { const l = 2 * Math.PI * raggio / TACCHE * 0.62, luceM = new T.MeshBasicMaterial({ transparent: true }), o = new T.Group(), acceso = corona(TACCHE, raggio, new T.BoxGeometry(sp * 0.86, l * 0.9, prof * 1.35), luceM); acceso.count = 0; o.add(corona(TACCHE, raggio, new T.BoxGeometry(sp, l, prof), metallo), acceso); anelli.add(o); return { o, acceso, luceM, forte, f: 0, meta: 0 }; };
  const misure = { contesto: anello(1.2, 0.085, 0.1, 1), vram: anello(1.325, 0.05, 0.07, 0.72), gemini: anello(1.41, 0.05, 0.05, 0.8) }; misure.contesto.o.position.z = 0.12; misure.gemini.o.position.z = -0.12;
  // Le bobine del reattore: sette, una per ogni parte del cervello. Accesa fioca se quella parte ha un modello, piena mentre lavora.
  const NB = IDR.length, FB = [0.14, 0.86], angB = (s, f) => Math.PI / 2 - (s + f) / NB * 2 * Math.PI, bobine = new T.Group(), rame = new T.MeshStandardMaterial({ color: '#9aa6b5', metalness: 0.9, roughness: 0.52, transparent: true }); anelli.add(bobine);
  { const SP = 9, m = new T.InstancedMesh(new T.BoxGeometry(0.262, 0.018, 0.17), rame, NB * SP); let n = 0; for (let s = 0; s < NB; s++) for (let j = 0; j < SP; j++) { const a = angB(s, FB[0] + (FB[1] - FB[0]) * j / (SP - 1)); posto.position.set(Math.cos(a) * 0.765, Math.sin(a) * 0.765, 0); posto.rotation.set(0, 0, a); posto.updateMatrix(); m.setMatrixAt(n++, posto.matrix); } m.frustumCulled = false; bobine.add(m);
    const arco = (FB[1] - FB[0]) / NB * 2 * Math.PI + 0.05; for (const r of [0.632, 0.898]) for (const z of [-0.1, 0.1]) { const g = new T.TorusGeometry(r, 0.013, 6, 22, arco), q = new T.InstancedMesh(g, rame, NB); for (let s = 0; s < NB; s++) { posto.position.set(0, 0, z); posto.rotation.set(0, 0, angB(s, FB[1]) - 0.025); posto.updateMatrix(); q.setMatrixAt(s, posto.matrix); } q.frustumCulled = false; bobine.add(q); } }
  const piastre = (() => { const s = new T.Shape(), a = (FB[1] - FB[0]) / NB * Math.PI; s.absarc(0, 0, 0.885, -a, a, false); s.absarc(0, 0, 0.645, a, -a, true); const m = new T.InstancedMesh(new T.ShapeGeometry(s, 14), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), NB), c = new T.Color(); for (let i = 0; i < NB; i++) { posto.position.set(0, 0, 0.09); posto.rotation.set(0, 0, angB(i, 0.5)); posto.updateMatrix(); m.setMatrixAt(i, posto.matrix); m.setColorAt(i, c); } fermo(); m.frustumCulled = false; bobine.add(m); return m; })(), accese = Array(NB).fill(0), tinto = new T.Color();
  // L'onda che parte dal nucleo quando cambia chi hai davanti.
  const onda = new T.Mesh(new T.RingGeometry(0.978, 1, 128), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); onda.visible = false; gruppo.add(onda); let tOnda = 0, luce = 0.8, chiaro = 1;
  return {
    gruppo, anelli, U, metallo, rame, misure,
    /** Aprendosi il nucleo si raccoglie nei pallini della mappa invece che nella forma del cervello. `punti`: [x, y, z, raggio, peso, forma], `polvere(caso)`: dove resta il poco che avanza. */
    verso(punti, polvere) {
      const b = g.attributes.b, n = b.count, reg = g.attributes.reg, tot = punti.reduce((s, p) => s + p[4], 0), po = new Float32Array(n), fine = []; let x = 11; const c = () => (x = (x * 16807) % 2147483647) / 2147483647; punti.reduce((s, p, i) => fine[i] = s + p[4] / tot, 0);
      // Nessuna nuvola è uguale a un'altra: dalla sua `forma` vengono quanti bracci ha, quanto girano, quanto è schiacciata e quanto è raccolta. Il centro (forma -1) resta il nucleo di sempre, in piccolo.
      const nasce = punti.map(p => { let y = 1 + Math.floor((p[5] ?? 0.5) * 2147483000); const d = () => (y = (y * 48271) % 2147483647) / 2147483647; d(); return { bracci: Math.floor(d() * 5), gira: (d() - 0.5) * 7, piatta: 0.5 + d() * 0.5, storta: d() * 3.1416, raccolta: 0.62 + d() * 0.75, vuota: d() < 0.3 ? 0.34 : 0, sparsa: 0.12 + d() * 0.3 }; }), gira3 = 0.42, a0 = g.attributes.position;
      for (let i = 0; i < n; i++) {
        reg.array[i] = 7; if (c() < 0.07 || !punti.length) { po[i] = 1; b.array.set(polvere(c), i * 3); continue; } const u = c(), m = Math.max(0, fine.findIndex(f => u <= f)), k = punti[m], q = nasce[m]; let X, Y, Z = (c() - 0.5) * 0.3;
        if (k[5] === -1) { const y = a0.getY(i), z = a0.getZ(i), s = 0.72; X = a0.getX(i) * s; Y = (y * Math.cos(gira3) - z * Math.sin(gira3)) * s; Z = (y * Math.sin(gira3) + z * Math.cos(gira3)) * s; }
        else { let r = q.vuota + (1 - q.vuota) * Math.pow(c(), q.raccolta), a = c() * 6.283; if (q.bracci > 1 && c() < 0.72) a = Math.floor(c() * q.bracci) / q.bracci * 6.283 + r * q.gira + (c() + c() - 1) * q.sparsa * 2; if (c() < 0.14) r *= 1 + c() * 0.7; const x = r * Math.cos(a), y = r * Math.sin(a) * q.piatta; X = x * Math.cos(q.storta) - y * Math.sin(q.storta); Y = x * Math.sin(q.storta) + y * Math.cos(q.storta); }
        b.array[i * 3] = k[0] + k[3] * X; b.array[i * 3 + 1] = k[1] + k[3] * Y; b.array[i * 3 + 2] = k[2] + k[3] * Z;
      }
      b.needsUpdate = reg.needsUpdate = true; g.setAttribute('po', new T.BufferAttribute(po, 1)); U.uMap.value = 1;
    },
    onda() { tOnda = 1; }, /** Da dove parte l'onda. */ fuoco: onda.position, inOnda: () => tOnda > 0,
    tinta(p) { U.uC.value.set(p.accento); U.uS.value.set(p.argento); metallo.color.set(p.metallo); rame.color.copy(metallo.color).lerp(U.uS.value, 0.12); onda.material.color.copy(U.uC.value); for (const m of Object.values(misure)) m.luceM.color.copy(m === misure.vram ? U.uS.value : U.uC.value).multiplyScalar(m.forte); },
    /** Quanto è pieno un anello. Dice se cambia almeno una tacca: solo allora vale la pena ridisegnare. */
    misura(n, f) { const m = misure[n], v = Math.max(0, Math.min(1, f || 0)), si = Math.round(v * TACCHE) !== Math.round(m.meta * TACCHE); m.meta = v; return si; },
    /** Un quadro: forma, giro e luce. Restituisce quanto il nucleo è ancora cervello (0-1), quanto si vedono gli anelli e la voce che si spegne. */
    passo(dt, { stato, cervello, livello, calmo, andatura = 1, resa = 1 }) {
      const k = 1 - Math.exp(-dt * 4), [vel, lum] = RIT[stato] || RIT.quiete; U.uT.value += calmo ? 0 : dt * andatura; U.uGiro.value += calmo ? 0 : dt * vel * andatura; U.uM.value += (+cervello - U.uM.value) * (calmo ? 1 : 1 - Math.exp(-dt * 2.2)); luce += (lum - luce) * k; U.uForza.value = resa * luce * (1.5 + (U.uMap.value ? 0.3 : -0.15) * U.uM.value); U.uLiv.value += (livello - U.uLiv.value) * (1 - Math.exp(-dt * 14));
      const M = U.uM.value; chiaro = Math.max(0, 1 - M * 1.8); gruppo.scale.setScalar(1 + M * 0.12); for (const a of Object.values(misure)) { a.f += (a.meta - a.f) * k; a.acceso.count = Math.round(a.f * TACCHE); a.luceM.opacity = chiaro; } metallo.opacity = rame.opacity = chiaro; anelli.visible = chiaro > 0; return { M, chiaro, k, livello: livello * 0.92 };
    },
    /** `sparsi`: quanto le particelle partono lontane all'avvio. */
    ondeggia(dt, sparsi = 0) { if (tOnda > 0) { tOnda = Math.max(0, tOnda - dt / 1.05); const q = 1 - tOnda; onda.visible = tOnda > 0; onda.scale.setScalar(0.4 + q * 3.4); onda.material.opacity = tOnda * tOnda * 0.9; } U.uSc.value = Math.max(sparsi, tOnda > 0 ? Math.sin(Math.min(1, (1 - tOnda) * 1.5) * Math.PI) * 0.34 : 0); },
    /** `parte(i)` dà { meta: quanto lavora, pronta: ha un modello }. Con un modello solo lavora la prima bobina. */
    accendi(k, { lavora, cervello, parte }) { const l = IDR.map((_, i) => parte(i)), solo = lavora && !cervello && !l.some(x => x.meta === 1); for (let i = 0; i < NB; i++) { const x = l[i], v = x.meta === 1 || solo && i === 0 ? 0.85 + 0.15 * Math.sin(U.uT.value * 7 + i) : x.meta > 0 ? 0.4 : x.pronta === false ? 0.015 : 0.11; accese[i] += (v * chiaro - accese[i]) * k; piastre.setColorAt(i, tinto.copy(U.uC.value).multiplyScalar(accese[i])); U.uAtt.value[i] += (x.meta - U.uAtt.value[i]) * k; } piastre.instanceColor.needsUpdate = true; },
  };
}
