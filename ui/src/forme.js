// Le forme del nucleo e del cervello: le usano la scena grande, il globo sul desktop e la plancia.
// Posizione di ogni regione nel cervello: x destra, y alto, z fronte. Segue l'anatomia vera.
export const ANCORE = { coordinatore: [0.42, 0.62, 0.95], ragione: [-0.45, 0.2, 1.3], codice: [-0.5, 0.92, -0.35], ricerca: [1.0, -0.28, 0.2], critico: [0, 0.55, 0.15], memoria: [-0.3, -0.25, -0.1], visione: [0.35, 0.12, -1.35] };

let seme = 7; export const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
const onda = (x, y, z) => Math.sin(x * 5.1 + Math.sin(y * 3.7 + z * 2.1) * 1.9) * Math.cos(z * 4.6 + Math.sin(x * 2.9 - y * 4.1) * 1.7) + 0.5 * Math.sin(y * 7.3 + Math.sin(z * 5.9 + x * 3.1) * 1.4);
export function puntoCervello() {
  if (caso() < 0.1) { const a = caso() * 6.283, b = Math.acos(2 * caso() - 1), s = Math.sin(b); return [s * Math.cos(a) * 0.62, -0.62 + Math.cos(b) * 0.3 + Math.sin(a * 9) * 0.015, -0.88 + s * Math.sin(a) * 0.4]; }
  if (caso() < 0.025) { const t = caso(), a = caso() * 6.283; return [Math.cos(a) * 0.15 * (1 - t * 0.4), -0.55 - t * 0.75, -0.45 - t * 0.25 + Math.sin(a) * 0.15]; }
  for (;;) {
    const a = caso() * 6.283, c = 2 * caso() - 1, s = Math.sqrt(1 - c * c); let x = s * Math.cos(a), y = c, z = s * Math.sin(a); const f = Math.abs(onda(x * 1.25, y * 1.25, z * 1.25));
    if (f < 0.22 || caso() > 0.35 + f) continue;                                  // i solchi restano vuoti e disegnano le pieghe
    const r = 0.94 + Math.min(f, 1) * 0.09 - (caso() < 0.2 ? caso() * 0.25 : 0); x *= r * 1.06; z *= r * 1.42; y *= r * (y < 0 ? 0.62 : 0.95);
    if (Math.abs(x) < 0.05) continue; if (y < -0.35 && z < -0.45) continue; x += Math.sign(x) * 0.035; if (z > 0.5) { x *= 1 - (z - 0.5) * 0.16; } return [x, y, z];
  }
}
export function puntoNucleo(i, n) {
  const t = i / n, a = caso() * 6.283;
  if (t < 0.36) { const b = Math.acos(2 * caso() - 1), r = 0.42 + caso() * 0.03; return [r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)]; }
  if (t < 0.62) { const s = Math.floor(caso() * 7), b = 1.5708 - (s + 0.15 + caso() * 0.7) / 7 * 6.283, r = 0.69 + caso() * 0.15; return [r * Math.cos(b), r * Math.sin(b), (caso() - 0.5) * 0.16]; }
  const b = 0.05 * (caso() - 0.5), r = t < 0.8 ? 1.02 : 1.52; return [(r + b) * Math.cos(a), (r + b) * Math.sin(a), (caso() - 0.5) * 0.05];
}
