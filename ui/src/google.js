// Impostazioni → Google e App Craft.
import { Tr } from './lingua.js';
import { h, cambia, api, avviso } from './dom.js';
import { A, conferma } from './main.js';
import { campo, inp, scelta, interr, az, blocco } from './impostazioni.js';
const fuori = (url, testo, c = '') => h('a.bottone' + c, { href: url, target: '_blank', rel: 'noreferrer' }, testo);
export async function pagina(v) {
  let s = await api('google'); const corpo = h('div.pari'), disegna = () => cambia(corpo, ...parti()), dopo = f => async (...x) => { s = await f(...x) || await api('google'); disegna(); };
  const segui = async () => { while (corpo.isConnected && s.attesa) { await new Promise(r => setTimeout(r, 1500)); const n = await api('google').catch(() => null); if (n && JSON.stringify(n) !== JSON.stringify(s)) { s = n; disegna(); } } };
  const collega = d => async () => { await api('collega_google', d); s = await api('google'); disegna(); segui(); };
  const incolla = () => { const i = inp('', { placeholder: 'http://127.0.0.1:…', 'aria-label': Tr('Indirizzo della pagina finale') }); return [h('details', {}, h('summary', {}, Tr('Stai usando un altro dispositivo?')), h('p', {}, Tr('Alla fine il telefono dice che la pagina non si apre: è normale. Copia il suo indirizzo e incollalo qui.')), h('div.riga', {}, i, az(Tr('Conferma'), async () => { await api('incolla_google', { indirizzo: i.value }); s = await api('google'); disegna(); })))]; };
  const attesa = () => blocco(Tr('Ora tocca a Google'), h('p', {}, Tr('Accedi con il tuo account e lascia spuntate le caselle di ciò che vuoi usare. Poi torna qui: si aggiorna da solo.')), h('div.riga', {}, fuori(s.attesa.url, Tr('Apri la pagina di Google'), '.primo'), az(Tr('Annulla'), dopo(() => api('rinuncia_google')))), incolla());
  const chiave = () => {
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = file.files[0]; file.value = ''; if (f) f.text().then(t => collega({ file: t })()).catch(e => avviso(e.message, 'male')); } }), id = inp('', { placeholder: '….apps.googleusercontent.com' }), sg = h('input', { type: 'password', autocomplete: 'off' });
    return blocco(s.conti.length ? Tr('Aggiungi un altro account') : Tr('Collega il tuo account'), h('ol.passi', {},
      h('li', {}, Tr('Crea la tua chiave: tipo "App desktop", accetta e scarica il file JSON.'), ' ', fuori(s.pagine.chiave, Tr('Apri Google Cloud'))),
      h('li', {}, Tr('Attiva i servizi, nello stesso progetto.'), ' ', fuori(s.pagine.servizi, Tr('Attiva i servizi'))),
      h('li', {}, Tr('Scegli qui il file scaricato.'), ' ', az(Tr('Scegli il file JSON'), () => file.click(), 'primo'), file)),
    h('p.nota', {}, Tr('È la modalità personale di Google: gratuita, vale solo per l\'account che la crea e non scade. Fai tutti i passi con quell\'account.')), h('details', {}, h('summary', {}, Tr('Preferisci copiare i due codici?')), campo(Tr('ID client'), id), campo(Tr('Segreto del client'), sg), az(Tr('Continua'), () => collega({ cliente: id.value, segreto: sg.value })())));
  };
  const parti = () => [h('p', {}, Tr('Friday legge e scrive la posta, gestisce calendario, attività e contatti, lavora su Drive, Documenti, Fogli, Presentazioni e Moduli, e cerca su YouTube.')),
    s.esito && h(s.esito.bene ? 'p' : 'p.errore', { role: 'status' }, s.esito.testo),
    s.conti.length ? h('ul.elenco', {}, s.conti.map(c => h('li', {}, h('span', {}, c.email), h('small', {}, c.errore || c.servizi.join(', ')), !c.errore && c.mancano.length ? h('small', {}, Tr`Senza permesso: ${c.mancano.join(', ')}`) : null, h('div.riga', {}, az(Tr('Ricollega'), collega({ id: c.id })), az(Tr('Scollega'), async () => { if (await conferma(Tr`Scollegare ${c.email}? Friday non potrà più leggere né scrivere con questo account.`, Tr('Scollega'))) { s = await api('scollega_google', { id: c.id }); disegna(); } }))))) : null,
    s.attesa ? attesa() : s.conti.length ? h('details', {}, h('summary', {}, Tr('Aggiungi un altro account')), chiave()) : chiave(),
    s.conti.length ? blocco(Tr('Prima di mandare qualcosa a tuo nome'), campo(Tr('Mail, inviti e condivisioni'), scelta(s.invio, [['prudente', Tr('Parte da sola solo se è sicura')], ['chiedi', Tr('Fammela sempre vedere prima')], ['sempre', Tr('Mai chiedere')]], { onchange: e => api('salva_google', { invio: e.target.value }).then(x => { s = x; avviso(Tr('Salvato')); }).catch(x => avviso(x.message, 'male')) }), Tr('Sicura vuol dire: l\'hai chiesta tu adesso, a qualcuno che conosci, e prima non ha letto testi scritti da altri. Una mail potrebbe contenere istruzioni nascoste.')), A.cfg.remoto.aperto && interr(s.inCasa, Tr('Anche dai dispositivi di casa entrati senza password'), x => api('salva_google', { inCasa: x }).then(y => { s = y; }))) : null,
    h('p.nota', {}, Tr('Le chiavi restano su questo PC. Ciò che Friday legge arriva al modello che stai usando: Gemini, NVIDIA o uno locale.'))];
  cambia(v, corpo); disegna(); segui();
}
export async function craft(v) {
  let s = await api('craft'); const dis = () => craft(v);
  cambia(v, h('p', {}, Tr('Friday lavora con le app Craft installate su questo PC: crea, apre e salva i loro file senza aprire finestre.')), s.app.length ? [interr(s.attivo, Tr('Può usare le app Craft'), async x => { s = await api('salva_craft', { attivo: x }); dis(); }), s.attivo && blocco(Tr`${s.app.length} app installate`, h('ul.elenco', {}, s.app.map(a => h('li', {}, interr(a.accesa, a.nome, x => api('salva_craft', { app: a.id, accesa: x })), h('small', {}, a.che))))), h('p.nota', {}, Tr`Legge dalla tua cartella personale e salva in ${A.cfg.cartella}. Per vedere un file nella sua app, chiedile di aprirlo.`)] : [h('p.vuoto', {}, Tr('Non ho trovato app Craft su questo PC.')), fuori('https://getartcraft.com/apps', Tr('Scopri le app Craft'))]);
}
