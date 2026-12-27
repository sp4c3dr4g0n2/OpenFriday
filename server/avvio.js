// Da qui parte il motore. Prima le versioni riscritte prendono il posto di quelle del pacchetto, poi si accende il resto (partenza.js).
// È il paracadute: questa copia resta sul disco com'è, e se una modifica impedisce la partenza al giro dopo ne fa a meno.
import { sovrapponi, daCartella, accettate, caduto } from './rinnovo/sopra.js';
const prova = process.env.OPENFRIDAY_CAMBI, testi = prova === undefined ? accettate('motore') : daCartella(prova); sovrapponi(testi);
try { await import('./partenza.js'); } catch (e) { if (prova !== undefined || !testi.size || !caduto('motore', e)) throw e; console.error('Una modifica al codice impediva la partenza: rimessa la versione di prima.', e?.message); process.exit(75); }
