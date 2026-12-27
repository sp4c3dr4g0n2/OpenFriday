// Prove sul proprio codice: cercano un difetto e lo affidano al cantiere, che lo scrive e lo prova su una copia. Da qui non si cambia niente direttamente.
import { Tr } from '../lingua.js';
import { cfg } from '../config.js'; import * as battito from '../battito.js';
const passo = (tipo, stimolo, nome, che) => ({ tipo, nome, che, pesante: true, peso: 1.5, pronto: () => cfg.battito.evolvi !== 'mai' && (!battito.STIMOLI[stimolo].quando || !!battito.STIMOLI[stimolo].quando(cfg.agenti.find(a => a.id === cfg.agente))),
  async fa(io) { io.passo(battito.STIMOLI[stimolo].nome); const r = await battito.batti({ agente: cfg.agente, stimolo, chiesto: true }); return { esito: r?.extra?.idea ? 'tenuto' : 'niente', titolo: r?.titolo || nome, testo: r?.extra?.idea ? Tr('Ha chiesto una modifica: la scrive e la prova il cantiere.') : r?.testo || '' }; } });
export default [passo('codice', 'inventare', Tr('Rileggere il proprio codice'), Tr('legge un pezzo del programma e, se trova un difetto vero, ne chiede la correzione')), passo('riparare', 'riparare', Tr('Riparare un errore'), Tr('parte da uno strumento che ha sbagliato e chiede di correggerlo'))];
