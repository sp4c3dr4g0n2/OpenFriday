// (BASE PROVVISORIA) La scheda Craft: le app ArtCraft, i lavori recenti e i modelli da cui partire.
import { Tr } from './lingua.js'; import { h, cambia } from './dom.js';
export async function craft(v) { cambia(v, h('p.vuoto', {}, Tr('Craft'))); }
export const arriva = () => {};
