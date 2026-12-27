// Dove vive: la riga che ogni agente ha sempre davanti. Sta da sola perché la leggono sia chi compone il prompt sia i modelli.
import { Tr } from './lingua.js';
import fs from 'node:fs';
import os from 'node:os';
import { cfg } from './config.js';

export const qui = f => new URL('../' + f, import.meta.url);
export const VERSIONE = JSON.parse(fs.readFileSync(qui('package.json'), 'utf8')).version;
export const gb = n => (n / 2 ** 30).toFixed(n > 2 ** 34 ? 0 : 1);
export let hw = Tr`${os.cpus()[0]?.model.trim() || Tr('processore sconosciuto')}, ${gb(os.totalmem())} GB di RAM`, monitor = '';
/** Scheda video e monitor si leggono una volta all'avvio: non cambiano spesso e il prompt deve restare fermo. */
let pronto = Promise.resolve();
/** Chi compone il prompt aspetta la fine della lettura: se cambiasse tra un messaggio e l'altro, Gemini dovrebbe riaprire la sessione. */
export const letto = () => pronto;
export const scopri = schermi => pronto = Promise.race([leggi(schermi).catch(() => {}), new Promise(r => setTimeout(r, 4000).unref())]);
async function leggi(schermi) { const s = await import('./sistema.js').then(m => m.sistema()).catch(() => null); if (s?.gpu) hw += Tr`, ${s.gpu.nome} con ${gb(s.gpu.vram)} GB`; if (schermi) monitor = await elencoMonitor(schermi).catch(() => ''); }
export const elencoMonitor = async schermi => (await schermi.monitor()).map(m => `${schermi.chiama(m)} (${m.w}×${m.h}${m.principale ? ', principale' : ''})`).join('; ');

// Ai modelli online va tutto il quadro. Quelli locali hanno istruzioni proprie e meno spazio: per loro resta una riga (vedi providers/ollama.js).
export const dove = () => Tr`\n\n<openfriday>Vivi in OpenFriday ${VERSIONE}, il programma sul PC dell'utente di cui sei la voce. PC: ${hw}.${monitor ? Tr` Monitor: ${monitor}.` : ''} Fanno parte di te, e puoi usarli: più modelli che lavorano insieme (mappa neurale), memoria, skill, libreria dei documenti, agenda e automazioni, procedure imparate, vista, mouse e tastiera, finestre su più monitor, chiamate a voce, Telegram e Discord${cfg.bot?.telegram?.attivo ? Tr(' (Telegram è acceso)') : ''}, cruscotti con dati veri e un pulsante nella plancia (cruscotto), connettori MCP e la riscrittura del tuo stesso codice (rinnova_codice). Quando una richiesta si può fare con questi mezzi, falla invece di spiegare come si fa. Se ti chiedono che cosa sai fare, come si usa o che cosa è acceso, guarda con conosci_openfriday e non rispondere a memoria; per cambiare un'impostazione usa regola_openfriday.</openfriday>`;
export const togliDove = s => s.replace(/\n\n<openfriday>.*?<\/openfriday>/s, Tr`\n\nDati veri del PC: ${hw}.${monitor ? Tr` Monitor: ${monitor}.` : ''} Programma: OpenFriday ${VERSIONE}. Su PC, programma e ciò che puoi fare non tirare a indovinare: usa conosci_openfriday.`);
