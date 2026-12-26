import { Tr } from '../lingua.js';
import * as ric from '../ricerca.js';
const S = d => ({ type: 'string', description: d });
export default [
  { name: 'ricerca_approfondita', classe: 'lettura', lento: true, description: Tr('Ricerca lunga sul web: divide il tema in domande, legge da 10 a 40 pagine, controlla ogni citazione e salva una relazione con le fonti. Usalo quando l\'utente chiede una ricerca approfondita, un dossier, un confronto ampio o una relazione. Per una domanda rapida usa cerca_web. Lavora per qualche minuto in sottofondo e il risultato arriva da solo nella chat.'), parameters: { type: 'object', properties: { domanda: S(Tr('Che cosa scoprire, completo di vincoli, luogo e periodo: chi cerca non vede la conversazione')), ampiezza: { type: 'string', enum: ['rapida', 'normale', 'profonda'], description: Tr('Di solito normale') } }, required: ['domanda'] },
    async esegui({ domanda, ampiezza }, g) {
      const d = { domanda, ampiezza, agente: g.agente, conv: g.conv, origine: g.origine };
      // Un compito programmato o una regione del cervello hanno bisogno del risultato, non di una promessa.
      if (!['app', 'voce', 'telegram', 'discord'].includes(g.origine) || g.padre) { const { ricerca, fine } = ric.avvia(d), via = () => ric.ferma(ricerca.id); g.segnale?.addEventListener('abort', via, { once: true }); const r = await fine; g.segnale?.removeEventListener('abort', via); if (r.stato !== 'fatta') throw new Error(r.errore || Tr('Ricerca fermata')); g.contamina?.(); return { testo: ric.testoFinale(r), file: r.percorso }; }
      const r = ric.avviaInChat(d); return Tr`Ricerca n. ${r.id} avviata: servono ${ric.AMPIEZZE[r.ampiezza].minuti}. Il risultato arriverà da solo in questa conversazione: dillo in una frase e non cercare altro adesso.`;
    } },
];
