import { WIN } from './casa.js';
import fs from 'node:fs/promises';
import os from 'node:os';
import { cfg } from './config.js';
import { corriSemplice } from './util.js';
import { caricati } from './providers/ollama.js';
import { usoMinuto } from './providers/gemini-live.js';
let prima, senzaGpu = 0; // una lettura andata a vuoto può capitare: si rinuncia dopo cinque di fila
const cpu = () => { const c = os.cpus().reduce((a, x) => { const t = Object.values(x.times).reduce((s, v) => s + v, 0); return [a[0] + t, a[1] + x.times.idle]; }, [0, 0]); const r = prima ? 100 * (1 - (c[1] - prima[1]) / Math.max(1, c[0] - prima[0])) : null; prima = c; return r === null ? null : Math.round(r); };
export async function sistema() {
  const m = WIN ? { MemTotal: os.totalmem(), MemAvailable: os.freemem() } : Object.fromEntries((await fs.readFile('/proc/meminfo', 'utf8')).split('\n').map(r => r.split(/:\s+/)).map(([k, v]) => [k, parseInt(v) * 1024]));
  const d = await fs.statfs(os.homedir()); let gpu = null;
  if (senzaGpu < 5) { const r = await corriSemplice('nvidia-smi', ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits']); if (r === null) senzaGpu++; else { senzaGpu = 0; const [nome, uso, us, tot, gradi] = r.split('\n')[0].split(',').map(x => x.trim()); gpu = { nome, uso: +uso, vramUsata: us * 1048576, vram: tot * 1048576, gradi: +gradi }; } }
  return { cpu: cpu(), ram: m.MemTotal, ramUsata: m.MemTotal - m.MemAvailable, disco: d.blocks * d.bsize, discoLibero: d.bavail * d.bsize, gpu,
    modelli: (await caricati(cfg.provider.ollama)).map(x => ({ nome: x.name, byte: x.size, vram: x.size_vram })), gemini: cfg.provider.gemini.chiave ? usoMinuto() : null };
}
