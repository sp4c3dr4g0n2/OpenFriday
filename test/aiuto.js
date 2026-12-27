import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import net from 'node:net'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import WebSocket, { WebSocketServer } from 'ws';
process.env.OPENFRIDAY_LINGUA ??= 'it';
// Chi carica il motore nello stesso processo dei test non deve mai toccare i dati veri.
if (!process.env.OPENFRIDAY_HOME) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-prova-')); Object.assign(process.env, { OPENFRIDAY_HOME: d, OPENFRIDAY_VECCHIO: '/inesistente' }); process.on('exit', () => { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }); } // su Windows l'archivio è ancora aperto
// Una porta libera scelta dal sistema: più file di prove girano insieme senza pestarsi i piedi.
/** Sotto l'intervallo che il sistema usa per i collegamenti in uscita: così nessuno la occupa tra la scelta e l'uso. */
const libera = async () => { for (;;) { const p = 12000 + Math.floor(Math.random() * 19000); if (await new Promise(r => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, '127.0.0.1', () => s.close(() => r(true))); })) return p; } };
// Il riordino della memoria parte da solo e interroga il modello: nelle prove che contano le richieste non deve capitare in mezzo.
export async function avvia({ config = {}, env = {}, semina } = {}) {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-')), porta = await libera(), lavoro = fs.mkdtempSync(path.join(os.tmpdir(), 'lavoro-'));
  fs.writeFileSync(path.join(casa, 'config.json'), JSON.stringify({ cartella: lavoro, remoto: { rete: false }, backup: { attivo: false }, memoria: { riordina: false }, ...config, /* la regia si prova a parte: qui divide il coordinatore */ cervello: { regia: false, ...config.cervello } })); semina?.(casa);
  const p = spawn(process.execPath, [fileURLToPath(new URL('../server/avvio.js', import.meta.url))], { env: { ...process.env, OPENFRIDAY_HOME: casa, OPENFRIDAY_PORTA: porta, OPENFRIDAY_MUTO: '1', OPENFRIDAY_BATTITO: '200', OPENFRIDAY_VECCHIO: path.join(casa, 'v1'), OPENFRIDAY_SKILL: 'http://127.0.0.1:1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const via = () => p.kill('SIGKILL'); process.on('exit', via); for (const g of ['SIGTERM', 'SIGINT']) process.once(g, () => process.exit(1));
  let log = '', fuori = ''; p.stderr.on('data', d => log += d); await new Promise((ok, no) => { p.stdout.on('data', d => { fuori += d; if (/pronto/.test(d)) ok(); }); p.on('exit', c => no(new Error('uscito ' + c + log))); });
  const url = `http://127.0.0.1:${porta}`; let cookie = '';
  const grezzo = (n, d = {}, h = {}) => fetch(`${url}/api/${n}`, { method: 'POST', headers: { 'x-friday': '1', cookie, ...h }, body: JSON.stringify(d) });
  const api = async (n, d) => { const r = await (await grezzo(n, d)).json(); if (!r.ok) throw new Error(r.errore); return r.dati; };
  cookie = (await grezzo('entra', { gettone: fs.readFileSync(path.join(casa, 'gettone-locale'), 'utf8') })).headers.get('set-cookie').split(';')[0];
  const eventi = [], att = new Set(), ws = new WebSocket(url.replace('http', 'ws') + '/ws/eventi', { headers: { cookie, origin: url } });
  ws.on('message', d => { const e = JSON.parse(d); eventi.push(e); for (const a of att) a(e); }); await new Promise(r => ws.on('open', r));
  const aspetta = (f, ms = 8000) => new Promise((ok, no) => { const g = eventi.find(f); if (g) return ok(g); const t = setTimeout(() => no(new Error('evento non arrivato; ultimi: ' + JSON.stringify(eventi.filter(e => e.tipo !== 'sistema').slice(-6)).slice(0, 900) + log)), ms), a = e => { if (f(e)) { clearTimeout(t); att.delete(a); ok(e); } }; att.add(a); });
  const chiedi = async (testo, extra = {}) => { const c = extra.conv ? { id: extra.conv } : await api('nuova', { agente: extra.agente }); const n = eventi.length; await api('parla', { ...extra, conv: c.id, testo }); await aspetta(e => eventi.indexOf(e) >= n && e.tipo === 'stato' && !e.padre && e.conv === c.id && ['fatto', 'errore', 'fermato'].includes(e.stato), extra.ms || 8000); const m = (await api('apri', { id: c.id })).messaggi; return { conv: c.id, testo: m.at(-1).ruolo === 'assistant' ? m.at(-1).testo : null, messaggi: m }; };
  return { motore: p, uscita: () => fuori + log, casa, lavoro, url, api, grezzo, eventi, aspetta, chiedi, cookie: () => cookie, async chiudi() { process.off('exit', via); ws.close(); p.kill('SIGTERM'); await new Promise(r => p.on('exit', r)); for (const d of [casa, lavoro]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } };
}
/** Ollama finto: "copione" riceve la richiesta e restituisce { testo, chiamate }. */
export async function finto(copione, scheda = {}) {
  const richieste = []; const s = http.createServer(async (q, r) => {
    let b = ''; for await (const d of q) b += d; const j = b ? JSON.parse(b) : {};
    if (q.url === '/api/tags') return r.end(JSON.stringify({ models: [{ name: 'grande:35b', size: 22e9 }, { name: 'veloce:9b', size: 6.6e9 }] }));
    if (q.url === '/api/show') return r.end(JSON.stringify({ capabilities: ['completion', 'tools', 'vision', 'thinking'], ...scheda[j.model] })); if (q.url === '/api/ps') return r.end('{"models":[]}');
    richieste.push(j); const x = await copione(j, richieste.length); for (const t of (x.testo || '').match(/.{1,6}/gs) || []) r.write(JSON.stringify({ message: { content: t } }) + '\n');
    r.end(JSON.stringify({ message: { content: '', tool_calls: (x.chiamate || []).map(([name, args]) => ({ function: { name, arguments: args } })) }, done: true, prompt_eval_count: 10, eval_count: 5 }) + '\n');
  }); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: 'http://127.0.0.1:' + s.address().port, richieste, chiudi: () => { s.closeAllConnections(); s.close(); } };
}
/** L'indirizzo del modello finto resta anche se la prova aggiunge altri servizi: nessuna prova deve parlare con l'Ollama vero di chi la esegue. */
export const conOllama = (f, extra = {}) => ({ ...extra, provider: { ollama: { url: f.url }, ...extra.provider } });
/** Gemini Live finto, con il protocollo della documentazione. "copione" riceve ogni messaggio dopo il setup. */
export async function gemini(copione) {
  const log = [], s = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise(r => s.on('listening', r)); let n = 0;
  s.on('connection', (ws, q) => { const id = ++n; log.chiave = q.headers['x-goog-api-key']; ws.on('message', d => { const j = JSON.parse(d), manda = x => ws.send(Buffer.from(JSON.stringify(x))); log.push({ id, ...j }); if (j.setup) { const e = copione.setup?.(j.setup); return e ? ws.close(1007, e) : manda({ setupComplete: {} }); } copione.msg(j, manda, ws, id); }); });
  return { url: `ws://127.0.0.1:${s.address().port}`, log, connessioni: () => n, stacca: () => { for (const c of s.clients) c.terminate(); }, chiudi: () => { for (const c of s.clients) c.terminate(); s.close(); } };
}
export const dice = (m, t, uso = 100) => { for (const p of t.match(/.{1,8}/gs)) { m({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAA' } }] } } }); m({ serverContent: { outputTranscription: { text: p } } }); } m({ serverContent: { generationComplete: true } }); m({ usageMetadata: { promptTokenCount: uso, responseTokenCount: 10, totalTokenCount: uso + 10 }, serverContent: { turnComplete: true, interactionStatus: 'IDLE' } }); };
/** Un servizio compatibile OpenAI finto: come NVIDIA, risponde a più richieste insieme. */
export async function nube(copione) {
  const richieste = [], s = http.createServer(async (q, r) => {
    let b = ''; for await (const d of q) b += d; if (q.method === 'GET') return r.end(q.url.includes('/search') ? JSON.stringify({ results: [{ title: 'Orari Freccia', url: 'https://treni.example/orari', content: 'Torino Roma 49 euro' }] }) : '{"data":[]}');
    const j = JSON.parse(b); richieste.push(j); const x = await copione(j, richieste.length); if (x === 'giu') { r.writeHead(500); return r.end('guasto'); } if (x === 'muto') return;
    r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write('data: ' + JSON.stringify({ choices: [{ delta: { content: x.testo || '', tool_calls: (x.chiamate || []).map(([name, args], index) => ({ index, id: 'c' + Math.random(), function: { name, arguments: JSON.stringify(args) } })) } }] }) + '\n\n'); r.end('data: [DONE]\n\n');
  }); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: 'http://127.0.0.1:' + s.address().port, richieste, chiudi: () => { s.closeAllConnections(); s.close(); } };
}
const sha = t => crypto.createHash('sha1').update(`blob ${Buffer.byteLength(t)}\0`).update(t).digest('hex');
/** GitHub finto: "file" è { "chi/skills": { "percorso": testo } }. Tiene il conto di ciò che gli si chiede. */
export async function github(file) {
  const log = [], s = http.createServer((q, r) => {
    log.push(q.url); const u = decodeURIComponent(q.url), a = u.match(/^\/repos\/([^/]+\/[^/]+)\/git/)?.[1], b = u.match(/^\/raw\/([^/]+\/[^/]+)\/HEAD\/(.+)$/);
    if (a) { if (!file[a]) { r.writeHead(404); return r.end('{}'); } return r.end(JSON.stringify({ tree: Object.entries(file[a]).map(([p, t]) => ({ path: p, type: 'blob', mode: '100644', size: t.length, sha: sha(typeof t === 'string' ? t : t.elenco) })) })); }
    const t = b && file[b[1]]?.[b[2]]; if (t === undefined || t === null) { r.writeHead(404); return r.end(); } r.end(typeof t === 'string' ? t : t.vero);
  }); await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: 'http://127.0.0.1:' + s.address().port, log, chiudi: () => { s.closeAllConnections(); s.close(); } };
}
