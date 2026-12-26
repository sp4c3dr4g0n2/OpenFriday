import { Tr } from '../lingua.js';
export default [
  { name: 'rinnova_codice', classe: 'scrittura', percorso: () => null, description: Tr('Cambia il programma di OpenFryday stesso (il tuo codice) quando l\'utente chiede di correggere o migliorare come funzioni. Lavora in background: scrive la modifica, la prova e la mostra all\'utente, che decide se usarla.'), parameters: { type: 'object', properties: { richiesta: { type: 'string', description: Tr('Che cosa deve cambiare, com\'è adesso e come dovrebbe essere') } }, required: ['richiesta'] },
    async esegui({ richiesta }, g) { const { chiedi } = await import('../rinnovo/cantiere.js'); chiedi({ richiesta, conv: g.conv }); return Tr('Ho cominciato a scrivere la modifica. Quando sarà provata comparirà un avviso: si legge e si decide in Impostazioni → Si rinnova. Dillo all\'utente e non aspettare.'); } },
];
