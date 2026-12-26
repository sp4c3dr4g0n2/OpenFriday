import { Tr } from '../lingua.js';
import * as lib from '../libreria.js';
const S = d => ({ type: 'string', description: d });
export default [
  { name: 'cerca_libreria', classe: 'lettura', nonFidato: true, description: Tr('Cerca nei documenti personali dell\'utente (contratti, manuali, appunti, fatture, file dei progetti). Usalo quando la risposta può stare nei suoi documenti. Cita ogni affermazione con il codice tra quadre, per esempio [L12].'),
    parameters: { type: 'object', properties: { domanda: S(Tr('Parole importanti e sinonimi, per esempio: scadenza rinnovo disdetta contratto affitto')), cartella: S(Tr('Solo se l\'utente ha nominato una cartella precisa. Altrimenti non metterla')) }, required: ['domanda'] },
    esegui({ domanda, cartella }, g) { const r = lib.riassunto(), l = lib.cerca(domanda, { cartella }); if (!l.length) return r.documenti ? Tr('Niente nei documenti su questo. Prova con altre parole.') : Tr('La libreria è vuota: l\'utente può aggiungere cartelle dalla scheda Libreria.'); g.cita?.(l); return { testo: l.map(x => `[L${x.id}] ${x.nome}, ${x.luogo} (${x.percorso})\n${x.testo}`).join('\n\n'), nota: Tr`${l.fuori ? Tr`Nella cartella "${cartella}" non c'era nulla: questi brani vengono da tutta la libreria. ` : ''}Accanto a ogni affermazione scrivi il codice del suo brano: il primo, per esempio, è [L${l[0].id}].` }; } },
];
