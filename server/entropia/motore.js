// Esplora: quando nessuno usa Friday, il cervello prova cose nuove su sé stesso, tiene ciò che funziona e butta il resto.
// Tre andature. "Espandi": dopo 45 secondi di silenzio, una spinta leggera ai collegamenti. "Calma": dopo qualche minuto, le prove vere. "Chiesta": quando la vuoi tu.
import { Tr } from '../lingua.js';
import { db } from '../db.js'; import { cfg, salva, agente as trova, pulisci } from '../config.js'; import { bus, emetti } from '../bus.js'; import * as rete from '../rete.js'; import * as presenza from '../presenza.js'; import { scegli, chat, elenco } from '../providers/index.js'; import * as gemini from '../providers/gemini-live.js'; import * as ollama from '../providers/ollama.js'; import { silenzio } from '../chiamate.js'; import { conta } from '../arresto.js'; import esploratori from './esploratori.js'; import * as gen from './geni.js'; import { per, chi as mio } from '../turno.js';
db.exec(`CREATE TABLE IF NOT EXISTS entropia_giri(id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, titolo TEXT, esito TEXT NOT NULL, testo TEXT, misura TEXT, quando INTEGER NOT NULL, ms INTEGER DEFAULT 0, pezzi TEXT, file TEXT, passi TEXT, modello TEXT, leggera INTEGER DEFAULT 0, dato TEXT, geni INTEGER, via TEXT);
CREATE TABLE IF NOT EXISTS entropia_idee(id INTEGER PRIMARY KEY, testo TEXT NOT NULL, tipo TEXT, chi TEXT, quando INTEGER NOT NULL, stato TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS entropia_tipi(tipo TEXT PRIMARY KEY, nome TEXT NOT NULL, che TEXT NOT NULL, istruzioni TEXT NOT NULL, chi TEXT, quando INTEGER NOT NULL)`);
// Le prove cambiano la rete di un agente solo, quindi sono sue. Quelle di quando la rete era in comune restano insieme a lei, da parte.
for (const [t, di] of [['entropia_giri', "(SELECT 'salvata:'||MIN(id) FROM mappa_salvate)"], ['entropia_idee', '?']]) try { db.exec(`ALTER TABLE ${t} ADD COLUMN agente TEXT`); db.prepare(`UPDATE ${t} SET agente=${di}`).run(...(di === '?' ? [cfg.agente] : [])); if (t === 'entropia_giri' && db.prepare('SELECT 1 FROM entropia_giri LIMIT 1').get()) gen.daCapo(); } catch {}
const p = s => db.prepare(s), G = 864e5, J = t => { try { return JSON.parse(t); } catch { return null; } }, taglia = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const giroDi = r => r && { id: r.id, agente: r.agente, tipo: r.tipo, titolo: r.titolo, esito: r.esito, testo: r.testo || '', misura: J(r.misura), quando: r.quando, ms: r.ms, pezzi: J(r.pezzi) || [], file: J(r.file) || [], modello: r.modello, leggera: !!r.leggera, via: r.via, annullabile: r.esito === 'tenuto' && !!r.dato };

/* ---------- i tipi: quelli del programma e quelli inventati */
export const suoi = () => p('SELECT * FROM entropia_tipi ORDER BY quando').all();
/** Un tipo inventato è fatto di parole: le sue istruzioni le esegue l'esploratore "idea", con le stesse mosse e gli stessi limiti. */
const tutti = () => [...esploratori, ...suoi().map(t => ({ tipo: t.tipo, nome: t.nome, che: t.che, peso: 1, inventato: t.chi || 'utente', pronto: () => true, fa: io => esploratori.find(x => x.tipo === 'idea').fa({ ...io, idea: { testo: t.istruzioni, chi: t.chi, tipo: t.tipo } }), annulla: d => esploratori.find(x => x.tipo === 'idea').annulla(d) }))];
const trovaTipo = k => tutti().find(t => t.tipo === k), nomi = () => Object.fromEntries(tutti().map(t => [t.tipo, t.nome])); gen.conosci(new Proxy({}, { get: (_, k) => nomi()[k] }));
export function inventa({ nome, che, istruzioni }, chi = 'utente') {
  nome = taglia(nome, 40); che = taglia(che, 160); istruzioni = String(istruzioni || '').trim().slice(0, 1500); if (nome.length < 3 || istruzioni.length < 15) throw new Error(Tr('Servono un nome e che cosa deve provare')); if (tutti().some(t => t.nome.toLowerCase() === nome.toLowerCase())) throw new Error(Tr`"${nome}" c'è già`); if (suoi().length >= 20) throw new Error(Tr('I tipi di prova inventati sono già venti: prima toglie uno che non serve'));
  const tipo = 'mio-' + (nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'prova') + '-' + Date.now().toString(36).slice(-4); p('INSERT INTO entropia_tipi(tipo,nome,che,istruzioni,chi,quando) VALUES(?,?,?,?,?,?)').run(tipo, nome, che || nome, istruzioni, chi, Date.now()); emetti('entropia', { fase: 'geni' }); return tipo;
}
export function dimentica(tipo, chi = 'utente') { const t = suoi().find(x => x.tipo === tipo || x.nome.toLowerCase() === String(tipo).toLowerCase()); if (!t) throw new Error(Tr('Questo tipo di prova non è fra quelli inventati')); if (chi !== 'utente' && t.chi === 'utente') throw new Error(Tr('Questo l\'ha scritto l\'utente: può toglierlo solo lui')); p('DELETE FROM entropia_tipi WHERE tipo=?').run(t.tipo); emetti('entropia', { fase: 'geni' }); return true; }

