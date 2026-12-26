// Porta chat, memorie, chiavi e skill dalla versione 1.x. Legge soltanto: la vecchia cartella non viene modificata.
import { Tr } from './lingua.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cfg, salva } from './config.js';
import { conv, mem } from './db.js';
import * as skill from './skill.js';
const V = process.env.OPENFRYDAY_VECCHIO || path.join(os.homedir(), '.openfryday'), js = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, ls = d => { try { return fs.readdirSync(path.join(V, d)); } catch { return []; } };
export const presente = () => fs.existsSync(path.join(V, 'config.json'));
/** Le chiavi NVIDIA e Gemini Live già usate dalla versione 1 si collegano da sole, una volta: se poi le elimini, non tornano. */
export function collegaChiavi() {
  if (!presente()) return 0; const solo = [];
  if (!cfg.nvidiaVista) { cfg.nvidiaVista = true; if (!cfg.provider.nvidia) solo.push('nvidia'); } if (!cfg.geminiVista) { cfg.geminiVista = true; if (!cfg.provider.gemini.chiave) solo.push('gemini-live', 'gemini'); }
  if (!solo.length) return 0; try { return importa({ chat: false, memorie: false, skills: false, solo }).chiavi; } catch { salva(); return 0; }
}
export function importa({ chiavi = true, chat = true, memorie = true, skills = true, solo } = {}) {
  const c = js(path.join(V, 'config.json')); if (!c) throw new Error(Tr('Nessun dato della versione precedente')); const e = { chiavi: 0, chat: 0, memorie: 0, skill: 0 };
  if (chiavi) for (const p of c.providers || []) {
    if (solo && !solo.includes(p.id)) continue;
    if (/gemini/.test(p.id)) { if (p.api_key && !cfg.provider.gemini.chiave) { cfg.provider.gemini.chiave = p.api_key; e.chiavi++; } }
    else if (/ollama/.test(p.id)) continue;
    else if (p.base_url && !cfg.provider[p.id] && /^[\w-]+$/.test(p.id)) { cfg.provider[p.id] = { tipo: 'openai', nome: p.name || p.id, url: p.base_url, chiave: p.api_key || '', modello: p.model || '' }; e.chiavi++; }
  }
  const nomi = Object.fromEntries((c.agents || []).map(a => [a.id, a.name]));
  if (chat) for (const f of ls('chats')) {
    const l = js(path.join(V, 'chats', f)), id = 'v1:' + f; if (!Array.isArray(l) || !l.length || conv.leggi(id)) continue;
    conv.nuova('fryday', 'v1', id, `${nomi[f.split('__')[0]] || Tr('Vecchia chat')} · ${String(l.find(m => m.role === 'user')?.content || '').slice(0, 40)}`);
    for (const m of l) if (['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content) conv.aggiungi(id, m.role, m.content); e.chat++;
  }
  if (memorie) for (const f of ls('memory')) for (const m of js(path.join(V, 'memory', f)) || []) if (m.text && !(m.expires && m.expires * (m.expires < 1e12 ? 1000 : 1) < Date.now())) { mem.aggiungi('fryday', m.text, 'v1'); e.memorie++; }
  if (skills) for (const d of ls('skills')) try { skill.scrivi({ nome: d, grezzo: fs.readFileSync(path.join(V, 'skills', d, 'SKILL.md'), 'utf8') }); e.skill++; } catch {}
  salva(); return e;
}
