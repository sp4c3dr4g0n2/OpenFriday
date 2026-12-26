// I programmi di Linux che il resto del codice chiama per nome, rifatti per Windows. Chi li usa non se ne accorge: stessa domanda, stessa forma di risposta.
import { Tr } from '../lingua.js';
import { execFile, spawn } from 'node:child_process'; import fs from 'node:fs/promises'; import fss from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { mano } from './mano.js';
const SIS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32'), PF = process.env.ProgramFiles || 'C:\\Program Files', PF86 = process.env['ProgramFiles(x86)'] || PF;
const vero = (c, a, o = {}) => new Promise(ok => { const { ingresso, ...altro } = o, p = execFile(c, a, { timeout: 15000, maxBuffer: 16 << 20, windowsHide: true, ...altro }, (e, out, err) => ok({ ok: !e, out, err: String(err || e?.message || ''), codice: e?.code ?? 0 })); if (ingresso !== undefined) { p.stdin.on('error', () => {}); p.stdin.end(ingresso); } });
const bene = (out = '') => ({ ok: true, out, err: '', codice: 0 }), male = e => ({ ok: false, out: '', err: String(e?.message || e), codice: 1 });
/** Programmi che di solito ci sono ma non nel PATH: Git porta con sé pdftotext, LibreOffice si installa per conto suo. */
const POSTI = { soffice: [path.join(PF, 'LibreOffice', 'program', 'soffice.exe'), path.join(PF86, 'LibreOffice', 'program', 'soffice.exe')], ...Object.fromEntries(['pdftotext', 'pdfinfo', 'pdftoppm'].map(x => [x, [path.join(PF, 'Git', 'mingw64', 'bin', x + '.exe'), path.join(PF, 'poppler', 'Library', 'bin', x + '.exe')]])), 'nvidia-smi': [path.join(SIS, 'nvidia-smi.exe'), path.join(PF, 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe')] };
/** Il percorso vero di un programma, o il nome così com'è se lo trova il sistema. */
export const dove = c => POSTI[c]?.find(f => fss.existsSync(f)) || c;
export const nelPath = c => !!POSTI[c]?.some(f => fss.existsSync(f)) || (process.env.PATH || '').split(path.delimiter).some(d => d && ['.exe', '.cmd', ''].some(e => fss.existsSync(path.join(d, c + e))));
const dopo = (a, k) => a[a.indexOf(k) + 1], TAR = path.join(SIS, 'tar.exe');
/** Un jolly come "*.pdf", senza badare alle maiuscole. */
const jolly = (m, i = 'i') => new RegExp('^' + String(m).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', i);
async function* gira(d, salta, prof) { let l; try { l = await fs.readdir(d, { withFileTypes: true }); } catch { return; } for (const x of l) { if (salta.has(x.name)) continue; const f = path.join(d, x.name); yield [f, x]; if (x.isDirectory() && prof > 1) yield* gira(f, salta, prof - 1); } }
async function find([d, ...a], { timeout = 40000 } = {}) { const fine = Date.now() + timeout, salta = new Set(a.flatMap((x, i) => x === '-name' ? [a[i + 1]] : [])), m = jolly(dopo(a, '-iname')), l = [], prof = a.includes('-maxdepth') ? +dopo(a, '-maxdepth') : 99; for await (const [f, x] of gira(d, salta, prof)) { if (m.test(x.name)) l.push(f); if (l.length > 5000 || Date.now() > fine) break; } return bene(l.join('\n')); }
async function grep(a, { timeout = 40000 } = {}) {
  const fine = Date.now() + timeout, i = a.indexOf('--'), cerca = Buffer.from(a[i + 1]), salta = new Set(a.filter(x => x.startsWith('--exclude-dir=')).map(x => x.slice(14))), solo = a.find(x => x.startsWith('--include='))?.slice(10), m = solo && jolly(solo), l = [];
  for await (const [f, x] of gira(a[i + 2], salta, 99)) { if (Date.now() > fine || l.length > 2000) break; if (!x.isFile() || m && !m.test(x.name)) continue; try { if ((await fs.stat(f)).size > 50e6) continue; const b = await fs.readFile(f); if (!b.subarray(0, 8000).includes(0) && b.includes(cerca)) l.push(f); } catch {} } return bene(l.join('\n'));
}
/** Il cestino di Windows: ogni file "$R…" ha accanto un "$I…" che dice da dove viene. */
async function cestino() {
  const r = []; for (const u of [...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map(x => x + ':').filter(u => fss.existsSync(u + '\\$Recycle.Bin'))) for (const s of await fs.readdir(u + '\\$Recycle.Bin').catch(() => [])) { const d = `${u}\\$Recycle.Bin\\${s}`; for (const x of await fs.readdir(d).catch(() => [])) { if (!x.startsWith('$I')) continue; try { const b = await fs.readFile(path.join(d, x)), v = Number(b.readBigInt64LE(0)), da = v === 2 ? b.subarray(28, 28 + b.readInt32LE(24) * 2).toString('utf16le') : b.subarray(24).toString('utf16le'); r.push({ via: path.join(d, '$R' + x.slice(2)), indice: path.join(d, x), da: da.replace(/\0.*$/s, ''), quando: Number(b.readBigInt64LE(16)) }); } catch {} } } return r.sort((a, b) => a.quando - b.quando);
}
async function gio([, a, b]) {
  if (a === '--') { await mano('cestina', { percorso: b }, 60000); return bene(); } if (a === '--list') return bene((await cestino()).map(x => `${x.via}\t${x.da}`).join('\n'));
  if (a === '--restore') { const x = (await cestino()).find(x => x.via === b); if (!x) throw new Error(Tr('Non è nel cestino')); if (fss.existsSync(x.da)) throw new Error(Tr`Al suo posto c'è già ${x.da}`); await fs.mkdir(path.dirname(x.da), { recursive: true }); await fs.rename(x.via, x.da); await fs.rm(x.indice, { force: true }); return bene(); } throw new Error(a);
}
/** Solo le trasformazioni di immagini usate qui: ritaglio, riduzione, grigi. Per suono e video serve ffmpeg vero. */
async function ffmpeg(a, o) {
  const vf = a.includes('-vf') && dopo(a, '-vf'), i = dopo(a, '-i'); if (!vf || i !== 'pipe:0' || a.at(-1) !== 'pipe:1') return vero('ffmpeg', a, o);
  const c = vf.match(/crop=(\d+):(\d+):(\d+):(\d+)/), s = vf.match(/scale=(?:'min\((\d+),iw\)'|(\d+)):(-?\d+)/), grigio = /format=gray/.test(vf), q = a.includes('-q:v') ? { 2: 94, 3: 90, 4: 85 }[dopo(a, '-q:v')] || 85 : 90;
  const r = await mano('immagine', { data: Buffer.from(o.ingresso).toString('base64'), ...(c ? { cw: +c[1], ch: +c[2], cx: +c[3], cy: +c[4] } : {}), ...(s ? { w: +(s[1] || s[2]), nonOltre: !!s[1], h: +s[3] > 0 ? +s[3] : 0 } : {}), grigio, q }); return bene(Buffer.from(r, 'base64'));
}
const avviso = a => { const i = a.indexOf('--'), [titolo, testo = ''] = a.slice(i + 1), u = a[a.indexOf('-u') + 1]; return { titolo: String(titolo || ''), testo: String(testo), forte: a.includes('-u') && u === 'critical' }; };
const FATTI = {
  // Con la finestra del programma gli avvisi li mostra lei, con il nome e l'icona giusti; altrimenti ci pensa l'aiutante.
  async 'notify-send'(a) { const x = avviso(a); if (process.env.OPENFRYDAY_APP) { process.stdout.write('@avviso ' + JSON.stringify(x) + '\n'); return bene(); } await mano('avviso', x); return bene(); },
  gio, find, grep, ffmpeg,
  async 'xdg-open'([x]) { const s = /^https?:/i.test(x) ? new URL(x).href : path.resolve(x); if (!/^https?:/i.test(x)) await fs.stat(s); return apri(s); },
  async 'wl-copy'(a, o) { await mano('appunti', { testo: String(o.ingresso ?? '') }); return bene(); },
  async 'wl-paste'(a) { if (a.includes('-p')) return bene(await mano('selezione')); const t = await mano('appunti'); return a.includes('-l') ? bene(t === null ? '' : 'text/plain') : bene(t ?? ''); },
  async wpctl([che, , v]) { const r = await mano('volume', che === 'set-volume' ? { valore: Math.round(+v * 100), ...(+v > 0 ? { muto: false } : {}) } : che === 'set-mute' ? { muto: v === '1' } : {}); return bene(`Volume: ${(r.valore / 100).toFixed(2)}${r.muto ? ' [MUTED]' : ''}`); },
  async loginctl() { await mano('blocca'); return bene(); },
  // Lettori: Windows non ha MPRIS, ma i tasti multimediali valgono per tutti.
  async busctl(a) { if (a.includes('--list')) return bene('org.mpris.MediaPlayer2.windows x\n'); const k = { Pause: 0xB3, Play: 0xB3, PlayPause: 0xB3, Next: 0xB0, Previous: 0xB1 }[a.at(-1)]; if (!k || !a.includes('call')) return male('no'); await mano('chiave', { vk: k, giu: true }); await mano('chiave', { vk: k, giu: false }); return bene(); },
  unzip: (a, o) => a[0] === '-Z1' ? vero(TAR, ['-tf', a[1]], o).then(r => ({ ...r, out: String(r.out).replace(/\r/g, '') })) : vero(TAR, ['-xOf', a[1], a[2]], o), tar: (a, o) => vero(TAR, a.filter(x => x !== '--no-same-owner'), o), true: async () => bene(),
  systemctl: async () => male(''), apt: async () => male(''), bwrap: async () => male(Tr('Su Windows non c\'è')),
};
/** Apre un file, una cartella o un indirizzo con il programma predefinito, senza passare da una shell. */
export const apri = x => new Promise(ok => { const p = spawn(path.join(SIS, 'rundll32.exe'), ['url.dll,FileProtocolHandler', x], { detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', e => ok(male(e))); p.on('spawn', () => { p.unref(); ok(bene()); }); });
export async function corri(c, a = [], o = {}) { const f = Object.hasOwn(FATTI, c) && FATTI[c]; if (!f) return vero(dove(c), a, o); try { return await f(a, o); } catch (e) { return male(e); } }

/* ---------- comandi dell'agente ---------- */
/** PowerShell, che c'è sempre. L'uscita è in UTF-8 e il codice d'uscita è quello dell'ultimo programma. */
export const shell = comando => [path.join(SIS, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(`$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;$OutputEncoding=[Text.Encoding]::UTF8\n${comando}\nif($LASTEXITCODE){exit $LASTEXITCODE}elseif(-not $?){exit 1}`, 'utf16le').toString('base64')]];
/** Chiude un comando con tutto ciò che ha avviato. */
export const chiudiAlbero = pid => execFile(path.join(SIS, 'taskkill.exe'), ['/T', '/F', '/PID', String(pid)], { windowsHide: true }, () => {});
/** Quanto pesano le cartelle, due livelli in giù. La forma è quella di `du`. */
export async function pesi(c, tempo = 90e3) {
  const fine = Date.now() + tempo, l = []; let intero = true; const conta = async (d, liv) => { let n = 0; let v; try { v = await fs.readdir(d, { withFileTypes: true }); } catch { return 0; } for (const x of v) { if (Date.now() > fine) { intero = false; break; } const f = path.join(d, x.name); if (x.isSymbolicLink()) continue; if (x.isDirectory()) n += await conta(f, liv + 1); else try { n += (await fs.lstat(f)).size; } catch {} } if (liv <= 2 && (liv || intero)) l.push({ byte: n, f: path.relative(c, d) }); return n; }; await conta(c, 0); return l;
}

/* ---------- programmi installati ---------- */
/** Ciò che compare nel menu Start, app dello Store comprese. */
export async function programmi() {
  const r = await vero(...shell(`$s=(New-Object -ComObject Shell.Application).NameSpace('shell:AppsFolder').Items()|ForEach-Object{@{n=$_.Name;p=$_.Path}};ConvertTo-Json -Compress @($s)`), { timeout: 20000 }); let l = []; try { l = [].concat(JSON.parse(r.out)); } catch {}
  return l.filter(x => x?.n && x.p && !/^https?:/i.test(x.p) && !/uninstall|disinstalla|readme|leggimi/i.test(x.n)).map(x => { const exe = x.p.match(/([^\\]+)\.exe$/i)?.[1], id = (exe || x.p.split('!')[0].replace(/_[a-z0-9]{13}$/i, '').split('.').at(-1)).toLowerCase(), g = GENERI.find(([k]) => k.test(x.n) || k.test(id))?.[1] || ''; return { file: 'shell:AppsFolder\\' + x.p, id, classe: id, nome: x.n, genere: g, alt: `${x.n} ${id}`.toLowerCase() }; });
}
/* Le stesse parole in italiano e in inglese che su Linux stanno nei file .desktop. */
const GENERI = [[/calc/i, 'calcolatrice calculator'], [/notepad|blocco note/i, 'blocco note editor di testo text editor'], [/chrome|firefox|edge|brave|opera|vivaldi/i, 'navigatore browser web'], [/^(terminal|windowsterminal|cmd|powershell|prompt)/i, 'terminale terminal console'], [/explorer|esplora/i, 'cartelle file manager'], [/outlook|thunderbird|\bmail/i, 'posta mail email'], [/spotify|music|musica|groove/i, 'musica music'], [/word/i, 'documenti word processor'], [/excel/i, 'foglio di calcolo spreadsheet'], [/powerpoint/i, 'presentazioni presentation'], [/paint/i, 'disegno drawing'], [/settings|impostazioni/i, 'impostazioni settings'], [/snip|cattura/i, 'schermate screenshot'], [/photos|foto/i, 'foto immagini photos'], [/visual studio code|^code$/i, 'editor di codice code editor']];
export const avvia = p => new Promise((ok, no) => { const c = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'), [p.file], { detached: true, stdio: 'ignore' }); c.on('error', no); c.on('spawn', () => { c.unref(); ok(); }); });

/* ---------- processi ---------- */
const NOMI = { chrome: 'Chrome', msedge: 'Edge', msedgewebview2: 'Edge WebView', firefox: 'Firefox', Code: 'VS Code', explorer: Tr('Esplora file'), dwm: Tr('Desktop di Windows'), MsMpEng: 'Microsoft Defender', SearchIndexer: Tr('Indice dei file'), svchost: Tr('Servizi di Windows'), 'ollama app': 'Ollama', ollama: Tr('Ollama (modelli)'), 'llama-server': Tr('Ollama (modelli)'), 'Memory Compression': Tr('Memoria compressa') };
export const processi = async () => (await mano('processi')).filter(p => p.pid > 4 || p.nome === 'System').map(p => ({ ...p, nome: Object.hasOwn(NOMI, p.nome) ? NOMI[p.nome] : /^openfryday|^electron$/i.test(p.nome) ? 'OpenFryday' : p.nome }));