/* ---------- quando */
let corrente = null, usato = Date.now(), prossimo = 0, spinte = 0, spintaA = 0, fermato = '', orologio;
const E = () => cfg.entropia, MIN = +process.env.OPENFRIDAY_MINUTO || 60e3, SEC = MIN / 60;
const attesaEspandi = () => { const e = E().espandi; return e.dopo * SEC * (spinte ? gen.geni().respiro ** spinte : 1); };
const occupato = async () => { const { attivi } = await import('../agente.js'); if (attivi.size) return Tr('sta già lavorando per te'); const v = await import('../voip/index.js').catch(() => null); if (v?.stato().inLinea) return Tr('siete al telefono'); const b = (await import('../battito.js')).stato().corrente; if (b) return Tr('è in un momento suo'); if ((await import('../migliora.js')).occupato()) return Tr('sta già provando delle istruzioni nuove'); return ''; };
/** La parte del minuto gratuito di Gemini che si può prendere. */
const stretto = () => { if (!cfg.provider.gemini?.chiave) return false; const u = gemini.usoMinuto(); return u.usati / u.limite > E().quota; };
/** Con il PC in uso niente lavori pesanti e niente modelli caricati apposta sulla scheda video. */
const alPc = () => presenza.alPc() !== false && !process.env.OPENFRIDAY_MUTO;
const tocca = () => { usato = Date.now(); spinte = 0; spintaA = 0; if (corrente && corrente.via !== 'chiesta') corrente.ctl.abort(new Error(Tr('Riprendo quando non mi usi'))); };

/* ---------- i modelli */
const soloPC = () => String(cfg.cervello.ruoli.coordinatore).startsWith('ollama:') || String(trova(mio()).modello).startsWith('ollama:');
/** Un modello per ragionare su sé stessa. Se quello trovato non è adatto a questo momento restituisce null: chi esplora se la cava senza. */
async function modello(stile, altro = {}) {
  const s = await scegli('auto', stile, { parte: true, ...(soloPC() && { soloPC: true }), ...altro }).catch(() => null); if (!s) return null;
  if (s.id === 'ollama' && alPc() && !(await ollama.caricati(cfg.provider.ollama)).some(m => m.name === s.modello)) { if (altro.formato || soloPC()) return null; const senza = await scegli('auto', stile, { parte: true }, new Set(['ollama'])).catch(() => null); return senza?.id === 'ollama' ? null : senza; }
  return s;
}
/** Un modello qualunque fra quelli che hai, per dare a un modulo un punto di vista diverso. "auto" se non ce n'è altri. */
export async function modelloACaso() {
  if (E().modelli.length) return E().modelli[Math.floor(Math.random() * E().modelli.length)]; const quali = Object.keys(cfg.provider).filter(id => id === 'ollama' || !soloPC() && (cfg.provider[id].chiave || cfg.provider[id].url) && !(id === 'nvidia' && cfg.provider[id].auto === false));
  const l = (await Promise.all(quali.map(async id => (await elenco(id).catch(() => [])).filter(m => !m.solo && m.strumenti !== false && !(id === 'ollama' && m.strumenti === undefined)).map(m => `${id}:${m.nome || m.id || m}`)))).filter(x => x.length); if (!l.length || Math.random() < 0.3) return 'auto'; const x = l[Math.floor(Math.random() * l.length)]; return x[Math.floor(Math.random() * x.length)]; // prima il servizio e poi il modello, o vince sempre chi ne ha cento
}
const dormi = (ms, s) => new Promise((ok, no) => { const t = setTimeout(ok, ms); s?.addEventListener('abort', () => { clearTimeout(t); no(s.reason); }, { once: true }); });

