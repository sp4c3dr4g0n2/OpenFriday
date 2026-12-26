// I testi dell'interfaccia nella lingua scelta: il dizionario arriva dal motore prima di questa pagina (server/lingua.js).
const L = () => globalThis.__L || { lingua: 'it', loc: 'it', d: null };
export const LINGUA = L().lingua, IT = LINGUA === 'it', LOC = L().loc;
/** Il programma gira su Windows: non conta da dove si guarda la pagina. */
export const WIN = !!L().win;
export function Tr(t, ...v) {
  const d = L().d; if (typeof t === 'string') return d && Object.hasOwn(d, t) ? d[t] : t;
  let k = t[0]; if (d) { for (let i = 0; i < v.length; i++) k += `{${i}}` + t[i + 1]; if (Object.hasOwn(d, k)) return d[k].replace(/\{(\d+)\}/g, (x, n) => n in v ? v[n] : x); k = t[0]; }
  for (let i = 0; i < v.length; i++) k += v[i] + t[i + 1]; return k;
}
