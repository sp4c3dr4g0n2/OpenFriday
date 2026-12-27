// Di quale agente è il lavoro che si sta facendo adesso. Ogni agente ha la sua rete e ciò che ha imparato: chi legge o cambia quelle cose lo chiede qui.
import { AsyncLocalStorage } from 'node:async_hooks';
import { cfg } from './config.js';
const qui = new AsyncLocalStorage();
/** Fa `f` per conto di un agente, con tutto ciò che `f` avvia. */
export const per = (agente, f) => qui.run(agente || cfg.agente, f);
/** L'agente al lavoro; fuori da un lavoro, quello che hai scelto. */
export const chi = () => qui.getStore() || cfg.agente;
