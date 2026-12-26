// Connettori MCP: programmi locali (stdio) o servizi remoti (HTTP) che aggiungono strumenti.
import { Tr } from './lingua.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { cfg, pulisci } from './config.js';
import { emetti } from './bus.js';
const vivi = new Map();
export const strumenti = () => [...vivi.values()].flatMap(v => v.strumenti || []);
export const stato = () => cfg.mcp.map(m => ({ id: m.id, stato: vivi.get(m.id)?.stato || 'spento', errore: vivi.get(m.id)?.errore, strumenti: (vivi.get(m.id)?.strumenti || []).map(t => t.name) }));
/** Se un connettore cade, o se all'accensione del PC la rete non c'è ancora, si riprova da soli sempre più di rado. */
const PAUSE = [5, 15, 60, 300].map(s => s * (+process.env.OPENFRYDAY_FRETTA || 1000));
export async function collega(m, volta = 0) {
  await scollega(m.id); if (m.attivo === false) return;
  const v = { stato: 'collegamento', strumenti: [], volta }; vivi.set(m.id, v); if (!volta) emetti('mcp', { id: m.id, stato: v.stato });
  const riprova = () => { v.sveglia = setTimeout(() => { const ora = cfg.mcp.find(x => x.id === m.id); if (ora && vivi.get(m.id) === v) collega(ora, v.volta + 1); }, PAUSE[Math.min(v.volta, 3)]); v.sveglia.unref(); };
  try {
    const tr = m.url ? new StreamableHTTPClientTransport(new URL(m.url), { requestInit: { headers: m.intestazioni || {} } }) : new StdioClientTransport({ command: m.comando, args: m.args || [], env: { ...getDefaultEnvironment(), ...(m.env || {}) }, stderr: 'ignore' });
    v.client = new Client({ name: 'openfryday', version: '2.0.0' }); v.client.onclose = () => { if (vivi.get(m.id) !== v || v.stato !== 'collegato') return; v.stato = 'spento'; v.errore = Tr('si è chiuso: riprovo da solo'); v.strumenti = []; emetti('mcp', { id: m.id, stato: 'spento', errore: v.errore }); riprova(); };
    await v.client.connect(tr, { timeout: 45000 }); const tools = []; for (let da; ;) { const r = await v.client.listTools(da ? { cursor: da } : undefined); tools.push(...r.tools); if (!(da = r.nextCursor) || tools.length > 400) break; }
    v.strumenti = tools.map(t => ({ name: `${m.id}_${t.name}`.replace(/[^\w]/g, '_').slice(0, 64), description: (t.description || t.name).slice(0, 700), parameters: t.inputSchema, classe: t.annotations?.destructiveHint && !t.annotations?.readOnlyHint ? 'irreversibile' : t.annotations?.readOnlyHint ? 'lettura' : 'invio', nonFidato: true, percorso: () => null,
      async esegui(a, g) { const r = await v.client.callTool({ name: t.name, arguments: a }, undefined, { signal: g.segnale, timeout: 120000 }), testo = (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').slice(0, 24000); if (r.isError) throw new Error(testo || Tr('Errore del connettore')); return { testo: testo || JSON.stringify(r.structuredContent || 'fatto'), images: (r.content || []).filter(c => c.type === 'image').map(c => ({ mime: c.mimeType, data: c.data })) }; } }));
    if (vivi.get(m.id) !== v) return void v.client.close().catch(() => {}); v.stato = 'collegato'; v.volta = 0;
  } catch (e) { v.stato = 'errore'; v.errore = pulisci(e.message).slice(0, 300); v.client?.close().catch(() => {}); if (vivi.get(m.id) !== v) return; if (!/ENOENT/.test(e.message)) riprova(); if (volta) return; }
  emetti('mcp', { id: m.id, stato: v.stato, errore: v.errore });
}
export async function scollega(id) { const v = vivi.get(id); vivi.delete(id); clearTimeout(v?.sveglia); try { await v?.client?.close(); } catch {} }
export const avvia = () => Promise.all(cfg.mcp.map(collega)); export const ferma = () => Promise.all([...vivi.keys()].map(scollega));
