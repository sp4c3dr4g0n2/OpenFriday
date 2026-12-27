// Che cosa è cambiato, versione per versione, detto in parole d'uso: ogni voce dice come si prova. La leggono sia l'utente sia gli agenti.
import { Tr } from './lingua.js';
import { cfg, salva } from './config.js'; import { VERSIONE } from './dove.js';
/** prova: scrivi = una frase pronta nella chat; vista = una sezione; impostazioni = una pagina; apri = una finestra dell'interfaccia. */
export const NOVITA = [
  ['4.2.0', Tr('Ogni agente ha la sua rete'), [
    [Tr('Una rete per ogni agente'), Tr('Friday, Jarvis, Ultron e quelli che crei tu hanno ognuno la propria mappa: moduli, fili e ciò che imparano restano loro. Con un altro agente cambia tutta la mappa.'), { vista: 'entropia' }],
    [Tr('Si parte da quattro moduli'), Tr('Ragionamento, ricerca, codice e memoria. Il resto si aggiunge con l\'uso, quando lo chiedi, o quando Esplora trova qualcosa che serve. La rete di prima, in comune, è da parte: si riprende dalla scheda Entropia, pagina Mappa.'), { vista: 'entropia' }],
    [Tr('Torna alla base'), Tr('Un pulsante nella scheda Entropia riporta un agente, o tutti, ai quattro moduli di partenza. La rete di prima resta da parte e si riprende.'), { vista: 'entropia' }],
    [Tr('La mappa si legge'), Tr('Più grande e più luminosa, i fili si seguono con l\'occhio, e sotto ogni nome c\'è scritto che cosa fa. Gli strumenti compaiono quando li usa davvero.'), { vista: 'entropia' }],
  ]],
  ['4.1.0', Tr('Tiene il filo, e ciò che dice è vero'), [
    [Tr('Tiene il filo del discorso'), Tr('In una chat nuova "riprendi", "e l\'hai finito?" o "quello di prima" continuano ciò che vi siete detti poco fa, anche dalla plancia o a voce. "La cosa di cui parlavamo" la cerca nelle chat passate. Sopra il messaggio c\'è scritto da dove continua.'), { scrivi: Tr('Riprendi da dove eravamo') }],
    [Tr('Cruscotti'), Tr('Pagine con numeri, grafici, file, programmi e obiettivi, lette dai dati veri ogni volta che le guardi, con un pulsante nella plancia. Se un dato manca o sembra inventato, c\'è scritto.'), { scrivi: Tr('Fammi un cruscotto con ') }],
    [Tr('Facciamo il punto'), Tr('Che cosa aspetta te, a che punto sono i lavori, la giornata, il tempo e il PC, in poche righe. "Attività", nella plancia e in Agenda, mostra che cosa sta facendo adesso.'), { scrivi: Tr('Facciamo il punto') }],
    [Tr('Non dice "fatto" se non è fatto'), Tr('Se racconta di aver creato qualcosa senza aver usato nessuno strumento, il programma se ne accorge e glielo fa fare davvero. Un obiettivo con dati simulati non risulta raggiunto.'), { vista: 'agenda' }],
    [Tr('La voce parte dalla prima frase'), Tr('Nei protocolli non aspetta più che l\'audio sia pronto tutto. Se vuoi, dice anche le risposte alle chat scritte mentre arrivano.'), { impostazioni: 'chiamate' }],
  ]],
  ['4.0.1', Tr('Al telefono parla fino in fondo'), [
    [Tr('I testi lunghi si sentono interi'), Tr('Un racconto, una spiegazione o un conteggio non si fermano più dopo venti secondi: li legge un motore a parte, un pezzo dopo l\'altro. Se parli si ferma, risponde e poi riprende da lì.'), { scrivi: Tr('Chiamami e raccontami ') }],
    [Tr('Se taci non ti lascia nel silenzio'), Tr('Continua ciò che stava dicendo, oppure chiede se vuoi altro. E se dal telefono non arriva la tua voce, te lo dice.'), { impostazioni: 'chiamate' }],
  ]],
  ['4.0.0', Tr('Mappa neurale ed entropia'), [
    [Tr('La mappa neurale'), Tr('Prende il posto della Brain Mode: una mappa piatta che parte da Friday, un pallino per ogni cosa che sa fare. Trascina da un pallino all\'altro per collegare, premi un filo per toglierlo o bloccarlo. La cambia anche lui.'), { vista: 'entropia' }],
    [Tr('Il lavoro si divide davvero'), Tr('Con la mappa neurale sempre attiva ogni richiesta che lo merita si divide fra i moduli prima della risposta. Friday mette insieme i risultati.'), { scrivi: Tr('Confronta tre strade per ') }],
    [Tr('Espandi'), Tr('Dopo 45 secondi senza domande riceve una spinta leggera: un modulo nuovo si presenta a un altro a caso, due pezzi vicini si uniscono, uno inutile se ne va. Appena scrivi si toglie di mezzo.'), { vista: 'entropia' }],
    [Tr('Entropia avanzata'), Tr('Diciassette tipi di prova, più quelli che inventi tu o inventa lui. E l\'entropia dentro l\'entropia: le regole mutano da sole e restano solo se rendono di più.'), { vista: 'entropia' }],
    [Tr('Moduli nuovi'), Tr('Parti del cervello create da te, da Friday o dal caso. Si chiamano per nome: "chiedilo a Prisma".'), { scrivi: Tr('Crea un modulo che ') }],
    [Tr('Può riscrivere tutto di sé'), Tr('Anche il motore, l\'interfaccia e la finestra. Ogni modifica passa le prove su una copia; se poi dà errori torna da sola la versione di prima. Quelle che toccano permessi, chiavi e protezioni aspettano sempre il tuo sì.'), { impostazioni: 'rinnovo' }],
    [Tr('Al telefono butti giù tu'), Tr('Con Linphone la chiamata non si chiude più da sola dopo venti secondi. Finisce quando la chiudi tu.'), { impostazioni: 'chiamate' }],
    [Tr('Ferma tutto, riparti'), Tr('Due parole in chat, a voce o su Telegram: si ferma ogni cosa che parte da sola, finché non dici di ripartire.'), { vista: 'entropia' }],
  ]],
  ['3.27.0', Tr('Google e le app Craft'), [
    [Tr('Tutta la suite Google'), Tr('Gmail, Calendar, Drive, Documenti, Fogli, Presentazioni, Moduli, Tasks, Contatti e YouTube. La chiave la crei tu in tre passi. Prima di mandare una mail te la fa vedere, se non è sicura di poterlo fare da sola.'), { impostazioni: 'google' }],
    [Tr('Le app Craft'), Tr('PhotoCraft, VectorCraft, FilmCraft, GridCraft e le altre app di ArtCraft: Friday trova quelle installate e ci lavora senza aprire finestre.'), { impostazioni: 'craft' }],
    [Tr('Il briefing guarda anche lì'), Tr('Con Google collegato, mattina e sera dicono gli impegni del calendario e la posta da leggere.'), { impostazioni: 'briefing' }],
  ]],
  ['3.26.0', Tr('Si collega anche da fuori casa'), [
    [Tr('Linphone dal telefono'), Tr('Scrivi /telefono al bot di Telegram: ti guida e apre il modulo lì dentro. Se la Mini App è spenta, chiede se accenderla.'), { impostazioni: 'chiamate' }],
    [Tr('Chiamate senza limiti'), Tr('Puoi togliere il tetto al giorno e le ore di silenzio, dalle impostazioni o a parole.'), { scrivi: Tr('Togli le ore di silenzio alle chiamate') }],
  ]],
  ['3.25.0', Tr('Ti chiama davvero'), [
    [Tr('Squilla il telefono vero'), Tr('Con un\'app VoIP come Linphone, gratuita, Friday ti chiama su qualsiasi rete, anche a schermo bloccato e senza Tailscale. Puoi chiamarla anche tu. Servono due account: la pagina ti guida.'), { impostazioni: 'chiamate' }],
    [Tr('Chiama di sua iniziativa'), Tr('Solo quando serve: una tua decisione, un problema del PC, un promemoria mentre sei via, un lavoro lungo finito. Al massimo tre volte al giorno, mai nelle ore di silenzio. Se una chiamata non serviva, dille "per questo non chiamarmi".'), { impostazioni: 'chiamate' }],
    [Tr('OpenFriday dentro Telegram'), Tr('Una versione leggera che si apre nella chat col bot, da qualsiasi rete: chat, consensi, telecomando del PC, agenda e voce. È spenta finché non la accendi, ed entra solo chi è autorizzato nel bot.'), { impostazioni: 'bot' }],
    [Tr('La pausa funziona anche con Firefox'), Tr('"Metti in pausa" e il protocollo Lavagna pulita si fermavano con un errore se la musica veniva da Firefox. Adesso fermano tutti i lettori che stanno suonando.'), { scrivi: Tr('Metti in pausa la musica') }],
  ]],
  ['3.24.1', Tr('Correzioni'), [
    [Tr('Niente risposte vuote'), Tr('A volte scriveva "Ecco il quadro completo" e sotto non c\'era niente: adesso se ne accorge e scrive ciò che aveva annunciato.'), null],
  ]],
  ['3.24.0', Tr('Impara da te'), [
    [Tr('Le tue correzioni restano'), Tr('Quando dici che una cosa non andava, o come la vuoi da ora in poi, ne ricava una regola e la segue nelle chat dopo, anche a voce e su Telegram. Sotto la risposta vedi che cosa ha imparato; con la mappa neurale le regole si cambiano, si tolgono o si scrivono.'), { impostazioni: 'cervello' }],
    [Tr('Ricontrolla prima di risponderti'), Tr('Se scrive un programma lo prova. Se la risposta contiene conti o dati presi dai file, il critico rifà il lavoro e li confronta: molti errori si correggono prima che tu li legga.'), null],
    [Tr('Divide solo quando serve'), Tr('Domande brevi, conti e file da leggere li fa in un colpo solo; il cervello si apre per le ricerche e i lavori lunghi. Un programma e i suoi test li fa la stessa parte.'), null],
    [Tr('Lavori lunghi fino in fondo'), Tr('Dopo quattro correzioni allo stesso file si fermava, convinta di girare a vuoto: adesso continua finché il lavoro è finito.'), null],
    [Tr('Le schermate arrivano'), Tr('"Mandami uno screenshot" adesso ti consegna l\'immagine, una per monitor, in chat e su Telegram. E se dal telefono chiedi l\'indirizzo della dashboard ricevi quello che si apre da lì.'), { scrivi: Tr('Mandami uno screenshot di ogni monitor') }],
    [Tr('Modifiche in fila'), Tr('Più richieste di cambiare il suo codice si mettono in fila invece di essere rifiutate, e dopo un aggiornamento le modifiche che avevi accettato tornano da sole.'), { impostazioni: 'rinnovo' }],
  ]],
  ['3.23.0', Tr('Il nome giusto: Friday'), [
    [Tr('Friday e OpenFriday'), Tr('Il nome era scritto con la y: adesso è Friday ovunque, anche nelle cartelle. Chat, memoria, impostazioni e copie di sicurezza sono passate da sole.'), null],
    [Tr('Friday o venerdì?'), Tr('In inglese "Friday" è anche il giorno: "Friday, wake me up at 8" parla con l\'agente, "Friday at 8 wake me up" è venerdì.'), null],
  ]],
  ['3.22.0', Tr('In inglese e su Windows'), [
    [Tr('Due lingue'), Tr('Scritte, risposte e comandi a voce sono anche in inglese. Una nuova installazione parte in inglese; la tua resta com\'era. Si cambia in Impostazioni → Aspetto.'), { impostazioni: 'aspetto' }],
    [Tr('Anche per Windows'), Tr('OpenFriday ora si installa su Windows 10 e 11, con finestre, mouse, tastiera e scorciatoie. Lì i comandi si scrivono in PowerShell e non può riscrivere il proprio codice.'), null],
  ]],
  ['3.21.3', 'Companion', [
    [Tr('Il nucleo sul desktop'), Tr('Il companion è lo stesso nucleo di questa finestra, in piccolo: stessi anelli, stesse bobine, e quando lavora in più parti lo stesso cervello. Un clic apre il popup, trascinandolo lo sposti.'), { impostazioni: 'popup' }],
    [Tr('Via gli avatar'), Tr('Tolti dal desktop, dalla plancia e dalle impostazioni, con la scorciatoia Ctrl+Alt+A. I protocolli che li usavano adesso mostrano il companion.'), { impostazioni: 'popup' }],
  ]],
  ['3.20.2', Tr('Scheda video libera'), [
    [Tr('I modelli sul PC si chiudono da soli'), Tr('Dopo 15 minuti senza richieste liberano la scheda video. Per ogni modello puoi scegliere un tempo diverso.'), { impostazioni: 'modelli' }],
  ]],
  ['3.20.1', Tr('Correzioni'), [
    [Tr('Risposte intere e verificate'), Tr('Una frase interrotta da una ricerca non perde più l\'inizio, e il modello sul PC non risponde su fatti recenti senza aver cercato.'), { scrivi: Tr('Chi ha vinto l\'ultimo Pallone d\'Oro?') }],
  ]],
  ['3.20.0', Tr('Liste'), [
    [Tr('La lista della spesa'), Tr('Dilla come viene, da chat, voce o Telegram, e spuntala dal telefono. "Ho preso il latte" lo toglie da ciò che manca.'), { scrivi: Tr('Aggiungi latte e uova alla lista della spesa') }],
  ]],
  ['3.19.0', Tr('Abitudini e timer'), [
    [Tr('Timer veri'), Tr('Partono all\'istante e suonano al secondo, col conto alla rovescia sotto il nucleo. Poi: "quanto manca?", "aggiungi 5 minuti", "annullalo".'), { scrivi: Tr('Mettimi un timer di 10 minuti per la pasta') }],
    [Tr('Lo faccio io?'), Tr('Se chiedi la stessa cosa per tre giorni alla stessa ora, ti propongo di farla da solo. Niente parte senza il tuo sì.'), { scrivi: Tr('Hai notato qualche mia abitudine da automatizzare?') }],
    [Tr('Che ore sono a Tokyo?'), Tr('Le ore nel mondo le calcola il programma: esatte e subito.'), { scrivi: Tr('Che ore sono a Tokyo?') }],
  ]],
  ['3.18.0', Tr('Diagnostica'), [
    [Tr('Perché il PC è lento?'), Tr('Premi CPU, RAM o VRAM in alto, o chiedilo: vedi chi li sta usando e che cosa non va, servizi fermi compresi.'), { scrivi: Tr('Fai una diagnostica del PC') }],
    [Tr('Che cosa occupa il disco'), Tr('Le cartelle più pesanti e che cosa c\'è dentro. Misura soltanto: non cancella niente.'), { scrivi: Tr('Che cosa occupa il disco?') }],
  ]],
  ['3.17.0', Tr('Bentornato'), [
    [Tr('Che cosa è successo'), Tr('Quando torni al PC dopo un\'assenza un avviso ti dice che cosa è successo intanto. Anche a voce, se vuoi.'), { impostazioni: 'briefing' }],
    [Tr('Quando torno al PC ricordami…'), Tr('Scrivilo così, con la cosa da ricordare: te lo dice appena ti rimetti davanti allo schermo.'), { scrivi: Tr('Quando torno al PC ricordami di ') }],
  ]],
  ['3.16.0', Tr('A portata di mano'), [
    [Tr('Passami Jarvis'), Tr('In chiamata, chiedi di parlare con un altro agente: chi parla saluta e la linea passa a lui, in una chat sua. Sa di che cosa stavate parlando.'), null],
    [Tr('Da KRunner'), Tr('Alt+Spazio, il nome di un agente e la domanda. Funziona anche con i protocolli. È spento finché non lo accendi.'), { impostazioni: 'popup' }],
  ]],
  ['3.15.0', Tr('Testo selezionato'), [
    [Tr('Selezioni, premi, fatto'), Tr('Seleziona un testo in qualsiasi programma e premi Ctrl+Alt+S: lo spiega, traduce, corregge o riassume. "Sostituisci il testo" lo rimette dov\'era.'), { impostazioni: 'popup' }],
    [Tr('Briefing più concreto'), Tr('Dice quali file, le feste, le date vicine che gli hai raccontato e che cosa è cambiato in OpenFriday. I racconti del diario non passano più per fatti.'), { impostazioni: 'briefing' }],
  ]],
  ['3.14.0', Tr('Mani ferme'), [
    [Tr('Il microfono lo accendi solo tu'), Tr('Se un agente pensa che gli serva l\'ascolto continuo, prima compare la domanda. Anche con l\'autonomia piena.'), null],
    [Tr('"Che canzone è?"'), Tr('Titolo e artista di quello che suona nel PC, browser compreso, senza ascoltare niente. E "leggimelo ad alta voce" lo dice dalle casse.'), { scrivi: Tr('Che canzone è questa?') }],
    [Tr('Temperatura e contesto a parole'), Tr('"Metti la temperatura del modello locale a 0.4": vale per il modello che stai usando, e "rimetti i valori originali" torna indietro.'), { impostazioni: 'modelli' }],
    [Tr('Anche il modello piccolo fa le cose'), Tr('Quando un modello del PC dice "lo faccio" e non lo fa, il programma gli fa compilare la richiesta e l\'azione parte davvero.'), null],
  ]],
  ['3.13.0', 'A parole', [
    [Tr('Ordini che succedono sempre'), Tr('"Passa a Jarvis", "chiamami Capo", "metti l\'interfaccia verde", "anzi, spostalo alle 16", "smontalo": partono subito, senza passare da un modello.'), { scrivi: Tr('Metti l\'interfaccia viola') }],
    [Tr('Agenti nuovi a parole'), Tr('"Crea un agente che si chiama Iris, esperta di cucina": nome, carattere, voce e colori li prepara lui, e si ritoccano nelle impostazioni.'), { scrivi: Tr('Crea un agente che si chiama Iris, esperta di cucina') }],
    [Tr('I conti con le date'), Tr('"Che giorno è fra 45 giorni?", "quanto manca a Pasqua?": li fa il programma, quindi sono giusti anche con il modello più piccolo.'), { scrivi: Tr('Quanti giorni mancano a Pasqua?') }],
  ]],
  ['3.12.0', Tr('Novità'), [
    [Tr('Questa pagina'), Tr('Dopo ogni aggiornamento trovi qui che cosa è cambiato, con un pulsante per provarlo. Puoi anche chiedere "cosa c\'è di nuovo?".'), null],
    [Tr('Quello che dico di aver fatto'), Tr('Se un agente dice "salvato" o "fatto" senza aver usato lo strumento giusto, se ne accorge il programma e glielo fa rifare. A voce ora vedo davvero le immagini di schermo e siti: prima potevo inventarle.'), null]]],
  ['3.11.0', Tr('Ologrammi'), [
    [Tr('Oggetti in 3D a parole'), Tr('Descrivi un oggetto e lo hai davanti: lo giri, lo smonti, lo tagli in sezione, lo correggi parlando e lo salvi per la stampante 3D.'), { scrivi: Tr('Progettami in 3D un portapenne con due scomparti') }]]],
  ['3.10.0', Tr('Verbale'), [
    [Tr('Verbali di riunioni e video'), Tr('Trascrive sul PC mentre si parla e alla fine riassume punti, decisioni e cose da fare. L\'audio non si salva.'), { vista: 'ascolto' }]]],
  ['3.9.0', Tr('Protocolli'), [
    [Tr('Una parola, tante azioni'), Tr('Volume, programmi, finestre e frasi che partono insieme: "protocollo concentrazione". Te ne crei altri a parole.'), { scrivi: Tr('Crea un protocollo serata che ') }]]],
  ['3.8.0', Tr('Collaudo'), [
    [Tr('Prova guidata'), Tr('Due o tre minuti per controllare insieme microfono, casse, Telegram, permessi e telefono. Conviene cominciare da qui.'), { impostazioni: 'collaudo' }]]],
  ['3.7.0', Tr('Documenti veri'), [
    ['Word, PDF, Excel, PowerPoint', Tr('Crea documenti già impaginati, con l\'anteprima delle pagine, e legge quelli che gli dai.'), { scrivi: Tr('Fammi un PDF con ') }]]],
  ['3.6.0', Tr('Obiettivi'), [
    [Tr('Lavori lunghi da solo'), Tr('Gli dai una meta e lui ci lavora a tappe, anche di notte. Si ferma a chiedere solo quando serve.'), { vista: 'agenda' }]]],
  ['3.5.0', Tr('Navigatore'), [
    [Tr('Usa i siti al posto tuo'), Tr('Apre pagine, compila e clicca in un browser suo. Password e carte non le scrive mai, e prima di comprare o inviare chiede.'), { scrivi: Tr('Apri il sito ') }]]],
  ['3.4.0', Tr('Memoria'), [
    [Tr('Ricordi in ordine'), Tr('Di notte unisce i doppioni e toglie ciò che è superato. Tutto si vede e si annulla.'), { impostazioni: 'memoria' }]]],
  ['3.3.0', Tr('Ricerca approfondita'), [
    [Tr('Un dossier con le fonti'), Tr('Per le domande grosse: legge molte pagine, le confronta e scrive una relazione con i collegamenti.'), { apri: 'ricerca' }]]],
  ['3.2.0', Tr('Sentinelle'), [
    [Tr('Tiene d\'occhio pagine e PC'), Tr('"Avvisami quando il prezzo scende sotto 300", "se il disco è quasi pieno dimmelo".'), { vista: 'automazioni' }]]],
  ['2.13.0', Tr('La plancia'), [
    [Tr('Tre monitor, una dashboard'), Tr('Il PC a sinistra, il ponte al centro, la giornata a destra. Ctrl+Alt+P per aprirla, Esc per chiuderla.'), { apri: 'plancia' }]]],
  ['2.12.0', Tr('Battito e briefing'), [
    [Tr('Gli agenti hanno momenti liberi'), Tr('Ogni tanto scrivono, cercano, si migliorano. Lo raccontano nel diario, e le piccole correzioni provate entrano da sole.'), { vista: 'diario' }],
    [Tr('Il briefing su Telegram'), Tr('Alle 8:30 e alle 22:00. Puoi aggiungere la tua città e gli argomenti delle notizie.'), { impostazioni: 'briefing' }]]],
  ['2.11.0', Tr('Sempre in ascolto'), [
    [Tr('Gli ultimi secondi, a richiesta'), Tr('Tiene in memoria l\'ultimo minuto e lo butta se nessuno lo chiama. "Friday, clippa", "traduci", "cosa sta dicendo?". Lo accendi tu: è spento.'), { vista: 'ascolto' }]]],
  ['2.10.0', Tr('Caratteri'), [
    [Tr('Friday, Jarvis e Ultron più veri'), Tr('Tre modi di parlare e di ragionare diversi. E per i modelli sul PC scegli tu contesto, temperatura e il resto.'), { impostazioni: 'agenti' }]]],
];
const n = v => String(v || '0').split('.').reduce((s, x) => s * 1000 + (+x || 0), 0);
/** Chi installa oggi per la prima volta non ha "novità": per lui è tutto nuovo, e a presentarsi ci pensa l'inizio. */
export const nuove = (da = cfg.novitaViste) => NOVITA.filter(([v]) => n(v) > n(da) && n(v) <= n(VERSIONE));
export const stato = () => ({ versione: VERSIONE, viste: cfg.novitaViste || null, lista: NOVITA.filter(([v]) => n(v) <= n(VERSIONE)).map(([v, titolo, voci]) => ({ v, titolo, nuova: n(v) > n(cfg.novitaViste), voci: voci.map(([nome, testo, prova]) => ({ nome, testo, prova })) })) });
export function segna() { if (cfg.novitaViste !== VERSIONE) { cfg.novitaViste = VERSIONE; salva(); } return true; }
export const racconto = () => Tr`OpenFriday è alla versione ${VERSIONE}. Novità, dalla più recente:\n${NOVITA.filter(([v]) => n(v) <= n(VERSIONE)).slice(0, 14).map(([v, , voci]) => voci.map(([nome, testo]) => `- ${nome} (${v}): ${testo}`).join('\n')).join('\n')}\nSe l'utente chiede che cosa c'è di nuovo, scegli le tre o quattro più utili per lui e proponigli di provarne una. L'elenco intero è in Ctrl+K → Novità.`;
