// Un'app Craft finta: pochi strumenti e un registro di comandi, come quelle vere.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; import fs from 'node:fs'; import path from 'node:path';
const nome = path.basename(process.argv[1]).replace('-cli.mjs', ''), s = new McpServer({ name: nome, version: '1' }, { instructions: 'Guida finta di ' + nome }), t = x => ({ content: [{ type: 'text', text: typeof x === 'string' ? x : JSON.stringify(x) }] }); let testo = '';
if (nome === 'deckcraft') { console.error('manca una libreria'); process.exit(3); }
s.registerTool('add_text', { description: 'Add a text layer', inputSchema: { text: z.string() } }, async a => { testo += a.text; return t({ testo, pid: process.pid }); });
s.registerTool('save_document', { description: 'Save the document to a path', inputSchema: { path: z.string() } }, async a => { fs.writeFileSync(a.path, testo); return t('salvato ' + a.path); });
s.registerTool('preview', { description: 'Render a preview' }, async () => ({ content: [{ type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo=' }] }));
s.registerTool('list_commands', { description: 'List commands', inputSchema: { filter: z.string().optional() } }, async a => t({ commands: [{ id: 'filter.gaussianBlur', label: 'Gaussian Blur', params: { radius: 'number' } }, { id: 'layer.new', label: 'New Layer' }].filter(c => !a.filter || c.id.includes(a.filter)) }));
s.registerTool('execute_command', { description: 'Run a command by id', inputSchema: { command: z.string(), params: z.record(z.string(), z.any()).optional() } }, async a => a.command === 'filter.gaussianBlur' ? t(`sfocato ${a.params?.radius} argomenti=${process.argv.slice(2).join(' ')}`) : { isError: true, ...t('unknown command') });
await s.connect(new StdioServerTransport());
