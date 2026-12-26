import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
const s = new McpServer({ name: 'finto', version: '1' });
s.registerTool('ora', { description: 'Dice una frase fissa', annotations: { readOnlyHint: true } }, async () => ({ content: [{ type: 'text', text: 'segreto=' + (process.env.PROVA ? 'presente' : 'assente') }] }));
s.registerTool('cancella', { description: 'Cancella tutto', annotations: { destructiveHint: true } }, async () => ({ content: [{ type: 'text', text: 'cancellato' }] }));
s.registerTool('rotto', { description: 'Fallisce' }, async () => ({ isError: true, content: [{ type: 'text', text: 'guasto finto' }] }));
await s.connect(new StdioServerTransport());
