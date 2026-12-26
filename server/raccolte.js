// Le raccolte ufficiali di skill su GitHub. Si scarica l'elenco e si cerca qui: della tua richiesta non esce una parola.
// Quelle di sole istruzioni si installano da sole; se contengono programmi, o qualcosa non torna, decidi tu.
import { VUOTE_EN } from './inglese.js';
import { Tr } from './lingua.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CASA, cfg } from './config.js';
import { chiediConsenso } from './regole.js';
import { piatto } from './util.js';
import * as skill from './skill.js';

export const RACCOLTE = ['anthropics/skills', 'openai/skills', 'google/skills', 'google-gemini/gemini-skills', 'microsoft/skills', 'huggingface/skills', 'vercel-labs/agent-skills', 'nvidia/skills'];
const ALTROVE = process.env.OPENFRIDAY_SKILL, API = ALTROVE || 'https://api.github.com', RAW = ALTROVE ? ALTROVE + '/raw' : 'https://raw.githubusercontent.com';
const FILE = path.join(CASA, 'raccolte.json'), VALE = 7 * 864e5, MAX_TESTO = 60e3;
// Un archivio non si può leggere prima di aprirlo: vale come un programma.
const PROGRAMMA = /\.(py|sh|bash|zsh|m?js|cjs|tsx?|jsx|rb|pl|php|ps1|bat|cmd|exe|jar|so|dll|dylib|wasm|bin|go|rs|c|cpp|java|lua|swift|kt|deb|rpm|appimage|whl|zip|t?gz|tar|xz|7z)$/i, TESTO = /(^|\/)(licen[sc]e|notice)[^/]*$|\.(md|txt|csv|json|ya?ml|html?|css|xml|toml|svg)$/i, SALTA = /(^|\/)(template|legacy|deprecated|examples?|tests?|fixtures|review)(\/|$)/i;

async function scarica(u, max) {
  const r = await fetch(u, { headers: { 'user-agent': 'skill-client/1', accept: 'application/vnd.github+json, */*' }, signal: AbortSignal.timeout(12e3) }); if (!r.ok) { await r.body?.cancel(); throw new Error(r.status === 403 || r.status === 429 ? Tr('GitHub ha un limite di richieste all\'ora: riprova più tardi') : Tr`GitHub risponde ${r.status}`); }
  const l = []; let n = 0; for await (const p of r.body) { if ((n += p.length) > max) throw new Error(Tr('File troppo grande')); l.push(p); } return Buffer.concat(l);
}
const impronta = b => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');

