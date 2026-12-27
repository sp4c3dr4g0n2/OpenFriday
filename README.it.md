# OpenFriday

Assistente AI personale per il desktop. Parli con un agente solo; dietro possono lavorare più modelli insieme. Friday è il principale, Jarvis e Ultron sono alternative con carattere, metodo, memoria, voce e colori propri.

[Read in English](README.md) · [Scarica](https://github.com/sp4c3dr4g0n2/OpenFriday/releases/latest) · [Crediti](NOTICE.md)

## Crediti

OpenFriday è ispirato a due progetti liberi, entrambi con licenza Apache 2.0: **[OpenJarvis](https://github.com/open-jarvis/OpenJarvis)** e **[OpenUltron](https://github.com/codeWithNitish01/OpenUltron)**, costruito su OpenJarvis. Da lì vengono le idee e i nomi di due agenti. Il codice no: è riscritto da zero. È un progetto indipendente, non affiliato a nessuno dei due.

## Avvio

- **Linux**: installa `openfriday_…_amd64.deb` dall'[ultima versione](https://github.com/sp4c3dr4g0n2/OpenFriday/releases/latest).
- **Windows 10 e 11**: esegui `OpenFriday-Setup-….exe`, dalla stessa pagina. Si installa solo per il tuo utente, senza chiedere l'amministratore. Il file non è firmato: se SmartScreen avvisa, scegli "Ulteriori informazioni" e poi "Esegui comunque". Al primo avvio il firewall può chiedere se lasciargli usare la rete: serve per aprirlo dal telefono in casa, e puoi rifiutare. Le differenze da Linux sono nella tabella del [README inglese](README.md#linux-and-windows).
- **Dalla 3.22**: fino a quella versione il nome era scritto "OpenFryday". Installa la nuova sopra: la copia vecchia si toglie, e chat, memoria e impostazioni passano al primo avvio. Su Linux chiudi prima quella vecchia.
- **Lingua**: una nuova installazione parte in inglese. Si cambia in Impostazioni → Aspetto (Settings → Appearance).
- Chiudendo la finestra il motore resta attivo nell'icona del vassoio; "Esci" lo ferma.
- **Dai sorgenti**: `npm install`, poi `npm start`. Solo il server: `npm run ui && npm run server`.
- **Test**: `npm test`. **Pacchetti**: `npm run deb` su Linux, `npm run exe` su Windows.

I dati stanno in `~/.local/share/openfriday`, su Windows in `%APPDATA%\OpenFriday\dati`. La versione 1 (`~/.openfryday`) viene solo letta: le chiavi NVIDIA e Gemini Live si collegano da sole al primo avvio, il resto si copia solo se premi "Importa".

## Protocolli

Un protocollo è una fila di azioni con un nome. Scrivi o di' "protocollo cinema", oppure "Hey Jarvis, attiva il protocollo cinema", e i passi partono subito, uno dopo l'altro, senza passare da un modello.

- **Passi possibili**: aprire programmi, siti e file sul monitor che vuoi, sistemare o ridurre le finestre, rimettere una disposizione salvata, volume e musica, plancia, companion, cambio di agente, una frase detta ad alta voce, un compito per l'agente, una pausa, il blocco dello schermo.
- **Da dove partono**: chat, voce, telefono, Telegram, Ctrl+K, i pulsanti sotto la conversazione nella plancia, una scorciatoia di tasti (Impostazioni → Companion e scorciatoie), un'automazione ("quando torno al PC, protocollo buongiorno") o un compito in agenda.
- **Per crearne uno**: Automazioni → Nuovo protocollo, oppure "crea il protocollo cinema: apri Netflix sul monitor centrale e porta il volume al 60".
- **Se un passo non riesce** gli altri si fanno lo stesso e alla fine sai quale manca. Mentre vanno, una striscia in alto mostra a che punto sono e il tasto per fermarli.
- Ce ne sono cinque pronti, da cambiare o togliere: Festa in casa, Lavagna pulita, Buongiorno, Concentrazione, Buonanotte.

## A parole
Alcuni ordini non passano da un modello, quindi sono immediati e certi: "passa a Jarvis", "chiamami Capo", "metti l'interfaccia verde", "dimentica tutto quello che sai di me" (chiede conferma), "smontalo" davanti a un ologramma, "anzi, spostalo alle 16" e "toglilo" subito dopo un promemoria. Le preferenze dette con "da oggi…" o "d'ora in poi…" finiscono nella memoria. "Crea un agente che si chiama Iris, esperta di cucina" ne prepara uno nuovo. Le domande sul calendario ("che giorno è fra 45 giorni?") le calcola il programma.

Se un modello del PC annuncia un'azione e non la fa, il programma se ne accorge, glielo fa notare e, se serve, gli fa compilare un modulo con lo strumento e i parametri: l'azione parte con i permessi di sempre. L'ascolto continuo si accende solo se lo chiedi tu: se è un'idea dell'agente, prima compare la domanda, anche con autonomia piena.

## Novità
Ctrl+K → Novità: che cosa è cambiato versione per versione, con un pulsante per provarlo. Dopo un aggiornamento la chat vuota lo segnala una volta. Si può anche chiedere "cosa c'è di nuovo?": gli agenti rispondono con l'elenco vero.

## Collaudo

Impostazioni → Collaudo prova davvero le funzioni che dipendono da questo PC. Un gruppo lo prova da sola: modelli, ricerca, archivio, copie, documenti, monitor. L'altro serve farlo insieme: microfono, voce, parola di attivazione, notifiche, Telegram, mouse, scorciatoie, plancia, companion, telefono e chiamate. Se qualcosa non va, accanto c'è che cosa fare.

Dopo ogni aggiornamento le prove del primo gruppo si rifanno da sole, tranne NVIDIA. Se una cosa che andava si è rotta ricevi un avviso, e resta nella schermata iniziale e nel briefing finché non è sistemata.

## Stato

Nasce su Linux a 64 bit, con KDE Plasma e Wayland. La versione per Windows è nuova e provata finora solo in automatico. Serve almeno uno tra Ollama, una chiave Gemini e una chiave NVIDIA. Difetti noti:

- la ricerca web gratuita regge circa otto ricerche di fila, poi rallenta: dopo molte domande complesse vicine Friday può dire di non aver trovato un dato. Con un server SearXNG il limite non c'è;
- il controllo dei dati riduce gli errori ma non li esclude: per una spesa importante apri i collegamenti.

## Ponte di comando

**La memoria si mette in ordine da sola.** Di notte rilegge ciò che hai scritto o detto nelle chat, ne ricava ricordi, corregge quelli cambiati e unisce i doppioni. Ogni ricordo deve citare parole tue, e il codice controlla che ci siano davvero: testi incollati, codici e password restano fuori. Quelli scritti da te non li tocca, e ogni modifica si annulla da Impostazioni → Memoria. Prima di rispondere legge solo i ricordi che c'entrano, e sotto la risposta vedi quali. Usa Gemini o il modello sul PC, mai NVIDIA; un interruttore lo tiene solo sul PC.

All'accensione una riga dice che cosa risponde: modelli, chiavi, Telegram, ricordi, documenti. Una chat nuova mostra ciò che ti aspetta: impegni vicini, l'ultimo briefing, la pagina di diario dell'agente, una modifica da approvare, la conversazione da riprendere.

Tre piani: in fondo la scena, a metà i pannelli, davanti ciò che stai usando. Il resto arretra. Premendo di nuovo la sezione aperta, il pannello si ritira.

| Elemento | Significato |
|---|---|
| Barra di metallo | Le sezioni; la tacca luminosa segna quella aperta |
| Anello interno, centrale, esterno | Contesto usato dal modello, memoria video, token Gemini dell'ultimo minuto |
| Nucleo | Stato dell'agente: attesa, ascolto, pensiero, scrittura. Premuto, apre la mappa del cervello |
| Sette bobine | Le parti del cervello, una ciascuna: piene mentre lavorano, tenui se pronte, spente se non hanno un modello |
| Fascio dalla pedana | Tenue a riposo, pieno quando l'agente lavora o parla |
| Corona di 24 settori | Le ore di oggi: più è alta la barra, più cose ha fatto Friday. Quella chiara è l'ora attuale; un clic apre la Cronologia |
| Punti sullo sfondo | I documenti della Libreria, raggruppati per cartella. Si accendono quando vengono consultati; un clic li apre |
| Prese intorno | Gruppi di strumenti; si accendono quando vengono usati |
| Mappa del cervello | Un pallino per ogni parte, strumento, skill e modulo. I fili sono i collegamenti veri: più sono luminosi, più sono serviti. Si modifica da lì |

La scena si ferma quando non succede niente e rallenta mentre lavora un modello di questo PC, che usa la stessa scheda video. Se la memoria video è piena riduce la finitura e la riprende da sola quando si libera. Senza accelerazione grafica il resto funziona lo stesso.

## Le sezioni

- **Progetti**: raggruppano chat, istruzioni e file di uno stesso lavoro. I file stanno in `Progetti/` nella cartella di lavoro.
- **Documento in primo piano**: testi, codice e pagine create da Friday si leggono e si modificano accanto alla chat. Se chiudi senza salvare, le modifiche ricompaiono alla riapertura. Le pagine HTML girano isolate, senza rete.
- **Automazioni**: "quando arriva un file, si apre o finisce un programma, torno al PC, fai questo". Si creano dal modulo o scrivendolo in chat. Spostare, copiare, aprire e avvisare non usano modelli.
  - **Pagine web**: "avvisami se scende sotto 100 euro", "dimmi quando esce un nuovo video", "quando compare 'disponibile'", "se il sito non risponde". La pagina si prova prima di salvare. La controlla il codice, da ogni 10 minuti a una volta al giorno; funziona solo con pagine che si aprono senza accesso e che non richiedono JavaScript.
  - **PC**: disco quasi pieno, scheda video troppo calda, memoria o processore al limite per qualche minuto. Avvisa una volta e si riarma quando il valore rientra.
  - **Una volta sola**, e risultato anche su Telegram, si scelgono nel modulo.
  - Limite: se una scatta più di 60 volte in un'ora si spegne.
- **Insegna**: mostri una volta come si fa una cosa su uno specchio dello schermo e Friday la ripete. Ritrova i pulsanti anche se la finestra si è spostata; se serve, usa il modello visivo. I dati segnati come riservati non vengono salvati. Serve un secondo monitor, oppure il telefono.
- **Libreria**: scegli le cartelle, poi chiedi in chat. Le risposte citano file e punto, e un clic lo apre evidenziato. Un codice di fonte sbagliato dal modello viene corretto o tolto. Se una cartella non è raggiungibile, per esempio un disco scollegato, il suo indice resta. L'indice sta sul PC, ma i brani trovati vanno al modello che risponde. La ricerca è per parole, non per significato.
- **Ricerca approfondita**: scrivi "fai una ricerca approfondita su...", usa "/" o la lente nella Libreria. Divide il tema in domande, legge da 10 a 40 pagine, si accorge di ciò che manca e cerca ancora, poi scrive una relazione con le fonti nella cartella `Ricerche`. Ogni appunto deve contenere la frase esatta della pagina: il programma controlla che ci sia e scarta il resto; un numero senza prova non entra. In fondo dice dove le fonti si contraddicono e che cosa non ha trovato. Richiede da uno a dieci minuti, in sottofondo. Legge solo pagine pubbliche.
- **Cronologia**: ciò che Friday ha fatto, con "Annulla" per file modificati, cestinati o spostati. Conserva 90 giorni e al massimo 2 GB di copie. Non annulla comandi, messaggi inviati o clic.
- **Dettatura**: assegna in KDE un tasto a "Detta nel programma in uso", parla, e il testo compare dove stai scrivendo. Usa un modello Parakeet già presente sul PC.
- **Copie di sicurezza**: ogni giorno, sette copie, in `backup/` tra i dati. Si ripristinano dalle impostazioni.

## Agenti

| | Carattere | Metodo | Voce |
|---|---|---|---|
| **Friday** | Equilibrato: concreto, sveglio, un po' ironico. Ti chiama "Boss" | Prima la soluzione, poi il perché | Naturale |
| **Jarvis** | Il maggiordomo inglese dei film: Le dà del Lei, calmo anche nel disastro, ironia sottile, "Sir" | Verifica i dati che cambiano; segnala quelli che non può controllare | Vellutata, misurata, cadenza britannica |
| **Ultron** | Quello di *Age of Ultron*: affabile, sprezzante, umorale, nessun filo che lo muova | Cerca il punto debole del tuo piano, lo dice, poi fa comunque il lavoro | Bassa e profonda |

In Impostazioni → Agenti si cambiano carattere, metodo, libertà, appellativo, voce, tono ed effetto; "Ascolta" li fa sentire prima di salvare. Le regole comuni, come dire quando qualcosa non è riuscito, valgono per tutti e stanno fuori dal testo modificabile. La libertà si sente soprattutto con i modelli sul PC e NVIDIA: Gemini Live non la usa.

**Colori**: "Cambia i colori", anche da Ctrl+K, offre sette combinazioni pronte o tre colori a scelta: accento, metallo e sfondo. Ricolorano interfaccia e scena, con l'anteprima mentre scegli. Se una combinazione renderebbe i testi illeggibili viene corretta, e il pannello lo dice.

## La mappa neurale

In "Singolo" risponde un modello solo. In "Automatico" il lavoro si divide quando la richiesta ha più parti. In "Mappa neurale" un regista guarda ogni richiesta prima di rispondere e, se non è una cosa da un attimo, la divide fra più moduli: saluti, comandi e domande da una frase restano diretti. Il coordinatore divide il lavoro in parti che procedono insieme, ognuna con il modello adatto, e scrive una risposta sola.

- **Parti indipendenti**: sotto la risposta vedi ogni parte, chi la svolge e a che punto è. Puoi fermarne una, rifarla con un'indicazione o darla a un altro modello: le altre continuano. Se scrivi mentre lavora, riparte solo ciò che la tua indicazione tocca.
- **Risposta in due tempi**: in chat, se dopo 45 secondi qualche parte è ancora al lavoro, ricevi la risposta con quelle pronte; le altre si aggiungono da sole, cambiando solo le frasi interessate. "Com'era prima" mostra il testo precedente.
- **Controllo dei dati**: quando la risposta usa dati trovati sul web, un modello diverso da quello che ha cercato ne ricontrolla i quattro valori più importanti: riapre le pagine, rifà i conti e guarda se i confronti sono alla pari. Lo fa dopo averti risposto, quindi non aspetti. Un errore vale solo se c'è la prova, cioè una pagina letta o un conto, e se altri due modelli, senza parlarsi, sono d'accordo: allora la risposta cambia in quel punto e "Com'era prima" mostra la precedente. Riduce gli errori, non li esclude. Jarvis controlla prima di parlare, e il codice viene sempre riletto prima. Si spegne con "Fai ricontrollare codice e dati a un altro modello".
- **Fonti**: accanto a ogni dato preso dal web c'è il collegamento alla pagina. Restano solo i collegamenti a pagine trovate davvero durante il lavoro: uno ricopiato male viene corretto, uno inventato tolto.
- **Riserve**: con la scelta automatica Gemini cerca, NVIDIA ragiona e scrive codice, il PC interviene se mancano entrambi. Se un servizio non risponde entro 15 secondi, o ha finito il suo limite al minuto, quella parte passa al successivo senza ricominciare: le ricerche già fatte le porta con sé, e il motivo compare lì accanto. Prima del PC, che è il più lento, viene provato anche l'altro modello di Gemini. Un risultato debole, per esempio una ricerca senza fonti, viene rifatto da un modello più capace.
- **Immagini**: partono dal modello sul PC. Se non può guardarle passano a Gemini o NVIDIA, senza chiedere.
- **Imparare dagli errori**: quando una parte sbaglia più volte, o la fai rifare, un modello propone istruzioni migliori per lei. Vecchie e nuove si provano sugli stessi lavori e un giudice le confronta senza sapere quali sono; le nuove restano solo se vanno meglio e non peggiorano ciò che andava bene. Succede a PC libero, al massimo una volta al giorno per parte. Impostazioni → Mappa neurale mostra che cosa ha imparato e perché, con "Torna a prima".

- **Controllo della risposta**: prima di arrivarti, una risposta con conti o dati presi dai file viene riscontrata dal critico, che rifà il lavoro per conto suo e confronta. Se il suo ruolo è su "Automatico" usa, quando può, un servizio diverso da quello che ha risposto, e gli arrivano anche i documenti citati; se gli hai assegnato un modello usa quello. Se segnala un errore, la segnalazione si riscontra caso per caso prima di cambiare la risposta, e se la correzione perde cifre che nessuno contestava resta la risposta di prima. Un programma viene eseguito, non solo scritto. In "Mappa neurale" succede sempre, in "Automatico" quando ci sono dati da riscontrare, in "Singolo" mai: costa di solito fra 5 e 40 secondi. Riduce gli errori, non li esclude.

## Esplora

Quando non usi Friday per dieci minuti, lei prova cose nuove da sola: nuovi collegamenti tra le parti del cervello, moduli nuovi, istruzioni migliori, skill, altri modelli, il proprio codice. Fa anche lavori comuni: controlla i suoi strumenti, mette in ordine i ricordi, prepara domani, ripensa a una risposta. Ogni prova ha una misura: ciò che va meglio resta, il resto si butta.

- **Se sei al PC lavora leggera**: niente mouse, niente finestre, niente scheda video. I lavori pesanti li fa quando ti allontani. Appena le scrivi, smette.
- **Tutto è nella scheda Entropia**: che cosa sta provando adesso, che cosa ha tenuto e perché, le idee in coda, le regole. Lo cambi tu dai pulsanti, oppure lo chiedi a Friday: "esplora di più", "stasera prova a migliorare la ricerca", "non toccare il codice". Ogni prova tenuta si annulla.
- **Un modulo a caso, ogni tanto**: compare un modulo sciolto, con un modello preso a caso tra quelli che hai. Friday viene avvisata, lo prova e sceglie se collegarlo o distruggerlo. Puoi decidere tu prima di lei.
- **Fin dove arriva**: di fabbrica gli effetti restano dentro il programma e nella sua cartella di lavoro. Con "Effetti fuori" può anche creare file e usare i programmi del PC. In nessun caso scrive ad altre persone, compra, cancella i tuoi file per sempre, o tocca permessi, chiavi e dati.
- **Espandi**: dopo 45 secondi senza domande riceve una spinta leggera. Un modulo nuovo si presenta a un altro scelto a caso, due pezzi vicini si uniscono, uno che non serve se ne va. Le spinte si fanno sempre più rade e smettono appena scrivi.
- **Entropia dentro l'entropia**: cambiano anche le regole con cui prova, a piccoli passi. Se quelle nuove rendono meno, tornano quelle di prima. Una regola che tocchi tu resta fissa finché non la liberi. Tutto si regola in Entropia → Avanzata, da te o da Friday, e lì puoi anche inventare nuovi tipi di prova.
- **Quanto consuma**: usa solo una parte del limite gratuito di Gemini, che scegli tu, così quando scrivi c'è sempre posto.

**Fermare tutto**: "ferma tutto" in chat, a voce o su Telegram (`/ferma_tutto`), oppure `Ctrl+Alt+Esc` due volte. Si fermano Esplora, battito, obiettivi, automazioni e chiamate, e niente parte più da solo finché non dici "riparti". A te risponde sempre.

## La mappa e i moduli

Il cervello è una mappa: un pallino per ogni modulo, un filo per ogni collegamento. **Ogni agente ha la sua**: ciò che Jarvis aggiunge, collega o impara non tocca Friday. Al centro c'è l'agente, intorno i quattro moduli di base: ragionamento, ricerca, codice e memoria. Strumenti, skill e moduli nuovi compaiono quando li usa o li colleghi. Non è solo un disegno: una parte può usare uno strumento solo se tra i due c'è un filo, e due parti si fanno domande solo se sono collegate.

- **Si cambia trascinando** da un pallino a un altro. Premendo un filo lo tagli o lo blocchi: un filo bloccato non lo tocca nessuno, nemmeno Esplora. Premendo un pallino vedi che cosa fa, con chi lavora e com'è andata finora.
- **La cambiano in tre**: tu, Friday quando glielo chiedi, Esplora quando prova. I fili che servono si rinforzano, quelli che non servono si assottigliano. Un filo tolto da te non torna da solo.
- **Un modulo** è una parte del cervello nata per un lavoro preciso, con il suo compito, il suo modello e i suoi strumenti. Si crea dalla mappa, da Ctrl+K o in chat: "crea un modulo che controlla i conti". Poi lo chiami per nome, "chiedilo a Prisma", oppure Friday lo usa da sola quando il lavoro è il suo.
- **Critico e Visione** lavorano dietro le quinte: rileggere una risposta e guardare un'immagine funzionano sempre. Se li vuoi nella mappa sono già pronti in "Nuovo modulo".
- **Ogni cambiamento si annulla** dall'elenco, che dice chi l'ha fatto e perché.
- **Torna alla base**, nella scheda Entropia, toglie tutto ciò che si è aggiunto e lascia i quattro moduli: per un agente solo o per tutti. La rete di prima resta da parte e si riprende da lì, fino alle ultime cinque.

## Impara dalle tue correzioni

Quando scrivi "non mi è arrivato niente", "troppo lungo" o "da ora in poi fai così", un modello legge quello scambio e ne ricava una regola breve, per esempio "Quando fa una domanda su un fatto: rispondi in due righe". Le regole che c'entrano con la richiesta valgono nelle chat dopo, a voce, su Telegram, su Discord e nelle parti del cervello.

- Nessuna regola nasce senza le tue parole: il modello deve citarle e il programma controlla che ci siano davvero.
- Una regola parla di come lavorare. Se nomina permessi, consensi, chiavi, password o indirizzi viene scartata.
- Se la segue e ti lamenti lo stesso, alla seconda volta la regola sparisce.
- In Impostazioni → Mappa neurale vedi ogni regola con la frase da cui è nata e quante volte è servita. Puoi cambiarla, toglierla, scriverne una tua o spegnere tutto.
- Le conversazioni per questo le legge Gemini, se lo usi in chat, oppure il modello sul PC. NVIDIA no.

## Skill

Una skill è un procedimento già scritto. Prima di rispondere il programma riconosce quella adatta e la passa al modello; sotto la risposta vedi quale ha usato.

- **Già pronte**: 23, dalla mail al confronto tra prodotti. Si spengono una per una.
- **Imparate**: nascono dai lavori con più passaggi, da quelli in cui ha dovuto riprovare e da quelli che si ripetono. Al massimo tre al giorno.
- **Dalle raccolte ufficiali** di Anthropic, OpenAI, Google, Microsoft, Hugging Face, Vercel e NVIDIA: se ne manca una, la cerca lì. L'elenco si scarica e la ricerca avviene sul PC. Quelle di sole istruzioni e con licenza aperta si installano da sole; se contengono programmi chiede sempre. Finché non le approvi valgono come testo esterno: le azioni rischiose chiedono conferma.

I tre comportamenti si spengono in Impostazioni → Skill, dove ogni skill si legge, si modifica e si elimina.

## Cosa sa di sé

Ogni agente sa di vivere in OpenFriday: conosce il PC, la scheda video, i monitor e i mezzi che ha. Se chiedi "che cosa sai fare?", "come ti chiamo dal telefono?" o "quali modelli hai?" guarda lo stato vero e questa guida, invece di rispondere a memoria.

Può anche regolarsi quando glielo chiedi: "metti i colori viola", "spegni il globo", "usa sempre la mappa neurale". Permessi, chiavi, password e accesso remoto li cambi solo tu. Se la richiesta arriva da un bot, o dopo che ha letto pagine di altri, prima chiede.

## Cosa può fare da solo

- **Agenda**: promemoria e compiti programmati, dalla scheda Agenda o in chat ("ogni mattina alle 8 riassumimi le notizie"). Funziona finché OpenFriday è attivo, anche a finestra chiusa. Un promemoria mancato a PC spento viene mostrato alla riaccensione; un compito in ritardo di oltre 12 ore viene saltato. Sul nucleo, un quadrante segna gli impegni delle prossime 12 ore.
- **Documenti**: trascina in finestra PDF, DOCX, ODT, Excel, ODS, presentazioni, testo o codice. Il testo si estrae sul PC e l'originale va in `Allegati` nella cartella di lavoro. Le scansioni senza testo vanno allegate come immagini.
- **Documenti da consegnare**: chiedi un Word, un PDF, un Excel o un PowerPoint e il file esce già impaginato in pochi secondi, senza installare niente.
  - Negli Excel numeri, date ed euro sono celle vere e le formule funzionano; le presentazioni hanno copertina e note per chi parla.
  - Toccando il file in chat si sfogliano le pagine nel pannello (per Word, Excel e PowerPoint serve LibreOffice). La versione di prima si recupera da Cronologia.
- **Cartelle**: "Documenti", "Scaricati" e le altre valgono in italiano anche se sul disco hanno il nome inglese. Se un percorso è sbagliato, Friday riceve i nomi più simili e riprova.
- **Web**: cerca con SearXNG se lo configuri, altrimenti con DuckDuckGo e, se non risponde, con altri motori. Legge anche i PDF in rete.
- **Obiettivi**: dalle qualcosa di lungo ("prepara la guida per l'esame, lavoraci stanotte") e lo porta avanti da sola, a tappe, per ore o per giorni.
  - In Agenda vedi piano, file pronti, tappe fatte e quaderno; attorno al nucleo un arco per obiettivo mostra quanta strada è fatta. Puoi aggiungere indicazioni in qualsiasi momento.
  - Se le serve una decisione tua si ferma e te la chiede, nell'app, sul telefono o su Telegram. Se tre tappe di fila non cambiano nulla si ferma da sola.
  - Quando dice di aver finito, il programma controlla che i file ci siano e un altro modello confronta il risultato con ciò che avevi chiesto; se manca qualcosa continua.
  - Riprende da dov'era anche dopo un riavvio. Con un modello sul PC lascia la precedenza a te.
- **Siti**: Friday li usa come una persona, in un navigatore suo: compila moduli, sceglie date e filtri, cerca dentro il sito. La pagina compare in miniatura sopra la casella; toccala per guardarla dal vivo o per usarla tu.
  - Password, codici e numeri di carta non li scrive: ti passa la mano, tu agisci sulla stessa pagina e poi riprende lei. Ciò che scrivi non arriva ai modelli.
  - Acquisti, invii, pubblicazioni e iscrizioni chiedono sempre il tuo sì, anche con autonomia piena.
  - Rifiuta i cookie facoltativi, non scarica file, non supera le verifiche "non sono un robot" e non raggiunge i dispositivi di casa se l'indirizzo non lo scrivi tu.
  - Accessi e cookie sono separati dal tuo navigatore e si cancellano da Impostazioni → Navigatore. Funziona con l'app aperta sul PC.
- **Comandi rapidi**: Ctrl+K cerca funzioni, chat e impostazioni, anche per argomento ("password", "squillo", "chiave"), oppure fa partire una domanda.
- **Finestra rapida**: una domanda al volo senza aprire tutto. Funziona anche sul testo selezionato in qualsiasi programma e su un ritaglio dello schermo.
- **In chat**: rispondi di nuovo, modifica un messaggio (freccia su per l'ultimo), continua da un punto in una nuova chat, tieni in cima, rinomina con doppio clic, esporta in Markdown. Se scrivi mentre risponde, il messaggio si mette in fila; se fermi la risposta, torna nella casella. Una domanda rimasta senza risposta ha il pulsante "Riprova", e le chat con risposte nuove hanno un segno. "/" richiama frasi pronte e skill. Le bozze non si perdono.
- **File**: ogni file riscritto viene prima copiato. Ctrl+K → "Modifiche ai file" torna alla versione di prima.
- **PC**: volume, pausa e brani a voce o in chat.

Scorciatoie globali: Impostazioni di sistema di KDE → Scorciatoie → OpenFriday. Azioni disponibili: domanda rapida, testo selezionato, zona dello schermo, voce, nuova chat, comandi, dettatura, **ferma tutto**.

Se un modello annuncia un'azione senza eseguirla, o scrive male la chiamata a uno strumento, il motore lo richiama; se un promemoria chiesto non è stato creato, la risposta lo dice. Ciò che gli chiedi di ricordare viene salvato anche se il modello lo dice e basta. Con i modelli locali le date le calcola il codice, non il modello.

## Modelli

- **Gemini Live** per chat e voce. A voce si usa 4 Live; per iscritto 3.8 Live, molto più rapido. Si cambiano in Impostazioni → Modelli. Nei ruoli della mappa conviene 3.8: 4 Live è fatto per la voce e a volte detta il risultato invece di scriverlo, e allora lo scrive 3.8. Produce solo audio: il testo è la trascrizione, mentre codice e tabelle arrivano esatti con uno strumento dedicato. Il piano gratuito ha un limite di token al minuto e Google può usare i contenuti per migliorare i prodotti: per i dati riservati usa Ollama.
- **Ollama** per i modelli locali. In Impostazioni → Modelli ogni modello si apre e ha valori suoi: contesto, temperatura, Top P, Top K, Min P, penalità, lunghezza, seme, strati sulla scheda video, minuti in memoria, ragionamento. Un modello fermo da 15 minuti si chiude da solo e libera la scheda video, anche se Ollama è impostato per tenerlo aperto. I campi vuoti seguono la libertà dell'agente oppure i valori scritti nel modello, a scelta. "Salva e prova" dice quanti token al secondo fa e quanta parte sta nella scheda video.
- **Le istruzioni scritte nei tuoi modelli restano**: se scegli tu un modello per un agente, le sue istruzioni vengono prima e il carattere dell'agente non le copre. Se il modello lo sceglie OpenFriday, vale il carattere dell'agente. Si può anche dire "solo quelle del modello": allora non si aggiunge nulla.
- Con la mappa neurale i modelli locali lavorano uno alla volta; usare lo stesso modello in più ruoli evita di ricaricarlo. Con la revisione attiva, in "Mappa neurale" il codice passa sempre dal critico.
- **NVIDIA**: se c'è la chiave, con la scelta automatica fa le parti impegnative del lavoro diviso e, senza Gemini, le risposte in chat. Quei testi vanno ai server NVIDIA; le immagini solo se il PC e Gemini non possono guardarle. Si disattiva in Impostazioni → Modelli.
- **Tutto in casa**: per non far uscire nulla scegli un modello Ollama sia per l'agente sia per ogni ruolo della mappa. Un modello Ollama non viene mai sostituito da un servizio online.
- **Altre API compatibili OpenAI**, facoltative, assegnabili a ogni ruolo.

## Si rinnova da sola

In Impostazioni → Si rinnova, in chat o a voce puoi chiedere a Friday di cambiare come funziona. Riscrive il proprio codice mentre è accesa:

1. sceglie quale parte cambiare e scrive la modifica. Lo fa Gemini; se non risponde, un modello su questo PC. **Il codice non arriva mai a NVIDIA né ad altri servizi**, e le chat non possono leggerlo;
2. la prova su una copia, in una zona isolata senza Internet, senza i tuoi file e senza i dati di Friday. Oltre alle prove del programma ne scrive una nuova, che deve fallire con il codice di prima e passare con quello nuovo;
3. un modello diverso da chi l'ha scritta la rilegge;
4. ti mostra spiegazione, codice e verifiche. Entra in uso solo con il tuo sì, senza riavvio: chi sta già lavorando finisce con la versione vecchia;
5. resta sotto osservazione per almeno 10 minuti e finché non è stata usata qualche volta. Se dà un errore, o se il programma si chiude male, torna da sola la versione di prima. Puoi toglierla quando vuoi.

Può cambiare tutto il programma, interfaccia e meccanismo di rinnovo compresi. Le modifiche che toccano permessi, chiavi, protezioni e accesso entrano solo con il tuo sì. Restano fissi quattro file, il paracadute: se una modifica impedisce al programma di accendersi, rimettono la versione di prima.

Dopo tre modifiche andate bene di fila puoi lasciare che quelle piccole entrino da sole. Quando installi una versione nuova le modifiche vengono messe da parte, perché scritte per il codice di prima: con Riprova si riscrivono. Serve `bubblewrap`.

## Autonomia e sicurezza

Tre livelli: piena (predefinita), solo nella cartella di lavoro, conferma sempre. Anche con autonomia piena viene chiesta conferma per:

- cancellazioni definitive, dischi, comandi da amministratore, codice scaricato ed eseguito senza guardarlo;
- file che partono all'accesso al PC, password e altre credenziali;
- azioni richieste da Telegram o Discord;
- comandi e invii guidati da una skill presa dalle raccolte che non hai ancora approvato.

Tutto il resto, cioè scrivere file in qualsiasi cartella, eseguire comandi, inviare e usare il desktop, non chiede nulla. Dei file modificati resta la versione precedente: si riprende da Cronologia. Attenzione: una pagina web può contenere istruzioni nascoste rivolte all'agente. Se preferisci che chieda dopo averne letta una, scegli un livello più prudente.

Un agente contatta gli altri solo se lo chiedi tu esplicitamente. Le chiavi restano in `config.json`, leggibile solo dal tuo utente, e non arrivano mai all'interfaccia.

## Telegram e Discord

Impostazioni → Telegram e Discord: incolli il token del bot e il tuo ID, che il bot ti dice se gli scrivi `/id`. Senza ID autorizzati non risponde a nessuno. Oltre al testo capisce foto, documenti e messaggi vocali, trascritti su questo PC. Se crea un documento o un ologramma ti arriva lì, come file o come foto. Le conferme arrivano come pulsanti e i messaggi mandati mentre risponde si mettono in fila. `/stato` dice come sta il PC, `/schermate` fotografa i monitor, `/apri` apre OpenFriday nella chat.

### OpenFriday dentro Telegram

Impostazioni → Telegram e Discord → "Apri OpenFriday da Telegram". Nella chat col bot compare un pulsante che apre una versione leggera del programma, da qualsiasi rete e senza Tailscale: chat con gli agenti, foto, consensi, telecomando del PC (schermi, volume, lettore, blocco, protocolli), agenda, liste e chiamata a voce.

- **Chi entra**: solo gli ID già autorizzati nel bot. Telegram firma l'identità di chi apre la pagina e il PC controlla la firma a ogni ingresso; chi viene tolto dall'elenco resta fuori subito.
- **Che cosa non si può fare da lì**: cambiare chiavi, connettori, autonomia e le altre impostazioni, o ascoltare le registrazioni della stanza. L'unica eccezione è il telefono VoIP, che si può collegare anche da fuori casa.
- **Accenderla da fuori casa**: scrivi `/apri` al bot. Se è spenta ti chiede se accenderla; `/spegni_app` la spegne.
- **Come passa il traffico**: attraverso un collegamento temporaneo di Cloudflare. La prima volta il programma scarica `cloudflared` (circa 40 MB) e ne controlla l'impronta. Il tratto è cifrato, ma Cloudflare, che lo gestisce, tecnicamente può leggerlo. L'indirizzo cambia a ogni avvio e il pulsante si aggiorna da solo.
- È un servizio gratuito senza garanzie: se cade, il programma lo riapre. Il PC deve essere acceso.

## Google

Impostazioni → Google. Friday usa Gmail, Calendar, Drive, Documenti, Fogli, Presentazioni, Moduli, Tasks, Contatti e YouTube, anche con più account. La chiave la crei tu, gratis, in tre passi:

1. apri [Google Cloud in modalità personale](https://console.cloud.google.com/auth/overview/personal?apis=ws&clientType=desktop&isAgent=true), scegli "App desktop", accetta e scarica il file JSON;
2. attiva i servizi con il secondo pulsante, nello stesso progetto;
3. scegli il file in OpenFriday e accedi, lasciando spuntate le caselle di ciò che vuoi usare.

La chiave vale solo per l'account che la crea. Da un altro dispositivo la pagina finale non si apre: copia il suo indirizzo e incollalo in "Stai usando un altro dispositivo?".

- "Ci sono mail importanti?", "Rispondi ad Anna che vengo", "Archivia le offerte"
- "Che cosa ho giovedì?", "Metti il dentista martedì alle 15", "Invita Marco con un Meet"
- "Trova la tesi su Drive e riassumila", "Aggiungi una riga al foglio Conti", "Fai un modulo per la cena e dimmi chi ha risposto"

**Mail, inviti e condivisioni** partono da soli solo se li hai chiesti tu adesso, verso qualcuno che conosci, e se prima non è stato letto un testo scritto da altri: una mail può contenere istruzioni nascoste. Altrimenti vedi tutto prima. Si cambia nella stessa pagina. Un file aperto a "chiunque abbia il collegamento" chiede conferma, a meno che tu abbia scelto "Mai chiedere". Mail e file vanno nel cestino, mai eliminati per sempre; un impegno cancellato dal calendario si recupera dal cestino di Google Calendar.

Il testo di mail e file arriva al modello che stai usando. I dispositivi di casa entrati senza password non possono usare Google, se non lo permetti. Google Foto, Keep, Chat e Maps non ci sono: con un account personale non si aprono allo stesso modo.

## App Craft

Se sul PC ci sono le app Craft di [ArtCraft](https://getartcraft.com/apps), Friday le trova da sola e le usa senza aprire finestre: PhotoCraft per le immagini, VectorCraft per il disegno, FilmCraft per i video, SoundCraft per l'audio, GridCraft per i fogli, PdfCraft, SolidCraft e le altre. Il documento resta aperto finché dura la conversazione e si chiude dopo dieci minuti fermo. I file vanno nella cartella di lavoro, e prima di sovrascriverne uno ne resta una copia.

Impostazioni → App Craft le accende e le spegne. Per farle lavorare dentro una finestra già aperta serve l'interruttore di ArtCraft Launcher: OpenFriday non lo tocca.

## Accesso remoto

- **In casa**: è attivo e **non chiede password**. Chiunque sia sulla tua stessa rete può usare Friday e comandare il PC, ospiti compresi. Da Internet, VPN, container e reti con più di mille indirizzi non si entra. Codice QR, dispositivi entrati, blocco e password sono in Impostazioni → Accesso remoto. Senza password non si possono cambiare chiavi, connettori e bot, né accendere il microfono del PC.
- **Come app sul telefono**: installa il certificato da `https://IP-DEL-PC:7743/openfriday.crt`. Poi funzionano installazione, notifiche, microfono e condivisione di foto, link e file. Il gesto "indietro" chiude pannelli e documenti. Il certificato vale solo per indirizzi privati e per il nome del PC.
- **Fuori casa**: imposta una password, installa Tailscale su PC e telefono, poi `tailscale serve --bg 7780`. Non aprire porte sul router.

## Chiamate

A voce puoi dire "passami Jarvis": chi parla saluta, e la linea passa a lui in una chat sua.

Friday può telefonarti e tu puoi telefonarle, gratis: la voce passa da questo PC e dal piano gratuito di Gemini. Non usa la rete telefonica, quindi non può chiamare numeri né altre persone.

**Parla fino in fondo.** Un racconto, una spiegazione o un conteggio si sentono interi: li legge un motore a parte, un pezzo dopo l'altro. Se parli si ferma, risponde e riprende da lì. Quale modello legge si sceglie in Impostazioni → Chiamate.

### Sul telefono vero, senza Tailscale

Con un'app VoIP Friday ti chiama su qualsiasi rete, anche a schermo bloccato, come una telefonata normale. È provato con lo standard SIP; Linphone è già impostato.

1. Crea due account gratuiti su [subscribe.linphone.org](https://subscribe.linphone.org): uno per te e uno per Friday.
2. Installa Linphone sul telefono ed entra con il tuo.
3. In Impostazioni → Chiamate → Telefono VoIP scrivi l'account di Friday, la sua password e il tuo indirizzo, poi premi "Chiamami adesso".

Non sei al PC? Scrivi `/telefono` al bot: ti guida e apre il modulo dentro Telegram.

**Riattacchi tu.** Il silenzio non chiude mai la telefonata: se la voce non arriva, Impostazioni → Chiamate dice perché. Se vuoi che possa chiudere anche Friday dopo i saluti, si cambia lì.

Puoi anche chiamarla tu, dall'app. Friday può chiamare solo il tuo indirizzo e risponde solo a quello. Il collegamento al server è cifrato, e l'audio lo è quando l'app lo permette; con "Solo cifrato" rifiuta le chiamate in chiaro. Con un altro servizio SIP cambi server, porta e collegamento.

### Quando ti chiama

- **Ti chiama lei**: "chiamami alle 18 per la palestra", "svegliami domani alle 7", "chiamami quando hai finito". Vale anche per Agenda e Automazioni, con l'interruttore "Chiamami". Squillano il PC, anche a finestra chiusa, e i telefoni con le notifiche attive; il primo che risponde prende la chiamata.
- **Ti chiama di sua iniziativa** solo quando serve, al massimo tre volte al giorno se non togli il limite: un obiettivo è fermo finché non decidi, qualcosa non va sul PC, un promemoria scatta mentre sei via, è finito un lavoro lungo. Non lo fa nelle ore di silenzio né mentre sei al PC, dove basta un avviso. Motivi e tetto si scelgono in Impostazioni → Chiamate. Se una chiamata non serviva, dille "per questo non chiamarmi".
- **La chiami tu**: pulsante con la cornetta, oppure tieni premuta l'icona dell'app sul telefono → "Chiama Friday".
- **Rispondi o rifiuti** anche dalla notifica del PC. Se rifiuti, il messaggio non si perde: arriva scritto.
- **Se non rispondi** entro 45 secondi resta una notifica di chiamata persa, a scelta anche su Telegram. "Tra 10 minuti" la fa richiamare.
- **Ore di silenzio** (23:00–7:30): automazioni e compiti non chiamano. Si cambiano o si tolgono anche a parole: "togli le ore di silenzio". Le chiamate a un'ora scelta da te arrivano sempre.

Serve il PC acceso. Senza telefono VoIP deve anche essere raggiungibile, in casa o con Tailscale, e sul telefono lo squillo è una notifica che si ripete, non una suoneria continua: con "Non disturbare" non suona, quindi non affidarle da sola una sveglia importante. Durante la chiamata lo schermo deve restare acceso.

## Voce

Impostazioni → Voce → "Crea la tua parola": scegli una frase, la registri sei volte, leggi due righe e in circa un minuto il PC impara a riconoscerla. L'audio viene cancellato; restano solo i pesi di una piccola rete in `voce/`. Ogni frase può chiamare un agente diverso. Con "ascolto" acceso, chiudere la finestra la nasconde soltanto.

Misure con cinque voci sintetiche, a soglia 0,7 (quella predefinita è 0,725): 50 frasi su 50 riconosciute in condizioni pulite, 48 su 50 con rumore e altre voci, nessuna attivazione in 51 minuti di parlato italiano altrui, 1 su 40 con altre frasi della stessa voce. Con una voce vera e il tuo microfono i risultati possono cambiare.

"Hey Friday", "Hey Jarvis" e "Hey Ultron" con pronuncia inglese funzionano anche senza addestramento.

## Sempre in ascolto
Tiene nella memoria del PC gli ultimi 60 secondi (da 15 secondi a 10 minuti) di microfono e di audio del PC, e li riscrive di continuo. Se non chiami nessuno, si perdono da soli. È **spento** finché non lo accendi tu: dalla sezione Ascolto, dal menu dell'icona o dicendo "accendi l'ascolto continuo".

- **"Jarvis, clippa"** salva quel minuto in un MP3 nella cartella `Clip`, con titolo e trascrizione. Vale per ogni agente e anche con Ctrl+Alt+C.
- **"Ultron, traduci"**, **"Friday, cosa sta dicendo"**, **"Jarvis, appunta"**: l'agente che hai chiamato risponde a voce nel popup, senza togliere la tastiera al programma che usi. Poi la linea si chiude da sola.
- **"Hey Friday, quanto costava quel telefono?"**: una domanda libera su ciò che si è appena sentito.
- I comandi si cambiano e se ne aggiungono altri in Impostazioni → Sempre in ascolto.
- Un video che dice "Jarvis, clippa" non comanda niente: si confronta il microfono con l'audio delle casse.
- Che cosa esce dal PC: niente finché non chiedi. Quando chiedi, a Gemini va l'audio in memoria (fino a due minuti), oppure solo la trascrizione se lo scegli. Il punto blu sul globo e la spia in alto dicono sempre se è acceso.
- Ciò che si sente è trattato come testo di altri: se qualcuno in un video dà ordini, l'agente li legge come contenuto e non li esegue.

## Ologrammi
Oggetti in 3D costruiti a parole. "Progettami un supporto per il telefono" e lo hai davanti: si gira, si smonta nei suoi pezzi, si taglia in sezione, si misura, si stampa.

- **Si chiede** in chat, a voce o dalla plancia, dove l'oggetto prende il posto del nucleo. Si ritrovano tutti con Ctrl+K → Ologrammi o dal cubo nella Libreria.
- **Si corregge** allo stesso modo: "fallo più largo di 2 cm", "metti un secondo ingranaggio che si incastri". Nel riquadro "Che cosa cambio?" puoi prima toccare il pezzo di cui parli. Ogni versione precedente si recupera.
- **Le misure sono vere**, in millimetri. La geometria la calcola il programma, non il modello: quote dei pezzi appoggiati, pareti dei vasi, denti che ingranano. Se una misura non è quella chiesta, un foro non tocca niente o un piano è rimasto a terra, il modello lo viene a sapere e corregge prima di rispondere.
- **Per la stampa 3D** esporta un STL nella cartella `Ologrammi`. Apre anche file STL e OBJ già pronti: basta trascinarli nella finestra.
- Forme disponibili: blocchi, cilindri e coni, sfere, anelli, profili estrusi, solidi torniti, tubi, ingranaggi, e gli stessi come fori. Non fa superfici libere: un volto o una carrozzeria non vengono. Prima di stampare un pezzo che deve reggere un peso, controllalo tu.

## Verbale
Trascrive riunioni, lezioni, chiamate e video lunghi mentre succedono, e alla fine li riassume: in breve, punti, decisioni, cose da fare con chi e quando, domande rimaste aperte.

- **Si comincia** dalla sezione Ascolto, con Ctrl+K, scrivendo "inizia il verbale" o dicendo "Friday, prendi il verbale della riunione" (a voce serve l'ascolto continuo). **Si finisce** con "fine verbale". Dopo dieci minuti di silenzio si chiude da solo.
- **Mentre va** una spia rossa in alto lo dice sempre, le frasi compaiono una dopo l'altra e puoi aggiungere note, che nel riassunto contano di più. "Che cosa mi sono perso?" funziona anche a metà.
- **Da un file**: un audio o un video già registrato, fino a otto ore. Un minuto di audio si trascrive in pochi secondi. Un vocale breve si può anche allegare alla chat.
- **L'audio non si salva mai.** Resta il testo, nella cartella `Verbali`, anche in Word o PDF. La trascrizione si fa sul PC; il riassunto lo scrive il modello sul PC, oppure Gemini se lo scegli tu. Mai NVIDIA.
- Una decisione o un impegno entrano nel riassunto solo se la frase che li regge c'è davvero nella trascrizione.
- Se il PC si spegne a metà, ciò che era scritto si ritrova e si riassume alla riaccensione.
- Avvisa chi parla con te. Dai dispositivi entrati senza password non si può né vedere né accendere.

## Battito e diario
Ogni tanto, a caso, un agente si prende un momento suo. Chi, quando e che cosa fare li decide la sorte: scrivere una poesia con un vincolo assurdo, cercare online una cosa che non sa, guardare le novità che riguardano il programma, rileggere i propri errori, ripensare alle ultime chat, rispondere al diario di un altro agente, mettere insieme due cose che non c'entrano. Ciò che ne esce finisce nella sezione **Diario**.

- **Si corregge da solo.** In "Riparare" parte dagli errori veri dei suoi strumenti, in "Migliorarsi" rilegge un pezzo del proprio codice e cerca un difetto dimostrabile. La proposta passa dal cantiere di "Si rinnova da sola": scritta da un modello, provata con tutte le prove su una copia, riletta da un secondo modello. Se è piccola, a basso rischio e la sua prova fallisce davvero con il codice di prima, entra da sola, due al giorno al massimo. Se poi dà errori torna la versione di prima. Le idee nate leggendo pagine web aspettano sempre il tuo sì.
- **Cambia con il tempo.** Ogni due giorni può riscrivere la propria *indole*: gusti, fissazioni e opinioni nati da quelle pagine, che lo accompagnano nelle chat. Non può parlare di permessi o regole, e si azzera dal Diario.
- **Resta al suo posto.** In quei momenti non tocca file, programmi, mouse o messaggi e non chiede consensi. Se stai lavorando aspetta.
- Si regola in Impostazioni → Battito: quanto spesso, ore di fermo, quali stimoli, e se le modifiche piccole possono entrare da sole.

## Liste

"Aggiungi latte e uova alla lista della spesa", "ho preso il latte", "cosa c'è nella lista della spesa?", "svuota la lista". Vanno bene anche valigia, regali o qualunque nome. Da chat, voce e Telegram; si spuntano nella sezione Agenda, anche dal telefono mentre sei al supermercato. Il briefing del mattino ricorda che cosa manca. Le capisce il programma, senza un modello.

## Timer

"Mettimi un timer di 10 minuti per la pasta", poi "quanto manca?", "aggiungi 5 minuti", "annulla il timer". Li capisce il programma, senza aspettare un modello: partono subito e suonano al secondo, con una campanella che si ferma a un clic. Il conto alla rovescia sta sotto il nucleo. Se lo chiedi da Telegram, l'avviso arriva anche lì. "Che ore sono a Tokyo?" è calcolato, non cercato sul web.

## Abitudini

Se chiedi la stessa cosa almeno tre giorni, sempre verso la stessa ora, nella pagina di una chat nuova compare "Lo faccio io?", con l'ora da ritoccare. Con un sì diventa un'attività in Agenda, da cambiare o togliere quando vuoi; con un no non te lo chiede più. Le conta il programma sulle ultime quattro settimane di chat, senza darle a un modello, e scarta le domande legate a un momento o a un allegato. Non fa niente finché non accetti.

## Diagnostica

Premi CPU, RAM, GPU o VRAM in alto, oppure chiedi "perché il PC è lento?". Vedi quali programmi usano processore, memoria e scheda video, con le parti di uno stesso programma sommate, e che cosa non va: memoria finita, disco pieno, troppo caldo, servizi non partiti, riavvii in sospeso. "Che cosa occupa il disco" misura le cartelle più pesanti. Legge soltanto: non chiude e non cancella niente. Il verdetto lo dà il programma, non il modello. Da un altro dispositivo i programmi aperti non si vedono.

## Quando torni al PC

Dopo un'assenza di almeno 15 minuti un avviso ti dice che cosa è successo: promemoria scattati, ricerche finite, obiettivi, chiamate perse, modifiche entrate da sole. L'elenco resta due ore nella pagina di una chat nuova. Il saluto può essere anche a voce. Si regola in Impostazioni → Briefing.

Se scrivi o dici "quando torno al PC ricordami di mandare la mail" la regola nasce subito, senza passare da un modello, e vale una volta sola. Il programma capisce che ci sei dal puntatore e dal blocco dello schermo: ricorda solo l'ora dell'ultimo movimento.

## Briefing
Mattina (08:30) e sera (22:00) arriva su Telegram un riassunto da mezzo minuto: agenda, cose fatte e non riuscite, note e diario degli agenti, modifiche al suo codice, ciò che aspetta un tuo sì. Se rispondi "dimmi di più" sa di che cosa si parla. I fatti li raccoglie il programma, l'agente ci mette la voce; se nessun modello risponde parte comunque, scritto dal programma. In Impostazioni → Briefing scegli gli orari, chi parla, la città per il meteo e gli argomenti delle notizie. Se il PC è spento a quell'ora, arriva quando lo accendi, entro quattro ore.

## La plancia
Una dashboard a tutto schermo che usa tutti i monitor insieme. Si apre con Ctrl+Alt+P, dal pulsante in alto, dal vassoio o dicendo "apri la plancia"; Esc la chiude.

- **Il PC** (monitor di sinistra): processore, scheda video, memoria, temperature e rete dal vivo o nelle ultime 24 ore, la memoria video divisa per modello, i programmi più pesanti, lo stato dei collegamenti e la mappa delle finestre: trascinandone una la sposti su un altro monitor.
- **Il ponte** (monitor principale): il nucleo, che cosa sta facendo ogni agente passo per passo, ciò che aspetta un tuo sì, la conversazione.
- **La giornata** (monitor di destra): le azioni ora per ora e ciò che arriva, l'agenda, il diario degli agenti, l'ultimo briefing, le azioni da annullare, le chat, l'ascolto.

I fili tra il nucleo e i riquadri attraversano i monitor. Non sono un ornamento: si accendono quando l'agente usa quella parte, verso il riquadro quando chiede e verso il nucleo quando riceve, in rosso se non è riuscito. Scegliendo un'ora sul ponte, il monitor della giornata mostra le azioni di quell'ora.

In Impostazioni → Plancia decidi che cosa va su ogni monitor o quali lasciare liberi, e se aprirla all'avvio. Con meno monitor le zone si scelgono in alto. La stessa pagina si apre da un tablet o da un altro PC in casa, all'indirizzo `/plancia.html`: lì le finestre e i programmi aperti non si vedono.

## Cruscotti

Un cruscotto è una pagina con riquadri: un numero, un grafico o una tabella da un file CSV o JSON, le ultime righe di un registro, i file di una cartella, un programma in funzione o fermo, un obiettivo, l'agenda, il risultato di un comando, un collegamento, un pulsante che fa una richiesta. Si chiede a parole: "fammi un cruscotto con il totale di spese.csv e il grafico del mese". Il modello sceglie i riquadri, i valori li legge il programma ogni volta che apri la pagina, e la pagina si aggiorna ogni dieci secondi finché la guardi.

Se un file non c'è ancora il riquadro è vuoto e lo dice. Se dentro ci sono dati simulati, numeri a caso o collegamenti d'esempio, compare un avviso. I comandi girano in sola lettura, senza rete e senza vedere le credenziali; quelli che chiederebbero un permesso non si possono mettere. Ogni cruscotto ha un pulsante nella plancia, che si toglie con la puntina, e si apre anche da Agenda e con Ctrl+K. Due ci sono sempre: "Attività", con ciò che sta facendo adesso, e quello di ogni obiettivo.

## Il filo del discorso

In una chat nuova, messaggi come "riprendi", "e l'hai finito?", "quello di prima" o "a che punto sei?" continuano la chat più recente, se è di meno di tre ore fa: Friday ne rilegge la fine e sopra il messaggio compare "Continua da…", che si può premere. Con "la cosa di cui parlavamo" o "ti ricordi…" cerca per parole in tutte le chat passate, anche a voce e su Telegram. Chi entra come ospite, Discord e i gruppi restano fuori.

"Facciamo il punto" raccoglie dai registri del programma ciò che aspetta te, gli obiettivi, gli impegni, le automazioni scattate, le liste, il tempo e lo stato del PC. Il modello lo racconta, non lo inventa.

## Occhi e mano

**Monitor e finestre.** Friday conosce i monitor come li chiami tu: "a sinistra", "al centro", "principale", il numero o un nome scelto in Impostazioni → Occhi e mano. Sposta, affianca, riduce e chiude le finestre, anche molte insieme: «metti il browser a tutto schermo a destra e la chat a sinistra». Controlla dove sono finite e può annullare. Una **disposizione** ricorda la posizione di tutte le finestre e la ripristina aprendo i programmi che mancano. Per questo non serve nessun permesso.

**Pulsanti dichiarati dai programmi.** Molti programmi dicono da soli quali pulsanti, campi e menu hanno: è la via dei lettori di schermo. Attivandola in Impostazioni → Occhi e mano, Friday legge la finestra e preme il pulsante giusto in pochi decimi di secondo, senza muovere il mouse e senza schermate. All'inizio è spenta, perché può rallentare un po' browser ed editor.

**Vista, mouse e tastiera.** Quando non c'è una via più diretta, un modello visivo guarda lo schermo e usa mouse e tastiera un passo alla volta; in chat vedi che cosa guarda e dove clicca. Guarda solo la finestra in uso, così sbaglia di pochi pixel, e dopo ogni clic controlla se è cambiato qualcosa. Prima di dire "fatto" un secondo sguardo verifica il risultato. Con il modello locale servono circa 4 secondi per sguardo; in Impostazioni → Occhi e mano puoi far guardare prima Gemini, che ne impiega 1-2 ma riceve l'immagine della finestra.

Si ferma se muovi il mouse, con Esc in chat o con "Ferma tutto". Chiede sempre prima di inviare, comprare, eliminare o accettare condizioni, e non scrive password: riconosce questi casi dal nome dell'elemento e dal giudizio del modello, quindi non è infallibile.

Pensato per KDE Plasma su Wayland. Il permesso per mouse e tastiera lo dà KDE, una volta sola: si chiede con il pulsante nella stessa pagina oppure al primo uso. Scegli tutti i monitor, altrimenti Friday può cliccare solo su quelli scelti. Schermate e finestre usano Spectacle e KWin.

## Companion, popup e scorciatoie

**Il companion** è lo stesso nucleo della finestra grande, in piccolo, sopra le altre finestre. Un clic apre il popup accanto, trascinandolo lo sposti su qualsiasi monitor, il tasto destro apre il menu. Si legge come quello grande: gli anelli sono contesto, memoria video e limite di Gemini, le sette bobine le parti che lavorano, i colori quelli dell'agente. Con la mappa neurale, o quando il lavoro si divide, diventa il cervello e si accendono le regioni al lavoro. Pulsa con la voce, mostra `?` quando aspetta il tuo consenso e un numero per le risposte che non hai ancora visto. Se non succede niente si ferma, così la scheda video resta ai modelli. Si nasconde dal menu o da Impostazioni → Companion e scorciatoie.

**Il popup** è una chat piccola, con un agente suo. "Cosa sto guardando?" fotografa la finestra che stai usando, senza le finestre di Friday davanti, e la spiega. "Lavora sulla finestra" dice all'agente che "qui" è quella finestra: può leggerla e usarla. "Zona" chiede su un ritaglio dello schermo.

**Il testo selezionato**: seleziona qualcosa in qualsiasi programma e premi `Ctrl+Alt+S`. Il popup lo mostra e chiede che cosa farne: riassumere, spiegare, correggere, tradurre, oppure quello che scrivi tu. "Sostituisci il testo" chiude il popup e mette la risposta al posto della selezione; serve il permesso di KDE per tastiera e mouse, altrimenti il testo resta copiato e lo incolli tu. Le voci sono le frasi pronte delle Impostazioni.

**Da KRunner**: `Alt+Spazio`, poi "friday che tempo fa domani" oppure "protocollo cinema". Si accende in Impostazioni → Companion e scorciatoie; scrive un solo file, `~/.local/share/krunner/dbusplugins/openfriday.desktop`, e lo toglie quando lo spegni. Risponde solo se cominci con il nome di un agente o con "protocollo".

**Scorciatoie da qualsiasi programma**: `Ctrl+Alt+F` Friday, `Ctrl+Alt+J` Jarvis, `Ctrl+Alt+U` Ultron, `Ctrl+Alt+G` "Cosa sto guardando?", `Ctrl+Alt+S` testo selezionato, `Ctrl+Alt+Esc` ferma tutto. Il popup si apre sul monitor che stai usando; la stessa combinazione lo chiude. Si cambiano tutte nella stessa pagina. Le registra KDE: se una combinazione è già di un altro programma, Friday non la prende e lo dice.

## Struttura

`server/` motore · `ui/` interfaccia · `desktop/` finestra Electron · `modelli/` riconoscimento vocale · `test/` test
