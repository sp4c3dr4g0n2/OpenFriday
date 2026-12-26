// Due strumenti per una ventina di app: uno trova il comando, l'altro lo usa.
import { Tr } from '../lingua.js';
import fs from 'node:fs'; import path from 'node:path'; import * as craft from '../craft.js'; import { conserva } from './file.js'; import { valuta, dentro, reale } from '../regole.js'; import { cfg } from '../config.js';
const S = d => ({ type: 'string', description: d }), passi = a => (Array.isArray(a.passi) ? a.passi : a.strumento ? [{ strumento: a.strumento, argomenti: a.argomenti }] : []), nome = a => craft.APP[(() => { try { return craft.quale(a.app); } catch { return ''; } })()]?.[0] || a.app;
export default [
  { name: 'craft_cerca', classe: 'lettura', get presente() { return craft.pronte().length > 0; }, get description() { return Tr`Le app Craft installate sul PC, per lavori creativi veri con livelli, oggetti e formati professionali: ${craft.pronte().map(id => `${id} (${craft.APP[id][1]})`).join('; ')}. Con la sola app dà la guida e gli strumenti; con cerca trova i comandi e i loro parametri. Chiamalo prima di craft_usa. Per un documento, un foglio o una presentazione semplici basta crea_documento.`; },
    parameters: { type: 'object', required: ['app'], properties: { app: S(Tr('Il nome dell\'app, es. photocraft')), cerca: S(Tr('Poche parole in inglese su ciò che serve: "gaussian blur", "add text", "export png"')) } },
    dice: (g, a) => a.cerca ? Tr`Cerca «${a.cerca}» in ${nome(a)}` : Tr`Apre ${nome(a)}`,
    esegui: ({ app, cerca }, g) => craft.cerca(craft.quale(app), cerca, g.conv || g.id) },
  { name: 'craft_usa', classe: 'scrittura', lento: true, get presente() { return craft.pronte().length > 0; }, description: Tr('Usa un\'app Craft: esegue uno o più passi in ordine e si ferma al primo che non riesce. Il documento resta aperto tra una chiamata e l\'altra di questa conversazione. Usa solo strumenti e parametri visti con craft_cerca. Salva nella cartella di lavoro, controlla il risultato con un\'anteprima e dillo solo quando il file esiste.'),
    classePer: (g, a) => passi(a).some(craft.scrive) ? 'scrittura' : 'lettura',
    parameters: { type: 'object', required: ['app', 'passi'], properties: { app: S(Tr('Il nome dell\'app')), passi: { type: 'array', maxItems: 25, items: { type: 'object', required: ['strumento'], properties: { strumento: S(Tr('Nome esatto dello strumento')), argomenti: S(Tr('Gli argomenti, come oggetto JSON scritto in una stringa: {"width":800,"height":600}')) } } } } },
    percorso: a => { try { return passi(a).filter(craft.scrive).flatMap(p => craft.percorsi(craft.argomenti(p.argomenti)))[0] || null; } catch { return null; } },
    dice: (g, a) => { const n = passi(a).length; return n === 1 ? Tr`${nome(a)}: ${String(passi(a)[0].strumento).replace(/_/g, ' ')}` : Tr`${nome(a)}: ${n} passi`; },
    async esegui(a, g) {
      const l = passi(a).slice(0, 25), app = craft.quale(a.app); if (!l.length) throw new Error(Tr('Serve almeno un passo')); let annulla;
      const r = await craft.usa(app, l, { conv: g.conv || g.id, segnale: g.segnale, prima: async f => { const v = valuta({ classe: 'scrittura', percorso: f }, g); if (v.chiedi) throw new Error(Tr`Lì non posso scrivere con le app Craft: ${v.motivo}`); if (fs.existsSync(f) && fs.statSync(f).isFile()) { const c = await conserva(f, g.conv); annulla ||= { tipo: 'copia', id: c.id }; } } });
      const fuori = r.file.filter(f => !dentro(f, reale(cfg.cartella)));
      const testo = r.righe.join('\n') + (r.restano ? Tr`\nI ${r.restano} passi dopo non sono stati eseguiti.` : '') + (r.file.length ? Tr`\nFile scritti: ${r.file.join(', ')}` : ''); if (r.rotto && l.length === 1) throw new Error(testo);
      return { testo, images: r.images, file: r.file.at(-1), nonFidato: r.altrui, ...(annulla && !fuori.length ? { annulla } : {}) };
    } },
];
