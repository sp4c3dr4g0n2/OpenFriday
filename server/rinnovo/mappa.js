// Che cosa di Friday si può riscrivere mentre è accesa. Le aree sono più d'una: a turno una è di guardia e resta com'è.
// Tutto il resto, fino a questa cartella, si riscrive lo stesso ma entra in uso alla ripartenza: sono pezzi che tengono aperti dati, porte e finestre.
import { Tr } from '../lingua.js'; import { elenca } from './sopra.js';
export const AREE = {
  ricerca: { nome: Tr('Ricerca'), che: Tr('ricerca sul web, lettura delle pagine, fonti e documenti'), moduli: ['strumenti/web.js', 'collegamenti.js', 'documenti.js', 'strumenti/libreria.js'] },
  pensiero: { nome: Tr('Pensiero'), che: Tr('come divide il lavoro, controlla i dati e compone la risposta'), moduli: ['cervello.js', 'controllo.js', 'confronto.js', 'nomi.js'] },
  esperienza: { nome: Tr('Esperienza'), che: Tr('skill, procedure e ciò che impara'), moduli: ['skill.js', 'skill-base.js', 'impara.js', 'procedure.js', 'occhi.js'] },
  apprendimento: { nome: Tr('Apprendimento'), che: Tr('le regole che ricava da ciò che le dici, le istruzioni che migliora, le abitudini che nota'), moduli: ['migliora.js', 'esperienza.js', 'abitudini.js'] },
  mani: { nome: Tr('Mani'), che: Tr('file, comandi, agenda, date e stato del PC'), moduli: ['strumenti/file.js', 'strumenti/base.js', 'strumenti/agenda.js', 'sistema.js', 'tempo.js', 'diagnosi.js'] },
  creazioni: { nome: Tr('Creazioni'), che: Tr('documenti, presentazioni, fogli e ologrammi'), moduli: ['markdown.js', 'crea/pagina.js', 'crea/word.js', 'crea/slide.js', 'crea/fogli.js', 'strumenti/crea.js', 'solidi.js', 'strumenti/ologrammi.js'] },
  esplora: { nome: Tr('Esplora'), che: Tr('che cosa prova da sola quando non la usi'), moduli: ['entropia/mappa.js', 'entropia/mondo.js', 'entropia/mente.js', 'craft/pratica.js'] },
};
export const MODULI = Object.values(AREE).flatMap(a => a.moduli);
const del = (f, x) => ({ ...x, get moduli() { return elenca().filter(m => !MODULI.includes(m) && f(m)); } });
/** Il resto di lei: non si cambia da accesa, ma si cambia. Il motore riparte da solo quando non la usi; l'interfaccia si ricarica; la finestra vale dalla prossima apertura. */
export const PROFONDE = {
  midollo: del(m => !/^(ui|desktop)\//.test(m), { nome: Tr('Midollo'), che: Tr('giro della chat, modelli, mappa, entropia, permessi, dati, telefono e questo stesso meccanismo') }),
  aspetto: del(m => m.startsWith('ui/'), { nome: Tr('Aspetto'), che: Tr('tutto ciò che vedi: finestra, pannelli, mappa e colori') }),
  guscio: del(m => m.startsWith('desktop/'), { nome: Tr('Guscio'), che: Tr('la finestra del programma, il vassoio e il navigatore') }),
};
export const caldo = m => MODULI.includes(m), esisteModulo = m => caldo(m) || elenca().includes(m), tutti = () => [...new Set([...MODULI, ...elenca()])];
export const areaDi = m => Object.keys(AREE).find(k => AREE[k].moduli.includes(m)) || (m.startsWith('ui/') ? 'aspetto' : m.startsWith('desktop/') ? 'guscio' : 'midollo');
/** Le prove da fare per prime: se la modifica è sbagliata lo si scopre in pochi secondi. Poi si fanno comunque tutte. */
export const PRIMA = {
  'strumenti/web.js': ['fonti'], 'collegamenti.js': ['fonti'], 'documenti.js': ['agenda', 'tenuta'], 'strumenti/libreria.js': ['ponte'], 'cervello.js': ['cervello', 'rete'], 'controllo.js': ['cervello', 'fonti'], 'confronto.js': ['cervello', 'comodita'], 'nomi.js': ['comodita'],
  'skill.js': ['skill', 'rete'], 'skill-base.js': ['skill'], 'impara.js': ['skill'], 'procedure.js': ['ponte'], 'occhi.js': ['occhi', 'schermi'], 'migliora.js': ['migliora'], 'esperienza.js': ['esperienza'], 'abitudini.js': ['abitudini'],
  'strumenti/file.js': ['motore', 'robustezza'], 'strumenti/base.js': ['motore'], 'strumenti/agenda.js': ['agenda'], 'sistema.js': ['motore'], 'tempo.js': ['agenda'], 'diagnosi.js': ['diagnosi'],
  'markdown.js': ['documenti'], 'crea/pagina.js': ['documenti'], 'crea/word.js': ['documenti'], 'crea/slide.js': ['documenti'], 'crea/fogli.js': ['documenti'], 'strumenti/crea.js': ['documenti'], 'solidi.js': ['ologrammi'], 'strumenti/ologrammi.js': ['ologrammi'],
  'entropia/mappa.js': ['entropia'], 'entropia/mondo.js': ['entropia'], 'entropia/mente.js': ['entropia', 'migliora'], 'craft/pratica.js': ['craft'],
};
/** Dopo un cambio: ciò che altri moduli avevano agganciato alla versione di prima passa a quella nuova. */
export const RIAGGANCIA = {
  async 'cervello.js'(m) { (await import('../rete.js')).parti(m.DOTI); },
  async 'skill.js'(m) { const r = await import('../rete.js'); Object.assign(m.legami, { di: r.skillDi, senza: r.senzaSkill }); },
  ...Object.fromEntries(AREE.esplora.moduli.map(f => [f, async (m, prima) => { const l = (await import('../entropia/esploratori.js')).default; if (!Array.isArray(l)) return; for (const x of prima?.default || []) if (!m.default.some(y => y.tipo === x.tipo)) { const i = l.findIndex(y => y.tipo === x.tipo); if (i >= 0) l.splice(i, 1); } for (const x of m.default) { const i = l.findIndex(y => y.tipo === x.tipo); if (i >= 0) l[i] = x; else l.push(x); } }])),
};
const vero = (x, che) => { if (!x) throw new Error(che); };
/** La visita: poche domande con risposta nota, fatte ai moduli vivi subito dopo il cambio. */
export const VISITE = {
  async ricerca() { const c = await import('../collegamenti.js'), w = await import('../strumenti/web.js'); vero(typeof c.collega === 'function' && c.elenca(new Map()) !== undefined, Tr('le fonti non si elencano')); vero(w.pertinenti(Tr('treno Torino Roma'), [[Tr('Treni Torino Roma'), 'https://a.it', '']]).length === 1, Tr('la ricerca scarta le pagine giuste')); vero(w.default.some(t => t.name === 'cerca_web'), Tr('manca la ricerca')); },
  async pensiero() { const k = await import('../controllo.js'), c = await import('../cervello.js'); vero(k.inventati('Costa 40 €.', 'costa 40 €', '').length === 0, Tr('il controllo dei dati sbaglia i conti')); vero(typeof c.apriPiano === 'function', Tr('il cervello non apre un piano')); },
  async esperienza() { const s = await import('../skill.js'); vero(Array.isArray(s.lista()), Tr('le skill non si leggono')); },
  async apprendimento() { const m = await import('../migliora.js'), e = await import('../esperienza.js'), a = await import('../abitudini.js'); vero(m.valida({ utile: false }) === null, Tr('le istruzioni nuove non si controllano')); vero(Array.isArray(e.stato().regole), Tr('le regole imparate non si leggono')); vero(a.centro([60, 70]).c === 65, Tr('le abitudini sbagliano l\'ora')); },
  async mani() { const f = await import('../strumenti/file.js'), s = await import('../sistema.js'); vero((await f.corri('true', [])).ok, Tr('i comandi non partono')); vero(await s.sistema(), Tr('lo stato del PC non si legge')); vero(f.default.some(t => t.name === 'scrivi_file'), Tr('mancano i file')); },
  async creazioni() { const m = await import('../markdown.js'), w = await import('../crea/word.js'), s = await import('../solidi.js'), c = await import('../strumenti/crea.js'), b = m.blocchi('# Uno\n\nDue'); vero(b.length === 2 && w.word(b, { titolo: 'Uno' }).length > 500, Tr('i documenti non si creano')); vero(Object.keys(s.FORME).length > 2, Tr('mancano le forme degli ologrammi')); vero(c.default.some(t => t.name === 'crea_documento'), Tr('manca lo strumento dei documenti')); },
  async esplora() { for (const f of AREE.esplora.moduli) { const l = (await import('../' + f)).default; vero(Array.isArray(l) && l.every(x => x.tipo && typeof x.fa === 'function'), Tr('un esploratore è incompleto')); } },
};