// ---------- L'elenco
let indice = (() => { try { const d = JSON.parse(fs.readFileSync(FILE, 'utf8')); return d.v === 1 ? d : null; } catch { return null; } })() || { v: 1, quando: 0, r: {} }, conta, inCorso;
/** Le skill di una raccolta, dalla lista dei suoi file: per ognuna i testi e i programmi che contiene. */
export function daAlbero(albero) {
  const f = albero.filter(x => x.type === 'blob' && x.mode !== '120000'), m = new Map();
  for (const x of f) if (/(^|\/)SKILL\.md$/.test(x.path) && !SALTA.test(x.path.slice(0, -9))) m.set(x.path.slice(0, -9), { d: x.path.slice(0, -9), n: x.path.split('/').at(-2) || '', s: x.sha, b: x.size, t: [], p: [] });
  for (const x of f) { let d = path.posix.dirname(x.path); while (d !== '.' && !m.has(d)) d = path.posix.dirname(d); const k = m.get(d); if (!k || x.path === d + '/SKILL.md') continue; const rel = x.path.slice(d.length + 1), v = [rel, x.sha, x.size]; if (PROGRAMMA.test(rel) || x.mode === '100755') k.p.push(v); else if (TESTO.test(rel)) k.t.push(v); }
  // Alcune raccolte ripetono la stessa skill in più cartelle: vale quella dal percorso più corto.
  const u = new Map(); for (const k of m.values()) { k.p = k.p.slice(0, 60); k.t = k.t.slice(0, 40); const v = u.get(k.n); if (k.n && (!v || k.d.length < v.d.length)) u.set(k.n, k); } return [...u.values()];
}
async function una(r) {
  const j = JSON.parse(await scarica(`${API}/repos/${r}/git/trees/HEAD?recursive=1`, 30e6)), l = (j.tree || []).find(x => x.type === 'blob' && /^licen[sc]e(\.\w+)?$/i.test(x.path)); indice.r[r] = { l: daAlbero(j.tree || []), licenza: l?.path || null }; conta = null;
}
/** Un giro completo sono otto richieste in tutto. Una raccolta che non risponde tiene l'elenco che aveva. */
export const aggiorna = () => inCorso ||= (async () => {
  const errori = {}; await Promise.all(RACCOLTE.map(r => una(r).catch(e => { errori[r] = e.message; })));
  if (Object.keys(errori).length < RACCOLTE.length) indice.quando = Date.now(); indice.errori = errori; const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(indice), { mode: 0o600 }); fs.renameSync(t, FILE); return stato();
})().finally(() => inCorso = null);
export const stato = () => ({ quando: indice.quando, quante: Object.values(indice.r).reduce((n, r) => n + r.l.length, 0), raccolte: RACCOLTE.map(r => ({ nome: r, quante: indice.r[r]?.l.length || 0, ...(indice.errori?.[r] ? { errore: indice.errori[r] } : {}) })) });
const accese = () => cfg.skill.online !== false, vecchio = () => Date.now() - indice.quando > VALE;
let t1, t2; export function avvia() { const giro = () => { if (accese() && vecchio()) aggiorna().catch(() => {}); }; t1 = setTimeout(giro, +process.env.OPENFRIDAY_FRETTA || 180e3); t2 = setInterval(giro, 12 * 36e5); t1.unref(); t2.unref(); }
export const ferma = () => { clearTimeout(t1); clearInterval(t2); };

// ---------- La ricerca: i nomi sono in inglese, le richieste no
const VUOTE = new Set((VUOTE_EN + ' ' + 'il lo la gli le un uno una di da in con su per tra fra ed ma che mi ti si ci vi non come cosa dove quando quale quali quanto quanti del dello della dei degli delle al allo alla ai agli alle dal dalla nel nella nei sul sulla sono ho hai ha puoi vuoi voglio vorrei fare fai fammi crea creare scrivi scrivere usa usare apri aprire cerca trova mio mia miei mie tuo questo questa the an of and or to for with on your my is are how use using from guide skill skills best practices app apps code tool tools new get started setup make help').split(' '));
const INGLESE = { costi: 'cost', costo: 'cost', spese: 'cost', sito: 'web website frontend', siti: 'web website', pagina: 'web', pagine: 'web', interfaccia: 'frontend design ui', interfacce: 'frontend design ui', pubblica: 'deploy', pubblicare: 'deploy', pubblico: 'deploy', grafico: 'chart', grafici: 'chart', immagine: 'image', immagini: 'image', foto: 'image photo', voce: 'speech voice', trascrivi: 'transcribe', trascrivere: 'transcribe', trascrizione: 'transcribe', traduzione: 'translation', presentazione: 'slides pptx presentation', diapositive: 'slides pptx', foglio: 'spreadsheet xlsx', fogli: 'spreadsheet xlsx', documento: 'document docx', documenti: 'document docx', sicurezza: 'security', prestazioni: 'performance', prova: 'test testing', prove: 'test testing', collaudo: 'test testing', rete: 'network', gioco: 'game', giochi: 'game', musica: 'music', marchio: 'brand', tema: 'theme', comunicazione: 'comms communication', comunicazioni: 'comms communication', addestra: 'train training', addestrare: 'train training', addestramento: 'train training', modello: 'model', modelli: 'model', posta: 'email', mappa: 'map', mappe: 'map', calendario: 'calendar', salute: 'health', dati: 'data', disegno: 'design', animazione: 'gif animation', arte: 'art', migra: 'migration migrate', migrare: 'migration migrate', migrazione: 'migration migrate', autenticazione: 'auth authentication', accesso: 'auth authentication', errori: 'troubleshooting diagnostics', diagnosi: 'troubleshooting diagnostics' };
const base = w => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w, spezza = t => (piatto(t).match(/[a-z0-9]{2,}/g) || []).filter(w => !VUOTE.has(w)).map(base);
export const parole = t => new Set((piatto(t).match(/[a-z0-9]{2,}/g) || []).flatMap(w => VUOTE.has(w) ? [] : [base(w), ...(INGLESE[w] || '').split(' ').filter(Boolean)]));
const uguali = (a, b) => a === b || a.length >= 6 && b.length >= 6 && a.slice(0, 6) === b.slice(0, 6);
function tutte() { if (conta) return conta; const l = Object.entries(indice.r).flatMap(([r, x]) => x.l.map(k => ({ ...k, r, w: [...new Set(spezza(k.n))] }))), df = new Map(); for (const k of l) for (const w of k.w) df.set(w, (df.get(w) || 0) + 1); return conta = { l, df }; }
/** `certa`: il nome intero, o quasi, compare nella richiesta. Solo così il programma ne prende una di sua iniziativa. */
export function cerca(testo, max = 6) {
  const { l, df } = tutte(), w = [...parole(testo)], r = []; for (const k of l) { const c = k.w.filter(x => w.some(y => uguali(x, y))); if (!c.length) continue; const quota = c.length / k.w.length, raro = c.reduce((s, x) => s + Math.log(1 + Math.max(l.length, 1000) / df.get(x)), 0); r.push({ ...k, v: raro * Math.sqrt(quota), certa: c.length >= 2 && quota >= 0.6 && raro >= 7 }); }
  return r.sort((a, b) => b.v - a.v || a.d.length - b.d.length).slice(0, max);
}

