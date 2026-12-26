// Che cosa di Friday si può riscrivere mentre è accesa. Quattro aree: a turno una è di guardia e resta com'è.
// Tutto ciò che non è in elenco è il nucleo fisso: permessi, chiavi, dati, accesso, rete, giro della chat e questa cartella.
import { Tr } from '../lingua.js';
export const AREE = {
  ricerca: { nome: Tr('Ricerca'), che: Tr('ricerca sul web, lettura delle pagine, fonti e documenti'), moduli: ['strumenti/web.js', 'collegamenti.js', 'documenti.js', 'strumenti/libreria.js'] },
  pensiero: { nome: Tr('Pensiero'), che: Tr('come divide il lavoro, controlla i dati e compone la risposta'), moduli: ['cervello.js', 'controllo.js', 'confronto.js', 'nomi.js'] },
  esperienza: { nome: Tr('Esperienza'), che: Tr('skill, procedure e ciò che impara'), moduli: ['skill.js', 'skill-base.js', 'impara.js', 'procedure.js', 'occhi.js'] },
  mani: { nome: Tr('Mani'), che: Tr('file, comandi, agenda, date e stato del PC'), moduli: ['strumenti/file.js', 'strumenti/base.js', 'strumenti/agenda.js', 'sistema.js', 'tempo.js'] },
};
export const MODULI = Object.values(AREE).flatMap(a => a.moduli);
export const areaDi = m => Object.keys(AREE).find(k => AREE[k].moduli.includes(m));
/** Le prove da fare per prime: se la modifica è sbagliata lo si scopre in pochi secondi. Poi si fanno comunque tutte. */
export const PRIMA = {
  'strumenti/web.js': ['fonti'], 'collegamenti.js': ['fonti'], 'documenti.js': ['agenda', 'tenuta'], 'strumenti/libreria.js': ['ponte'], 'cervello.js': ['cervello'], 'controllo.js': ['cervello', 'fonti'], 'confronto.js': ['cervello', 'comodita'], 'nomi.js': ['comodita'],
  'skill.js': ['skill'], 'skill-base.js': ['skill'], 'impara.js': ['skill'], 'procedure.js': ['ponte'], 'occhi.js': ['occhi', 'schermi'], 'strumenti/file.js': ['motore', 'robustezza'], 'strumenti/base.js': ['motore'], 'strumenti/agenda.js': ['agenda'], 'sistema.js': ['motore'], 'tempo.js': ['agenda'],
};
const vero = (x, che) => { if (!x) throw new Error(che); };
/** La visita: poche domande con risposta nota, fatte ai moduli vivi subito dopo il cambio. */
export const VISITE = {
  async ricerca() { const c = await import('../collegamenti.js'), w = await import('../strumenti/web.js'); vero(typeof c.collega === 'function' && c.elenca(new Map()) !== undefined, Tr('le fonti non si elencano')); vero(w.pertinenti(Tr('treno Torino Roma'), [[Tr('Treni Torino Roma'), 'https://a.it', '']]).length === 1, Tr('la ricerca scarta le pagine giuste')); vero(w.default.some(t => t.name === 'cerca_web'), Tr('manca la ricerca')); },
  async pensiero() { const k = await import('../controllo.js'), c = await import('../cervello.js'); vero(k.inventati('Costa 40 €.', 'costa 40 €', '').length === 0, Tr('il controllo dei dati sbaglia i conti')); vero(typeof c.apriPiano === 'function', Tr('il cervello non apre un piano')); },
  async esperienza() { const s = await import('../skill.js'); vero(Array.isArray(s.lista()), Tr('le skill non si leggono')); },
  async mani() { const f = await import('../strumenti/file.js'), s = await import('../sistema.js'); vero((await f.corri('true', [])).ok, Tr('i comandi non partono')); vero(await s.sistema(), Tr('lo stato del PC non si legge')); vero(f.default.some(t => t.name === 'scrivi_file'), Tr('mancano i file')); },
};
