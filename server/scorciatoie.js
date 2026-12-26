// Scorciatoie globali. Le tiene KDE, quindi funzionano con qualsiasi programma davanti e compaiono anche nelle sue Impostazioni.
import { WIN } from './casa.js'; import { mano, eventi } from './windows/mano.js';
import { Tr } from './lingua.js';
import dbus from 'dbus-next'; import { cfg, salva } from './config.js'; import { connetti, seCade } from './schermi.js'; import { lista as protocolli } from './protocolli.js';
const MODI = { Ctrl: 0x04000000, Alt: 0x08000000, Shift: 0x02000000, Meta: 0x10000000 }, TASTI = { Spazio: 0x20, Esc: 0x01000000, Tab: 0x01000001, Backspace: 0x01000003, Invio: 0x01000004, Ins: 0x01000006, Canc: 0x01000007, Pausa: 0x01000008, Inizio: 0x01000010, Fine: 0x01000011, Sinistra: 0x01000012, Su: 0x01000013, Destra: 0x01000014, 'Giù': 0x01000015, PagSu: 0x01000016, 'PagGiù': 0x01000017 };
for (const [en, it] of Object.entries({ Space: 'Spazio', Enter: 'Invio', Del: 'Canc', Pause: 'Pausa', Home: 'Inizio', End: 'Fine', Left: 'Sinistra', Up: 'Su', Right: 'Destra', Down: 'Giù', PgUp: 'PagSu', PgDn: 'PagGiù' })) TASTI[en] = TASTI[it];
/** Da "Ctrl+Alt+F" al numero che usa KDE. Serve almeno Ctrl, Alt o Meta: una lettera da sola toglierebbe quel tasto a tutti i programmi. */
export function codice(t) {
  const p = String(t).split('+').map(x => x.trim()).filter(Boolean), k = p.pop(), mod = [...new Set(p)]; if (!k || mod.some(m => !MODI[m])) throw new Error(Tr('Combinazione non valida')); const f = k.match(/^F(\d{1,2})$/);
  const n = f && +f[1] >= 1 && +f[1] <= 12 ? 0x01000030 + +f[1] - 1 : TASTI[k] ?? (/^[A-Z0-9]$/.test(k) ? k.charCodeAt(0) : 0); if (!n) throw new Error(Tr('Tasto non utilizzabile: ') + k);
  if (!f && !mod.some(m => m !== 'Shift')) throw new Error(Tr('Aggiungi Ctrl, Alt o Meta')); return mod.reduce((a, m) => a | MODI[m], n);
}
const DI_BASE = { friday: 'Ctrl+Alt+F', jarvis: 'Ctrl+Alt+J', ultron: 'Ctrl+Alt+U' }, COMP = 'openfriday', COMP_PRIMA = 'openfryday', TOLTE = ['avatar']; // azioni che non esistono più: KDE le terrebbe nel suo elenco
export const azioni = () => [...cfg.agenti.map(a => ({ id: 'agente-' + a.id, nome: Tr('Popup di ') + a.nome, base: DI_BASE[a.id] || '' })), { id: 'guarda', nome: Tr('Cosa sto guardando?'), base: 'Ctrl+Alt+G' }, { id: 'selezione', nome: Tr('Chiedi sul testo selezionato'), base: 'Ctrl+Alt+S' }, { id: 'zona', nome: Tr('Chiedi su una zona dello schermo'), base: '' }, { id: 'detta', nome: Tr('Detta nel programma in uso'), base: '' }, { id: 'clip', nome: Tr('Salva ciò che si è appena sentito'), base: 'Ctrl+Alt+C' }, { id: 'ascolto', nome: Tr('Accendi o spegni l\'ascolto continuo'), base: '' }, { id: 'verbale', nome: Tr('Inizia o finisci il verbale'), base: '' }, { id: 'globo', nome: Tr('Mostra o nascondi il companion'), base: '' }, { id: 'plancia', nome: Tr('Apri o chiudi la plancia'), base: 'Ctrl+Alt+P' }, ...protocolli().map(p => ({ id: 'protocollo-' + p.id, nome: Tr('Protocollo ') + p.nome, base: '' })), { id: 'ferma', nome: Tr('Ferma tutto'), base: 'Ctrl+Alt+Esc' }].map(({ base, ...a }) => ({ ...a, tasti: cfg.scorciatoie.tasti[a.id] ?? base }));
const VK = { Spazio: 0x20, Esc: 0x1B, Tab: 9, Backspace: 8, Invio: 13, Ins: 0x2D, Canc: 0x2E, Pausa: 0x13, Inizio: 0x24, Fine: 0x23, Sinistra: 0x25, Su: 0x26, Destra: 0x27, 'Giù': 0x28, PagSu: 0x21, 'PagGiù': 0x22 };
/** La stessa combinazione come la vuole Windows: modificatori e tasto. */
export function perWindows(t) { const n = codice(t), k = String(t).split('+').at(-1).trim(), f = k.match(/^F(\d{1,2})$/), nome = Object.keys(VK).find(x => TASTI[x] === TASTI[k]); return { mod: (n & MODI.Alt ? 1 : 0) | (n & MODI.Ctrl ? 2 : 0) | (n & MODI.Shift ? 4 : 0) | (n & MODI.Meta ? 8 : 0), vk: f ? 0x6F + +f[1] : TASTI[k] ? VK[nome] : k.charCodeAt(0) }; }
const stato = new Map(); let su, ascolto, attivo = false, collegato;
const k = async (member, signature = '', body = [], path = '/kglobalaccel', iface = 'org.kde.KGlobalAccel') => (await (await connetti()).call(new dbus.Message({ destination: 'org.kde.kglobalaccel', path, interface: iface, member, signature, body }))).body;
const chiave = a => [COMP, a.id, 'OpenFriday', a.nome];
/** Di chi è già quella combinazione, se è di qualcun altro. */
async function occupata(n) { const [l] = await k('getGlobalShortcutsByKey', 'i', [n]).catch(() => [[]]), x = (l || []).map(r => Array.isArray(r) ? r : Object.values(r)).find(r => !r.includes(COMP)); return x ? [x[3] || x[1], x[1] !== x[3] && x[1]].filter(Boolean).join(', ') || Tr('un altro programma') : ''; }
let turno = Promise.resolve(); export const aggiorna = () => turno = turno.then(async () => {
  if (!attivo) return; const l = azioni(), prese = new Set();
  if (WIN) {
    stato.clear(); const lista = []; if (cfg.scorciatoie.attive) for (const a of l) { if (!a.tasti) continue; if (prese.has(a.tasti)) { stato.set(a.id, { n: 1, da: Tr('un\'altra scorciatoia di OpenFriday') }); continue; } try { lista.push({ id: a.id, ...perWindows(a.tasti) }); prese.add(a.tasti); } catch (e) { stato.set(a.id, { n: -1, errore: e.message }); } }
    const r = await mano('tasti', { lista }); for (const x of lista) stato.set(x.id, r[x.id] ? { n: 1, ok: true } : { n: 1, da: Tr('un altro programma') }); return;
  }
  for (const a of l) {
    try {
      const n = cfg.scorciatoie.attive && a.tasti ? codice(a.tasti) : 0, gia = stato.get(a.id); if (gia?.n === n && gia.ok) { if (n) prese.add(n); continue; }
      if (!n) { if (gia?.n) await k('setInactive', 'as', [chiave(a)]).catch(() => {}); stato.set(a.id, { n: 0, ok: true }); continue; }
      if (prese.has(n)) { stato.set(a.id, { n, da: Tr('un\'altra scorciatoia di OpenFriday') }); continue; } const da = await occupata(n); if (da) { stato.set(a.id, { n, da }); continue; }
      await k('doRegister', 'as', [chiave(a)]); const [r] = await k('setShortcut', 'asaiu', [chiave(a), [n], 2 | 4]); prese.add(n); stato.set(a.id, r?.includes(n) ? { n, ok: true } : { n, da: Tr('un altro programma') });
    } catch (e) { stato.set(a.id, { n: -1, errore: e.message }); }
  }
  for (const id of [...stato.keys()]) if (!l.some(a => a.id === id)) { await k('unregister', 'ss', [COMP, id]).catch(() => {}); stato.delete(id); }
}).catch(() => {});
export async function avvia(f) {
  su = f; if (WIN) { if (!attivo) { eventi.on('tasto', id => su?.(id)); eventi.on('caduta', () => setTimeout(() => attivo && aggiorna(), 3000).unref()); } attivo = true; return aggiorna(); } attivo = true; const b = await connetti(); if (collegato !== b) { collegato = b; stato.clear(); await b.call(new dbus.Message({ destination: 'org.freedesktop.DBus', path: '/org/freedesktop/DBus', interface: 'org.freedesktop.DBus', member: 'AddMatch', signature: 's', body: ["type='signal',interface='org.kde.kglobalaccel.Component',member='globalShortcutPressed'"] })); b.on('message', ascolto = m => { if (m.member === 'globalShortcutPressed' && m.interface === 'org.kde.kglobalaccel.Component' && m.body[0] === COMP) su?.(String(m.body[1])); }); }
  // Fino alla 3.22 KDE le conosceva sotto un altro nome: finché restano lì i tasti risultano occupati.
  if (process.env.OPENFRIDAY_HOME === undefined) { const [l] = await k('allActionsForComponent', 'as', [[COMP_PRIMA, '', '', '']]).catch(() => [[]]); for (const a of l || []) await k('unregister', 'ss', [COMP_PRIMA, a[1]]).catch(() => {}); }
  for (const id of TOLTE) await k('unregister', 'ss', [COMP, id]).catch(() => {});
  await aggiorna();
}
// Se il desktop riparte, le scorciatoie si registrano di nuovo.
seCade(() => { if (!attivo) return; collegato = null; setTimeout(() => attivo && avvia(su).catch(() => {}), 5000).unref(); });
/** Alla chiusura KDE libera i tasti. */
export async function ferma() { if (!attivo) return; attivo = false; if (WIN) return void await mano('tasti', { lista: [] }).catch(() => {}); await Promise.all(azioni().filter(a => stato.get(a.id)?.n).map(a => k('setInactive', 'as', [chiave(a)]).catch(() => {}))); }
export const elenco = () => ({ attive: cfg.scorciatoie.attive, kde: attivo && (WIN || !!collegato), voci: azioni().map(a => ({ ...a, ...(({ ok, da, errore } = {}) => ({ ok: !!ok, da, errore }))(stato.get(a.id)) })) });
export async function imposta({ id, tasti, attive }) {
  if (typeof attive === 'boolean') cfg.scorciatoie.attive = attive;
  if (id !== undefined) { const a = azioni().find(a => a.id === id); if (!a) throw new Error(Tr('Azione inesistente')); if (tasti) codice(tasti); const altra = tasti && azioni().find(x => x.id !== id && x.tasti === tasti); if (altra) throw new Error(Tr`Già usata per «${altra.nome}»`); if (!WIN && stato.get(id)?.n > 0) await k('setInactive', 'as', [chiave(a)]).catch(() => {}); stato.delete(id); cfg.scorciatoie.tasti[id] = tasti || ''; }
  salva(); await aggiorna(); return elenco();
}