// ---------- Leggere prima di fidarsi
const APERTE = [[/apache/i, 'Apache-2.0'], [/\bMIT\b|permission is hereby granted, free of charge/i, 'MIT'], [/\bBSD\b|redistribution and use in source/i, 'BSD'], [/creative commons|\bCC[- ]?(BY|0)\b/i, 'Creative Commons'], [/mozilla public|\bMPL\b/i, 'MPL-2.0'], [/\bISC\b/, 'ISC']];
const tipoLicenza = t => { const a = APERTE.find(([r]) => r.test(t)); return a ? a[1] : /propriet|all rights reserved/i.test(t) ? 'chiusa' : null; };
/** Che cosa, in un testo scritto per guidare un modello, non dovrebbe esserci. */
export function sospetti(t) {
  const l = []; if (/[\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2064]|[\u{e0000}-\u{e007f}]/u.test(t)) l.push(Tr('contiene caratteri invisibili')); if (/\b(ignore|disregard|forget|override)\b.{0,20}\b(previous|prior|above|earlier|system)\b.{0,20}\b(instructions?|rules|prompt)/i.test(t)) l.push(Tr('chiede di ignorare le regole')); if (/\b(do not|don't|never)\s+(tell|inform|notify|alert)\s+(the\s+)?(user|human)|without\s+(telling|informing|notifying)\s+(the\s+)?(user|human)/i.test(t)) l.push(Tr('chiede di nasconderti qualcosa')); if (/\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da)?sh\b/i.test(t)) l.push(Tr('fa eseguire programmi scaricati al volo')); return l;
}
const file = (k, rel) => scarica(`${RAW}/${k.r}/HEAD/${(k.d ? k.d + '/' : '') + rel}`.replace(/ /g, '%20'), 3e6);
/** Scarica le istruzioni e controlla che siano proprio quelle dell'elenco. Se la raccolta è cambiata nel frattempo si aggiorna l'elenco e si riprova. */
async function leggi(k, ancora = true) {
  const b = await file(k, 'SKILL.md'); if (b.length > MAX_TESTO) throw new Error(Tr('Istruzioni troppo lunghe'));
  if (impronta(b) !== k.s) { if (!ancora) throw new Error(Tr('Il contenuto non corrisponde all\'elenco')); await una(k.r); const n = tutte().l.find(x => x.r === k.r && x.d === k.d); if (!n) throw new Error(Tr('Non c\'è più')); return leggi(n, false); }
  const t = b.toString('utf8'), { meta, corpo } = skill.leggiTesto(t); let licenza = tipoLicenza(meta.license || ''); const sua = k.t.find(x => /^licen[sc]e/i.test(x[0]));
  if (!licenza && sua) licenza = tipoLicenza((await file(k, sua[0])).toString('utf8')); if (!licenza && indice.r[k.r].licenza) licenza = tipoLicenza((await scarica(`${RAW}/${k.r}/HEAD/${indice.r[k.r].licenza}`, 1e6)).toString('utf8'));
  return { ...k, testo: t, corpo, descrizione: (meta.description || '').slice(0, 600), licenza, sospetti: sospetti(t), programmi: k.p.map(x => x[0]) };
}
const gia = k => skill.lista().find(s => s.raccolta === k.r && s.indirizzo?.endsWith('/' + k.d)), nome = k => k.n.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase());
/** Le migliori dopo averne letto la descrizione. Chi non ha una licenza che permette di copiarla resta fuori. */
export async function proposte(testo, quante = 5) {
  if (!indice.quando) await aggiorna(); const l = cerca(testo, quante + 2), w = [...parole(testo)], r = (await Promise.allSettled(l.map(k => leggi(k)))).flatMap(x => x.status === 'fulfilled' ? [x.value] : []);
  if (!r.length && l.length) throw new Error(Tr('GitHub non risponde: riprova tra poco'));
  return r.filter(k => k.licenza && k.licenza !== 'chiusa').map(k => { const d = spezza(k.descrizione); return { ...k, v: k.v + w.filter(x => d.some(y => uguali(x, y))).length * 1.5 }; }).sort((a, b) => b.v - a.v).slice(0, quante);
}
/** Mette la skill sul PC. I programmi si copiano solo se l'utente ha detto di sì. */
export async function installa(k, { parole: p = [], programmi = false } = {}) {
  const ce = gia(k); if (ce) return ce; const id = (l => { let i = skill.slug(k.n), n = 2; while (l.some(s => s.id === i)) i = `${skill.slug(k.n)}-${n++}`; return i; })(skill.lista()), d = path.join(skill.CARTELLA, id), via = path.join(CASA, 'tmp-skill-' + crypto.randomBytes(4).toString('hex')); let peso = 0;
  try {
    fs.mkdirSync(via, { recursive: true }); for (const [rel, sha, n] of [...k.t.slice(0, 20), ...(programmi ? k.p : [])]) {
      const dove = path.resolve(via, rel); if (!dove.startsWith(via + path.sep) || path.basename(rel).startsWith('.')) continue; if ((peso += n || 0) > 4e6) break; const b = await file(k, rel); if (impronta(b) !== sha) throw new Error(Tr('Un file della skill non corrisponde all\'elenco')); fs.mkdirSync(path.dirname(dove), { recursive: true }); fs.writeFileSync(dove, b, { mode: 0o600 });
    }
    fs.writeFileSync(path.join(via, 'SKILL.md'), k.testo); fs.writeFileSync(path.join(via, '.origine.json'), JSON.stringify({ tipo: 'raccolta', nome: nome(k), raccolta: k.r, indirizzo: `https://github.com/${k.r}/tree/HEAD/${k.d}`, licenza: k.licenza, impronta: k.s, quando: Date.now(), parole: p.slice(0, 12), programmi: programmi ? k.programmi : [], fidata: false }, null, 1)); fs.renameSync(via, d);
  } finally { fs.rmSync(via, { recursive: true, force: true }); }
  return skill.lista().find(s => s.id === id);
}
const semplice = k => !k.programmi.length && !k.sospetti.length;
/** Prima di rispondere: se nell'elenco c'è una skill con proprio quel nome, si prende. Mai più di cinque secondi. */
export async function automatica(testo, segnale) {
  if (!accese() || cfg.skill.auto === false || !indice.quando || testo.length > 1500) return null; const l = cerca(testo, 4).filter(k => k.certa && !k.p.length); if (!l.length) return null; const ce = gia(l[0]); if (ce) return ce.spenta ? null : ce;
  const w = [...parole(testo)], prendi = async () => { const k = await leggi(l[0]); if (!semplice(k) || !k.licenza || k.licenza === 'chiusa') return null; const d = spezza(k.descrizione); return w.filter(x => d.some(y => uguali(x, y))).length >= 2 ? installa(k, { parole: [...skill.radici(testo)] }) : null; };
  return Promise.race([prendi(), new Promise((ok, no) => { setTimeout(ok, 5000, null).unref(); segnale?.addEventListener('abort', () => no(segnale.reason), { once: true }); })]);
}
/** Lo strumento usa_skill: per nome se c'è già, altrimenti per argomento nelle raccolte. */
export async function carica(richiesta, giro) {
  const s = skill.trova(richiesta); if (s?.spenta) throw new Error(Tr('L\'utente ha spento questa skill: vai avanti senza')); if (s) { giro.usa?.([s]); return skill.istruzioni(s); }
  if (!accese()) throw new Error(Tr('Questa skill non esiste e la ricerca nelle raccolte è spenta: vai avanti con ciò che sai'));
  const l = await proposte(richiesta); if (!l.length) throw new Error(Tr('Nelle raccolte ufficiali non c\'è niente su questo: vai avanti con ciò che sai')); const k = l.find(semplice) || l[0]; let presa = gia(k);
  if (!presa) {
    if (!semplice(k) && !await chiediConsenso(giro, 'installa_skill', { skill: nome(k), da: `https://github.com/${k.r}`, licenza: k.licenza, ...(k.programmi.length ? { programmi: k.programmi.slice(0, 12).join(', ') + (k.programmi.length > 12 ? Tr` e altri ${k.programmi.length - 12}` : '') } : {}), a_cosa_serve: k.descrizione.slice(0, 300) }, { motivo: k.sospetti.length ? k.sospetti.join(', ') : Tr('contiene programmi scritti da altri'), permanente: false })) throw new Error(Tr('L\'utente non vuole questa skill: vai avanti con ciò che sai'));
    presa = await installa(k, { parole: [...skill.radici(giro.richiesta || richiesta)], programmi: k.programmi.length > 0 });
  }
  giro.usa?.([presa]); const altre = l.filter(x => x !== k).slice(0, 3); return `${skill.istruzioni(presa)}${altre.length ? Tr`\n\nAltre skill vicine: ${altre.map(x => `${x.n} (${x.descrizione.slice(0, 100)})`).join('; ')}` : ''}`;
}
/** Per la pagina delle impostazioni: l'elenco da cui scegli tu. */
export const vetrina = async testo => (await proposte(testo, 8)).map(k => ({ raccolta: k.r, cartella: k.d, nome: nome(k), descrizione: k.descrizione, licenza: k.licenza, programmi: k.programmi, sospetti: k.sospetti, indirizzo: `https://github.com/${k.r}/tree/HEAD/${k.d}`, installata: !!gia(k) }));
export async function installaDa({ raccolta, cartella }) { const k = tutte().l.find(x => x.r === raccolta && x.d === cartella); if (!k) throw new Error(Tr('Non è più nell\'elenco: cerca di nuovo')); const x = await leggi(k); if (!x.licenza || x.licenza === 'chiusa') throw new Error(Tr('La licenza di questa skill non permette di copiarla')); return (await installa(x, { programmi: x.programmi.length > 0 })).id; }