/* ---------- un giro */
async function adatti({ leggera, solo }) { const l = []; for (const t of tutti()) { if (E().spente.includes(t.tipo) || t.tipo === 'idea' || t.fuori && E().effetti !== 'pieni' || leggera && t.pesante || solo && !t.espandi) continue; let si = false; try { si = await t.pronto({ leggera }); } catch {} if (si) l.push(t); } return l; }
/** A sorte, ma non alla pari: conta il peso del tipo, quanto ha reso finora, e quanto tempo è che non si prova. */
function pesca(l) {
  const g = gen.geni(), ora = Date.now(), ult = new Map(p('SELECT tipo, MAX(quando) q FROM entropia_giri WHERE agente=? GROUP BY tipo').all(mio()).map(r => [r.tipo, r.q])), v = l.map(t => { const q = ult.get(t.tipo); return (typeof t.peso === 'function' ? t.peso() : t.peso || 1) * (g.pesi[t.tipo] ?? 1) * (q ? Math.min(1, 0.15 + (ora - q) / (6 * 36e5)) : 1.3); });
  let n = Math.random() * v.reduce((a, b) => a + b, 0); for (const [i, x] of v.entries()) if ((n -= x) <= 0) return l[i]; return l.at(-1);
}
/** Quando nessuno chiede niente di preciso: metà delle volte tocca a chi usi, l'altra metà a chi aspetta da più tempo, fra quelli con cui hai parlato nell'ultimo mese. */
function diTurno() {
  if (Math.random() < 0.5) return ultimo(); const ult = new Map(p('SELECT agente, MAX(quando) q FROM entropia_giri GROUP BY agente').all().map(r => [r.agente, r.q])), vivi = new Set(p('SELECT DISTINCT agente FROM conversazioni WHERE aggiornata>?').all(Date.now() - 30 * G).map(r => r.agente));
  return cfg.agenti.map(a => a.id).filter(a => vivi.has(a) || a === cfg.agente).sort((a, b) => (ult.get(a) || 0) - (ult.get(b) || 0))[0] || cfg.agente;
}
let conChi = null; /** L'ultimo con cui hai parlato: la spinta leggera è per lui. */ const ultimo = () => cfg.agenti.some(a => a.id === conChi) ? conChi : cfg.agente;
async function corri(t, { via, idea }) {
  const agente = mio();
  const leggera = via === 'espandi' || E().leggera && alPc(), ctl = new AbortController(), g = gen.attuale(), segnale = AbortSignal.any([ctl.signal, AbortSignal.timeout((leggera ? 3 : 15) * 60e3)]), passi = [], pezzi = new Set(), da = Date.now(), mano = { modello: null };
  const id = Number(p("INSERT INTO entropia_giri(agente,tipo,titolo,esito,quando,leggera,geni,via) VALUES(?,?,?,'corre',?,?,?,?)").run(agente, t.tipo, idea ? taglia(idea.testo, 80) : t.nome, da, leggera ? 1 : 0, g.id, via).lastInsertRowid); corrente = { id, agente, ctl, via, tipo: t.tipo, titolo: idea ? taglia(idea.testo, 80) : t.nome, passo: '', da, leggera };
  if (idea) p("UPDATE entropia_idee SET stato='corre' WHERE id=?").run(idea.id); emetti('entropia', { fase: 'comincia', agente, giro: id, titolo: corrente.titolo, via });
  const io = { id, segnale, leggera, idea, via, effetti: E().effetti, quanta: Math.min(1, Math.max(0, E().quanta + g.geni.salto)), modelloACaso,
    passo(testo, l = []) { for (const x of l) pezzi.add(x); passi.push({ testo, quando: Date.now() }); if (corrente?.id === id) corrente.passo = testo; emetti('entropia', { fase: 'passo', agente, giro: id, testo, pezzi: l }); },
    modello: (stile = 'veloce', altro) => modello(stile, altro),
    /** Una domanda con risposta in un modulo da compilare. null se adesso non c'è un modello che possa rispondere. */
    async chiedi(tool, system, content, { stile = 'veloce', scelta } = {}) {
      for (let n = 0; stretto() && n < 20; n++) await dormi(4000, segnale); const s = scelta || await modello(stile); if (!s) return null; mano.modello = `${s.id}:${s.modello}`; const forma = tool.parameters, o = { system: system + ' ' + Tr`Chiama ${tool.name}.`, onCambio: () => {}, segnale: AbortSignal.any([segnale, AbortSignal.timeout(s.id === 'ollama' ? 150e3 : 60e3)]), messages: [{ role: 'user', content }] };
      const r = await chat({ ...s }, { ...o, tools: [tool] }), a = r.chiamate?.find(c => c.name === tool.name)?.args; if (a) return a; const j = J(r.testo?.match(/\{[\s\S]*\}/)?.[0]); return j && (forma.required || []).every(k => j[k] !== undefined) ? j : null;
    } };
  let r; try { r = await t.fa(io) || {}; segnale.throwIfAborted(); } catch (e) { const via_ = ctl.signal.aborted; r = { esito: via_ ? 'niente' : 'errore', testo: pulisci(segnale.aborted ? segnale.reason?.message || Tr('Fermata') : e.message || String(e)).slice(0, 300), interrotta: via_ }; }
  const esito = ['tenuto', 'scartato', 'niente', 'errore'].includes(r.esito) ? r.esito : 'niente'; for (const x of r.pezzi || []) pezzi.add(x);
  // Chi viene interrotto perché sei tornato non ha sbagliato niente: quel giro non resta nemmeno scritto, se non aveva ancora fatto nulla.
  if (r.interrotta && via !== 'chiesta') p('DELETE FROM entropia_giri WHERE id=?').run(id); else p('UPDATE entropia_giri SET titolo=?, esito=?, testo=?, misura=?, ms=?, pezzi=?, file=?, passi=?, modello=?, dato=? WHERE id=?').run(taglia(r.titolo || corrente.titolo, 120), esito, taglia(r.testo, 600), r.misura ? JSON.stringify(r.misura) : null, Date.now() - da, JSON.stringify([...pezzi]), JSON.stringify(r.file || []), JSON.stringify(passi), r.modello || mano.modello, r.dato ? JSON.stringify(r.dato) : null, id);
  if (idea) p('UPDATE entropia_idee SET stato=? WHERE id=?').run(r.interrotta ? 'attesa' : 'fatta', idea.id); corrente = null; prossimo = Date.now() + E().pausa * MIN * g.geni.ritmo; if (!r.interrotta) try { gen.evolvi(tutti().filter(x => x.tipo !== 'idea').map(x => x.tipo)); } catch (e) { console.error('entropia:', pulisci(e.message)); }
  emetti('entropia', { fase: 'fine', agente, giro: id, esito, titolo: r.titolo || t.nome, via }); return giro(id) || { id, esito };
}
/** Parte adesso: un tipo preciso, un'idea, o a caso. Torna subito: come va si vede mentre lavora. */
export async function adesso({ tipo, idea: quale, aspetta } = {}) {
  if (cfg.fermo) throw new Error(Tr('È tutto fermo: prima di\' di ripartire')); if (corrente) throw new Error(Tr('C\'è già una prova in corso')); const o = await occupato(); if (o) throw new Error(Tr('Non adesso: ') + o); if (corrente) throw new Error(Tr('C\'è già una prova in corso'));
  let t, x; if (quale) { x = p('SELECT * FROM entropia_idee WHERE id=?').get(+quale); if (!x) throw new Error(Tr('Questa idea non c\'è più')); if (x.agente && x.agente !== mio() && cfg.agenti.some(a => a.id === x.agente)) return per(x.agente, () => adesso({ idea: quale, aspetta })); t = trovaTipo(x.tipo || 'idea') || trovaTipo('idea'); }
  else if (tipo) { t = trovaTipo(tipo); if (!t) throw new Error(Tr('Questo tipo di prova non esiste')); if (t.fuori && E().effetti !== 'pieni') throw new Error(Tr('Questa prova esce dal cervello: prima scegli "Anche fuori" nelle regole')); if (!await t.pronto({ leggera: false })) throw new Error(t.perche?.() || Tr('Per questa prova non c\'è ancora materiale')); }
  else { const l = await adatti({ leggera: E().leggera && alPc() }); if (!l.length) throw new Error(Tr('Adesso non c\'è niente da provare')); t = pesca(l); }
  const f = corri(t, { via: 'chiesta', idea: x }); if (aspetta) return f; f.catch(() => {}); return stato().adesso;
}
export const ferma = () => { if (!corrente) return 0; corrente.ctl.abort(new Error(Tr('Fermata da te'))); return 1; };
const inPausa = () => { const e = E(); return e.da && e.a ? silenzio({ da: e.da, a: e.a }) : false; };
async function controlla() {
  if (corrente || controlla.dentro) return; controlla.dentro = true; try {
    fermato = ''; const ora = Date.now(); if (cfg.fermo || !E().attiva) return; if (inPausa()) { fermato = Tr`riposa fino alle ${E().a}`; return; }
    const calma = ora - usato, piena = E().attiva && calma >= E().dopo * MIN && ora >= prossimo, spinta = !piena && E().attiva && E().espandi.attiva && ora - Math.max(usato, spintaA) >= attesaEspandi() && p("SELECT COUNT(*) n FROM entropia_giri WHERE via='espandi' AND quando>?").get(ora - G).n < E().espandi.massimo; if (!piena && !spinta) return;
    const o = await occupato(); if (o) { usato = Math.max(usato, ora - E().dopo * MIN / 2); if (!piena) usato = ora; return; } if (stretto()) { fermato = Tr('Gemini ha quasi finito il suo minuto: aspetta il prossimo'); return; }
    if (piena) { const i = p("SELECT * FROM entropia_idee WHERE stato='attesa' ORDER BY (chi='utente') DESC, id LIMIT 1").get(); if (i && (i.chi === 'utente' || Math.random() < 0.5) && await modello('veloce')) return void await per(cfg.agenti.some(a => a.id === i.agente) ? i.agente : cfg.agente, () => corri(trovaTipo(i.tipo || 'idea') || trovaTipo('idea'), { via: 'calma', idea: i })); }
    const di = spinta ? ultimo() : diTurno(), l = await per(di, () => adatti({ leggera: spinta || E().leggera && alPc(), solo: spinta })); if (spinta) { spinte++; spintaA = Date.now(); } if (!l.length) { if (piena) prossimo = ora + E().pausa * MIN; return; } if (corrente || Date.now() - usato < Math.min(calma, 2000)) return; await per(di, () => corri(pesca(l), { via: spinta ? 'espandi' : 'calma' }));
  } finally { controlla.dentro = false; }
}

