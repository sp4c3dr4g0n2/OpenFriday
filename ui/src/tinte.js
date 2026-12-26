// I colori di un agente nascono da tre scelte: accento, metallo e sfondo. Qui diventano tutte le altre sfumature,
// corrette quanto basta perché le scritte si leggano sempre.
import { Tr } from './lingua.js';
export const TAVOLOZZE = {
  fryday: [Tr('Argento e blu'), '#3ea2ff', '#c9d3e0', '#10151c'], jarvis: [Tr('Champagne e oro'), '#ffb13d', '#e8dcc4', '#17130c'], ultron: [Tr('Acciaio e rosso'), '#ff3b36', '#b9bec7', '#150f11'],
  smeraldo: [Tr('Smeraldo'), '#2fd6a0', '#c4d8d0', '#0c1613'], viola: [Tr('Viola'), '#a67bff', '#cfc8e0', '#130f1a'], rame: [Tr('Rame'), '#ff8a4c', '#dfcdc0', '#17110d'], ghiaccio: [Tr('Ghiaccio'), '#dff3ff', '#aab8c4', '#0f1317'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const luce = c => { const [r, g, b] = c.map(x => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const stacco = (a, b) => { const x = luce(a), y = luce(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const contrasto = (a, b) => stacco(rgb(a), rgb(b));
const verso = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k)), BIANCO = [255, 255, 255], NERO = [0, 0, 0], TESTO = [232, 237, 244];
function hsv([r, g, b]) { const v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h, v ? d / v : 0, v / 255]; }
const daHsv = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); });

export const diAgente = a => { if (a?.colori) return a.colori; const [, accento, metallo, fondo] = TAVOLOZZE[a?.tema] || TAVOLOZZE.fryday; return { accento, metallo, fondo }; };
/** Tutte le sfumature per l'interfaccia (`css`) e per la scena, più ciò che è stato corretto e perché. */
export function tinte({ accento, metallo, fondo }) {
  let f = rgb(fondo), a = rgb(accento), m = rgb(metallo); const note = [], corregge = (vero, passo, detto) => { if (vero()) return; for (let i = 0; i < 90 && !vero(); i++) passo(); note.push(detto); };
  corregge(() => stacco(TESTO, f) >= 12, () => f = verso(f, NERO, 0.05), Tr('Ho scurito lo sfondo: così chiaro non lasciava leggere le scritte.'));
  corregge(() => stacco(a, f) >= 4.5, () => a = verso(a, BIANCO, 0.04), Tr('Ho schiarito l\'accento: si confondeva con lo sfondo.'));
  const [th, ts, tv] = hsv(m), forza = Math.max(0.6, Math.min(1.05, 0.55 + 0.5 * tv)), acciaio = v => hex(daHsv(th, Math.min(0.6, ts * 2), v * forza));
  corregge(() => stacco(m, f) >= 7, () => m = verso(m, BIANCO, 0.04), Tr('Ho schiarito il metallo nelle scritte, dove era troppo scuro.'));
  const sfumature = [0.176, 0.435, 0.224, 0.149, 0.349, 0.161, 0.408, 0.204].map((v, i) => acciaio(v) + ['', ' 9%', ' 22%', ' 47%', ' 63%', ' 78%', ' 94%', ''][i]).join(','), buio = hex(verso(f, NERO, 0.67));
  return { note, css: { '--ac': hex(a), '--arg': hex(m), '--f': hex(f), '--t2': hex(daHsv(th, Math.min(0.17, ts * 1.3), 0.737)), '--su': stacco(BIANCO, a) >= 2 ? '#fff' : buio, '--metallo': `linear-gradient(104deg,${sfumature})` },
    scena: { accento: hex(a), argento: hex(m), fondo: buio, metallo: acciaio(0.431), ferro: acciaio(0.302), piatto: acciaio(0.133), lancetta: acciaio(0.65) } };
}
export const veste = ({ css }, e = document.documentElement) => { for (const [k, v] of Object.entries(css)) e.style.setProperty(k, v); };