/* ---------- ciò che si vede e si regola */
export const giro = id => { const r = p('SELECT * FROM entropia_giri WHERE id=?').get(+id); return r ? { ...giroDi(r), passi: r.id === corrente?.id ? [] : J(r.passi) || [] } : null; };
export async function annulla(id) { const r = p('SELECT * FROM entropia_giri WHERE id=?').get(+id); if (!r || r.esito !== 'tenuto' || !r.dato) throw new Error(Tr('Questa prova non si può annullare')); const t = trovaTipo(r.tipo) || trovaTipo('idea'); await per(r.agente, () => t.annulla(J(r.dato))); p("UPDATE entropia_giri SET esito='annullato' WHERE id=?").run(r.id); emetti('entropia', { fase: 'fine', agente: r.agente, giro: r.id, esito: 'annullato' }); return true; }
export const idea = ({ testo, tipo } = {}, chi = 'utente') => { testo = String(testo || '').trim().slice(0, 600); if (testo.length < 4) throw new Error(Tr('Scrivi che cosa provare')); if (tipo && !trovaTipo(tipo)) tipo = null; if (p("SELECT COUNT(*) n FROM entropia_idee WHERE stato='attesa'").get().n >= 40) throw new Error(Tr('Ci sono già quaranta idee in attesa')); const id = Number(p("INSERT INTO entropia_idee(agente,testo,tipo,chi,quando,stato) VALUES(?,?,?,?,?,'attesa')").run(mio(), testo, tipo || null, chi, Date.now()).lastInsertRowid); emetti('entropia', { fase: 'idea' }); return p('SELECT * FROM entropia_idee WHERE id=?').get(id); };
export const togliIdea = id => { const n = p("DELETE FROM entropia_idee WHERE id=? AND stato<>'corre'").run(+id).changes; emetti('entropia', { fase: 'idea' }); return n > 0; };
/** Un modulo sciolto: lo si collega o lo si distrugge. */
export async function decidi({ id, fa, con } = {}, chi = 'utente') { if (!rete.modulo(id)) throw new Error(Tr('Questo modulo non c\'è più')); if (fa === 'distruggi') return rete.togli(id, chi, Tr('Era sciolto')); if (fa !== 'collega') throw new Error(Tr('Si può solo collegare o distruggere')); const l = Array.isArray(con) && con.length ? con : rete.suggerisci(rete.modulo(id).compito).map(x => x.id); for (const x of l) if (x !== id && rete.effetto(id, x)) rete.collega(id, x, chi, Tr('Era sciolto')); emetti('entropia', { fase: 'fine' }); return true; }
const ORA = /^([01]\d|2[0-3]):[0-5]\d$/, tra = (x, a, b) => Math.min(b, Math.max(a, +x));
/** `espandi`, `meta` e le regole si cambiano da qui; `chi` dice di chi è la mano. Dove arriva davvero (`effetti`) e quanto consuma li decide solo chi usa il programma. */
export function imposta(d = {}, chi = 'utente') {
  const e = E(); for (const k of ['attiva', 'leggera', 'meta']) if (typeof d[k] === 'boolean') e[k] = d[k]; for (const [k, a, b] of [['dopo', 1, 1440], ['pausa', 1, 1440], ['quanta', 0, 1], ['quota', 0.05, 1]]) if (Number.isFinite(d[k])) { if (k === 'quota' && chi !== 'utente' && d[k] > e.quota) throw new Error(Tr('Quanto può consumare lo alza solo l\'utente, dalla scheda Entropia')); e[k] = tra(d[k], a, b); }
  if (d.effetti !== undefined && ['dentro', 'pieni'].includes(d.effetti)) { if (chi !== 'utente' && d.effetti === 'pieni' && e.effetti !== 'pieni') throw new Error(Tr('Uscire dal cervello lo permette solo l\'utente, dalla scheda Entropia')); e.effetti = d.effetti; }
  for (const k of ['da', 'a']) if (typeof d[k] === 'string' && (!d[k] || ORA.test(d[k]))) e[k] = d[k]; for (const k of ['spente', 'modelli']) if (Array.isArray(d[k])) e[k] = [...new Set(d[k].map(String))].slice(0, 200);
  if (d.espandi && typeof d.espandi === 'object') { if (typeof d.espandi.attiva === 'boolean') e.espandi.attiva = d.espandi.attiva; if (Number.isFinite(d.espandi.dopo)) e.espandi.dopo = Math.round(tra(d.espandi.dopo, 15, 3600)); if (Number.isFinite(d.espandi.massimo)) e.espandi.massimo = Math.round(tra(d.espandi.massimo, 1, 500)); }
  if (!e.attiva && corrente && corrente.via !== 'chiesta') ferma(); if (d.pausa !== undefined || d.dopo !== undefined) prossimo = Math.min(prossimo, Date.now() + e.pausa * MIN); salva(); emetti('entropia', { fase: 'impostazioni' }); return stato();
}
const senza = async () => { ferma(); for (let i = 0; corrente && i < 100; i++) await dormi(50); if (corrente) throw new Error(Tr('La prova in corso non si è ancora fermata: riprova fra poco')); };
/** Torna alla base: ai quattro moduli di partenza, senza ciò che ha aggiunto, legato, staccato o imparato. Le tue impostazioni restano, e la rete di prima resta da parte. */
export async function base({ tutti: ognuno } = {}) {
  await senza(); const l = ognuno ? cfg.agenti.map(a => a.id) : [mio()], fatti = l.map(a => ({ agente: a, salvata: per(a, () => rete.allaBase(Tr('Com\'era prima di tornare alla base'))) }));
  if (ognuno) { gen.daCapo(); p("DELETE FROM entropia_tipi WHERE COALESCE(chi,'')<>'utente'").run(); } spinte = 0; emetti('entropia', { fase: 'base' }); return { agenti: fatti, stato: stato() };
}
export async function riprendi(id) { await senza(); rete.riprendi(id); emetti('entropia', { fase: 'base' }); return stato(); }
/** Le regole delle regole. */
export function regole(d = {}, chi = 'utente') { if (d.riparti) gen.riparti(); else if (d.libera) gen.libera(d.libera === true ? null : d.libera); else gen.cambia(d, chi, d.perche); return stato(); }
export function stato() {
  const conti = Object.fromEntries(p('SELECT tipo, COUNT(*) n, SUM(esito=\'tenuto\') si FROM entropia_giri WHERE agente=? AND esito<>\'corre\' GROUP BY tipo').all(mio()).map(r => [r.tipo, r])), tot = p("SELECT COUNT(*) giri, COALESCE(SUM(esito='tenuto'),0) tenuti, COALESCE(SUM(esito='scartato'),0) scartati, COALESCE(SUM(quando>=?),0) oggi FROM entropia_giri WHERE agente=? AND esito<>'corre'").get(new Date().setHours(0, 0, 0, 0), mio()), ora = Date.now(), g = gen.attuale(), v = gen.resa(g.id);
  const e = E(), pross = corrente || cfg.fermo || !e.attiva ? null : Math.max(prossimo, usato + e.dopo * MIN);
  return { agente: mio(), salvate: rete.salvate(), allaBase: rete.allaPari(), impostazioni: { ...e, espandi: { ...e.espandi }, ferme: [...e.ferme] }, adesso: corrente && { id: corrente.id, agente: corrente.agente, titolo: corrente.titolo, tipo: corrente.tipo, passo: corrente.passo, da: corrente.da, leggera: corrente.leggera, via: corrente.via }, prossimo: pross && pross > ora ? pross : null, spinta: corrente || cfg.fermo || !e.attiva || !e.espandi.attiva ? null : Math.max(usato, spintaA) + attesaEspandi(), perche: fermato,
    idee: p('SELECT * FROM entropia_idee WHERE agente=? ORDER BY id DESC LIMIT 60').all(mio()), giri: p('SELECT * FROM entropia_giri WHERE agente=? ORDER BY id DESC LIMIT 80').all(mio()).map(giroDi), sciolti: rete.moduli().filter(m => rete.sciolto(m.id)), conti: { ...tot },
    tipi: tutti().filter(t => t.tipo !== 'idea').map(t => ({ tipo: t.tipo, nome: t.nome, che: t.che, acceso: !e.spente.includes(t.tipo), prove: conti[t.tipo]?.n || 0, riusciti: conti[t.tipo]?.si || 0, pesante: !!t.pesante, fuori: !!t.fuori, espandi: !!t.espandi, inventato: t.inventato || null, peso: g.geni.pesi[t.tipo] ?? 1 })),
    geni: { id: g.id, chi: g.chi, perche: g.perche, quando: g.quando, valori: g.geni, ...v, regole: Object.entries(gen.REGOLE).map(([k, [nome, che, base, min, max]]) => ({ k, nome, che, base, min, max, valore: g.geni[k], ferma: e.ferme.includes(k) })), storia: gen.storia().map(x => ({ id: x.id, quando: x.quando, chi: x.chi, perche: x.perche, stato: x.stato, ...gen.resa(x.id) })) } };
}
bus.on('evento', e => { if (e.tipo === 'messaggio' && e.agente && e.messaggio?.ruolo === 'user' && !String(e.conv).startsWith('battito:')) conChi = e.agente; if (e.tipo === 'messaggio' && !String(e.conv).startsWith('battito:') || e.tipo === 'voce' || e.tipo === 'giro' && e.origine !== 'battito' && !String(e.conv).startsWith('battito:') || e.tipo === 'ascolto' && ['voce', 'scritto', 'chiama'].includes(e.fase)) tocca(); });
/** L'interfaccia dice "sto scrivendo": aspettare che il messaggio parta sarebbe tardi. */
export const scrive = () => { tocca(); return true; };
conta(() => ferma(), () => { usato = Date.now(); });
export function avvia() { p("UPDATE entropia_giri SET esito='errore', testo=? WHERE esito='corre'").run(Tr('Il programma si è chiuso a metà')); p("UPDATE entropia_idee SET stato='attesa' WHERE stato='corre'").run(); usato = Date.now(); clearInterval(orologio); orologio = setInterval(() => controlla().catch(e => console.error('entropia:', pulisci(e.message))), Math.max(50, 5 * SEC)); orologio.unref(); }
export function chiudi() { clearInterval(orologio); corrente?.ctl.abort(new Error(Tr('Chiusura'))); }
