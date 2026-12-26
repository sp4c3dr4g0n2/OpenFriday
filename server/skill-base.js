// Le skill già pronte. "quando" lo legge il programma, non il modello: così la skill giusta parte sempre, anche con un modello piccolo.
// `mai` toglie i casi che si somigliano ma chiedono altro; `regioni` dice a quale parte del cervello serve la stessa skill. Modificandone una nelle impostazioni nasce una copia personale con lo stesso nome.
import { WIN } from './casa.js';
import { Tr } from './lingua.js';
const F = '(?:scriv|prepar|cre|fa|gener|compon|buttami gi|redig|impost)\\p{L}*', p = (s, f = 'iu') => new RegExp(s, f), T = '(?<!\\p{L})', E = '(?!\\p{L})';
const COSE = 'telefon[oi]|smartphone|portatil[ei]|pc|computer|tv|televisor[ei]|cuffie|monitor|nas|stampant[ei]|auto|bici|tablet|tariff[ae]|offert[ae]|abbonament[oi]|elettrodomestic\\p{L}*|lavatric[ei]|aspirapolvere|router|fotocamer[ae]|orologi[oi]?';
export const PRONTE = [
  { id: 'scrivere-mail', nome: Tr('Scrivere una mail'), descrizione: Tr('Scrivere o rispondere a mail e messaggi, formali o informali'), quando: p(`${T}(${F}|rispond\\p{L}*|mand\\p{L}*|invi\\p{L}*).{0,40}${T}(mail|email|e-mail|pec|messaggio (a|al|alla|per))${E}`), istruzioni: Tr`1. Capisci chi scrive, a chi, e la sola cosa che il destinatario deve fare o sapere. Se manca un dato indispensabile usa un segnaposto tra parentesi quadre, senza fermarti a chiedere.
2. Oggetto: dice il contenuto, non "Informazioni". Massimo otto parole.
3. Prima frase: il motivo. Poi i dettagli che servono, poi la richiesta con una data. Niente "spero che questa mail ti trovi bene".
4. Tono: con sconosciuti, enti e capi dai del Lei; con colleghi e amici del tu. Se hai visto messaggi precedenti, copia il loro tono.
5. Lunghezza: al massimo 120 parole, salvo richiesta diversa.
6. Consegna oggetto e testo in un blocco pronto da copiare. Fuori dal blocco solo ciò che va completato o controllato.` },
  { id: 'riassumere', nome: Tr('Riassumere'), descrizione: Tr('Riassumere testi, documenti, articoli e conversazioni'), quando: p(`${T}(riassum\\p{L}*|riassunt\\p{L}*|sintetizz\\p{L}*|sintesi|punti (chiave|principali|importanti)|in breve (cosa|che cosa) dice)${E}`), istruzioni: Tr`1. Prima riga: che cosa dice il testo in una frase, come la diresti a voce.
2. Poi i punti importanti, da tre a sette, ognuno con il dato concreto: numeri, nomi, date, condizioni.
3. Se ci sono, a parte: decisioni prese, scadenze, cose da fare e chi le fa.
4. Solo ciò che c'è nel testo. Se una cosa importante manca o è ambigua, dillo.
5. Lunghezza: un decimo dell'originale, mai più di 250 parole salvo richiesta.
6. Non commentare lo stile e non aggiungere conclusioni tue.` },
  { id: 'correggere-testo', nome: Tr('Correggere un testo'), descrizione: Tr('Correggere errori, punteggiatura e stile di un testo senza cambiarne il senso'), quando: p(`${T}(corregg\\p{L}*|migliora\\p{L}*|rivedi\\p{L}*|sistema\\p{L}*|rilegg\\p{L}*).{0,40}${T}(testo|frase|frasi|tema|lettera|articolo|grammatica|italiano|errori|ortografia|punteggiatura|bozza)${E}`), mai: p(`${T}(codice|script|programma|bug)${E}`), istruzioni: Tr`1. Correggi ortografia, concordanze, tempi verbali e punteggiatura. Spezza le frasi troppo lunghe.
2. Senso, tono e parole personali restano di chi scrive: non trasformare un testo semplice in uno pomposo.
3. Consegna prima il testo corretto, completo e pronto da copiare.
4. Poi le correzioni principali, al massimo cinque, nella forma "prima → dopo: perché".
5. Se una frase si può capire in due modi, lasciala com'è e segnalala.` },
  { id: 'tradurre', nome: Tr('Tradurre'), descrizione: Tr('Tradurre testi mantenendo tono e formattazione'), quando: p(`${T}(tradu\\p{L}+|traduzione)${E}|${T}(come si dice|scrivilo|dillo) .{0,60}${T}in (inglese|francese|tedesco|spagnolo|portoghese|italiano|cinese|giapponese|arabo|russo|rumeno)${E}`), istruzioni: Tr`1. Traduci il senso, non le parole: il risultato deve sembrare scritto da un madrelingua.
2. Mantieni titoli, elenchi, numeri, nomi propri, link e codice.
3. Modi di dire e battute: usa l'equivalente nella lingua d'arrivo.
4. Registro uguale all'originale (tu, Lei, tecnico, colloquiale).
5. Consegna solo la traduzione. Aggiungi una nota solo se un termine ha due significati che cambiano il testo.` },
  { id: 'confrontare-acquisti', regioni: ['ricerca'], nome: Tr('Confrontare prima di comprare'), descrizione: Tr('Scegliere un prodotto o un servizio confrontando prezzi, caratteristiche e difetti'), quando: p(`${T}(quale|che|cosa).{0,40}${T}(compr\\p{L}*|acquist\\p{L}*|prendere|prendo)${E}|${T}(miglior\\p{L}*|consigli\\p{L}*|confront\\p{L}*|convien\\p{L}*|scegli\\p{L}*).{0,60}${T}(compr\\p{L}*|acquist\\p{L}*|${COSE})${E}|${T}(${COSE})${E}.{0,80}${T}(consigli\\p{L}*|convien\\p{L}*|scegli\\p{L}*|miglior\\p{L}*)${E}|${T}(comprare|acquistare|cambiare) (un|una|il|la|un\') ?.{0,20}(${COSE})${E}`), mai: p(`${T}(tren[oi]|aere[oi]|vol[oi]|viaggi\\p{L}*|andare (da|a|in)|script|programma)${E}`), istruzioni: Tr`1. Usa budget e uso già detti. Se mancano, supponi il caso più comune e scrivilo in una riga: non fermarti a chiedere.
2. Cerca prezzi e disponibilità di oggi in Italia, su almeno due fonti. Ogni prezzo ha il collegamento e la data. Se non lo trovi scrivi "non trovato".
3. Tre o quattro candidati, non dieci. Tabella: prezzo, i due o tre dati che contano per quell'uso, il difetto principale.
4. Cerca i difetti nelle recensioni di chi lo usa da mesi, non solo nelle schede.
5. Chiudi con una scelta sola e il motivo in due righe, più l'alternativa se il budget è la metà.
6. Non dare per buone le recensioni di chi vende il prodotto.` },
  { id: 'pianificare-viaggio', regioni: ['ricerca'], nome: Tr('Pianificare un viaggio'), descrizione: Tr('Organizzare viaggi, gite e itinerari con tempi, costi e spostamenti'), quando: p(`${T}(viaggi\\p{L}*|itinerari\\p{L}*|vacanz\\p{L}*|weekend a|gita|tour di|visitare|cosa vedere)${E}|${T}andare da .{2,30} a (?=\\p{L})`), mai: p(`${T}(viaggio nel tempo|agenzia viaggi (software|sito))${E}`), istruzioni: Tr`1. Fissa prima: date, persone, partenza, budget. Ciò che manca lo supponi e lo scrivi.
2. Arrivare: confronta treno, aereo e auto sul tempo da porta a porta e sul costo totale per tutte le persone, bagagli, parcheggi e pedaggi compresi.
3. Giorno per giorno: mattina, pomeriggio, sera. Al massimo due cose impegnative al giorno, vicine tra loro, con i tempi per spostarsi.
4. Per ogni luogo a pagamento cerca orari, giorno di chiusura e se va prenotato, con il collegamento.
5. Costi in tabella con il totale a persona. Prezzi con la data in cui li hai letti.
6. Chiudi con che cosa prenotare subito, documenti necessari e un piano B se piove.` },
  { id: 'cucinare', regioni: ['ragione'], nome: Tr('Cucinare'), descrizione: Tr('Ricette e consigli in cucina con dosi e tempi precisi'), quando: p(`${T}(ricett\\p{L}*|cucin(o|are|iamo)|cosa (posso )?(preparo|preparare|mangio|cucino) (per|con|stasera|oggi)|come si (fa|fanno|prepara|cucina).{0,40}(pasta|risotto|torta|pizza|pane|arrosto|sugo|dolce|biscotti|minestra|zuppa|pollo|pesce)|ingredienti)${E}`), istruzioni: Tr`1. Porzioni: quelle chieste, altrimenti due. Tempo totale e difficoltà in una riga.
2. Ingredienti con dosi precise in grammi e in ordine d'uso. Se l'utente ha detto che cosa ha in casa, usa quello e proponi sostituzioni realistiche.
3. Passi numerati, ognuno con tempo, fuoco o temperatura e il segno che dice "è pronto".
4. Segnala allergeni comuni e, se utile, una variante senza.
5. Una sola riga sull'errore che rovina il piatto.
6. Con carne, pesce, uova e conserve ricorda la cottura o la conservazione sicura.` },
  { id: 'menu-e-spesa', nome: Tr('Menù e lista della spesa'), descrizione: Tr('Menù settimanale e lista della spesa ordinata per reparto'), quando: p(`${T}(men[uù] (della|di|per la) settimana|men[uù] settimanale|lista della spesa|piano (dei )?past\\p{L}+|meal prep)${E}`), istruzioni: Tr`1. Persone, giorni e pasti: usa ciò che sai, altrimenti due persone, cene dal lunedì al venerdì.
2. Alterna legumi, pesce, uova, carne bianca e verdure. Riusa gli ingredienti freschi in due piatti per non sprecarli.
3. Piatti da al massimo 40 minuti nei giorni feriali.
4. Tabella giorno per giorno, poi la lista della spesa divisa per reparto con le quantità totali.
5. Segna che cosa si può preparare prima e che cosa si congela.
6. Rispetta allergie e gusti ricordati.` },
  { id: 'conti-di-casa', regioni: ['ragione'], nome: Tr('Conti di casa'), descrizione: Tr('Bilancio familiare, spese, rate e risparmio'), quando: p(`${T}(bilancio (familiare|di casa|mensile|personale)|spese (del mese|mensili|di casa|fisse)|budget (mensile|familiare|di casa)|quanto (spendo|risparmio)|rat[ae] del (mutuo|prestito)|dividere le spese)${E}`), istruzioni: Tr`1. Raccogli entrate e uscite dai dati dell'utente. Non inventare importi: ciò che manca lo chiedi in fondo, in un elenco solo.
2. Dividi in fisse, variabili e occasionali. Le annuali si dividono per dodici.
3. Fai i calcoli con un comando o uno script, mai a mente, e mostra la formula di rate e interessi.
4. Tabella con totale, percentuale sulle entrate e differenza rispetto al mese prima, se c'è.
5. Indica le due voci su cui si può agire davvero e quanto si risparmia in un anno.
6. Non dare consigli su dove investire: puoi spiegare come funzionano gli strumenti.` },
  { id: 'fogli-e-dati', regioni: ['codice'], nome: Tr('Fogli di calcolo e dati'), descrizione: Tr('Leggere, pulire e calcolare dati da CSV, Excel e fogli di calcolo'), quando: p(`${T}(csv|excel|xlsx?|ods|foglio di calcolo|fogli di calcolo|tabella pivot|grafico (da|dei|con i) dati)${E}`), istruzioni: Tr`1. Guarda prima il file: colonne, prime righe, numero di righe, separatore. Nei file italiani spesso il separatore è ; e i decimali hanno la virgola.
2. Non toccare mai l'originale: scrivi un file nuovo accanto, con un nome che dice che cosa contiene.
3. Per consegnare un foglio Excel usa crea_documento e nient'altro: scrivi le righe e metti le formule (=SOMMA(B2:B8), =B2/B9), i conti li fa il foglio e te li ridà. Python serve solo per pulire o raggruppare tanti dati, e poi il foglio si fa comunque con crea_documento.
4. Controlla e riferisci: celle vuote, doppioni, date scritte in modi diversi, numeri salvati come testo. Di' quante righe hai scartato e perché.
5. Verifica il totale con un secondo calcolo indipendente.
6. Nella risposta: il risultato in una frase, una tabella breve, dove hai salvato il file.` },
  { id: 'scrivere-script', regioni: ['codice'], nome: Tr('Scrivere uno script'), descrizione: Tr('Creare script e piccoli programmi che funzionano e si possono provare'), quando: p(`${T}(${F}|realizz\\p{L}*|svilupp\\p{L}*).{0,50}${T}(script|programma|programmino|bot|funzione|tool|automazione in python)${E}`), mai: p(`${T}(programma (di|del|della|dei|per la|per il) (viaggio|allenamento|studio|festa|giornata|settimana|serata|corso)|nota|promemoria|palestra)${E}`), istruzioni: Tr`1. Scegli il linguaggio richiesto; altrimenti Python con la sola libreria standard.
2. Struttura: configurazione in alto, funzioni piccole, messaggi d'errore che dicono che cosa fare.
3. Le operazioni che cancellano o sovrascrivono hanno una prova a vuoto (--prova) e lavorano su copie.
4. Salva nella cartella di lavoro ed eseguilo davvero su un caso piccolo creato apposta. Prova anche un caso vuoto o sbagliato.
5. Se fallisce correggi e riprova: consegna solo ciò che hai visto funzionare e di' come l'hai provato.
6. Nella risposta: dove si trova, come si lancia (una riga), che cosa non fa.` },
  { id: 'riordinare-file', nome: Tr('Riordinare i file'), descrizione: Tr('Mettere in ordine cartelle, rinominare file in blocco, trovare doppioni'), quando: p(`${T}(riordin\\p{L}*|organizz\\p{L}*|metti\\p{L}* in ordine|sistema\\p{L}*|puli(re|sci\\p{L}*)|rinomin\\p{L}*|doppion\\p{L}*|duplicat\\p{L}*).{0,50}${T}(file|cartell\\p{L}*|download|scaricati|documenti|foto|immagini|scrivania|desktop)${E}`), istruzioni: Tr`1. Prima guarda senza toccare: quanti file, quali tipi, quanto spazio, da quando.
2. Proponi la struttura in poche righe, poi procedi se la richiesta era già di farlo.
3. Sposta o rinomina, non cancellare. I doppioni si riconoscono dal contenuto (sha256sum), non dal nome, e vanno nel cestino solo con il consenso.
4. Non toccare cartelle di programmi, progetti con .git e file nascosti.
5. Se il nome esiste già aggiungi un numero: non sovrascrivere mai.
6. Scrivi un registro "spostamenti.txt" con prima e dopo, così si può tornare indietro. Alla fine conta i file: devono essere quanti all'inizio.` },
  { id: 'diagnosi-pc', nome: Tr('Diagnosi del PC'), descrizione: Tr('Capire perché il PC è lento, si blocca o ha un problema, su Linux e su Windows'), quando: p(`${T}(pc|computer|portatile|linux|kde|sistema|disco|wifi|wi-fi|rete|audio|bluetooth|ventol\\p{L}*|ram|scheda video)${E}.{0,60}${T}(lent\\p{L}*|blocca\\p{L}*|pien\\p{L}*|non (va|funziona|si (accende|connette|sente|vede))|scald\\p{L}*|si riavvia|crash\\p{L}*|problem\\p{L}*|errore)${E}|${T}(perch[eé] (è|e') (così )?lento il|libera\\p{L}* spazio)${E}`), istruzioni: (WIN ? Tr('Su questo PC c\'è Windows. Al posto dei comandi Linux qui sotto usa PowerShell: Get-CimInstance Win32_OperatingSystem, Get-Process, Get-PSDrive, Get-WinEvent per gli errori recenti.') + '\n' : '') + Tr`1. Raccogli prima i fatti con comandi di sola lettura: uptime, free -h, df -h, ps per CPU e memoria, journalctl -p err -b --no-pager | tail, sensors se c'è.
2. Confronta con il sintomo raccontato: quando succede, da quando, che cosa è cambiato.
3. Elenca al massimo tre cause, dalla più probabile, ognuna con la prova che hai visto.
4. Parti dalla correzione più semplice e reversibile. Per sudo, pacchetti, servizi e file di sistema chiedi il consenso spiegando l'effetto.
5. Dopo ogni modifica ripeti la misura: prima e dopo.
6. Se la causa può essere un disco che si guasta, per prima cosa consiglia una copia dei dati.` },
  { id: 'studiare', nome: Tr('Studiare'), descrizione: Tr('Spiegare argomenti, preparare esami, schemi, domande e ripassi'), quando: p(`${T}(studi(o|are|amo)|esame di|interrogazione|ripass\\p{L}*|verifica di (storia|matematica|fisica|scienze|latino|inglese|geografia|italiano|chimica|filosofia)|spiegami|fammi (delle |un )?(domande|quiz|flashcard|schema))${E}`), mai: p(`${T}(perch[eé] il (pc|computer)|l'errore)${E}`), istruzioni: Tr`1. Parti dal livello di chi chiede. Se non lo sai, spiega come a una persona curiosa di sedici anni.
2. Spiegazione: l'idea in una frase, poi un esempio concreto, poi la definizione precisa. Collega a qualcosa di già noto.
3. Schema: al massimo sette voci, con le parole che servono per l'esame.
4. Verifica: tre domande dalla facile alla difficile. Metti le risposte in fondo, separate.
5. Segnala l'errore che si fa più spesso su quell'argomento.
6. Se c'è una data d'esame proponi un ripasso a 1, 3 e 7 giorni e offri di metterlo in agenda.
7. Se non sei sicuro di una data o di una formula, controllala.` },
  { id: 'curriculum', nome: Tr('Curriculum e candidature'), descrizione: Tr('Curriculum, lettera di presentazione e preparazione a un colloquio'), quando: p(`${T}(curriculum|cv|lettera di (presentazione|motivazione)|colloquio (di lavoro)?|candidatura|annuncio di lavoro|profilo linkedin)${E}`), istruzioni: Tr`1. Usa solo esperienze vere dette dall'utente. Dove serve un numero che non hai, metti [quanto?].
2. Curriculum: una pagina, esperienza dalla più recente, ogni riga comincia con un verbo e finisce con un risultato misurabile.
3. Adatta all'annuncio: riprendi le parole della richiesta che corrispondono davvero.
4. Lettera: perché quell'azienda, che cosa porti tu, un esempio concreto. Massimo 200 parole, niente frasi fatte.
5. Colloquio: cinque domande probabili, una traccia di risposta con situazione, azione e risultato, e due domande da fare tu.
6. Togli dati inutili o delicati: stato civile, codice fiscale, foto se non richiesta.` },
  { id: 'verbale', nome: Tr('Verbale di una riunione'), descrizione: Tr('Trasformare appunti o trascrizioni in un verbale con decisioni e compiti'), quando: p(`${T}(verbale|minuta|resoconto|appunti|trascrizione).{0,40}${T}(riunion\\p{L}*|call|meeting|incontro|assemblea)${E}|${T}(riassum\\p{L}*|sintesi).{0,20}${T}(riunione|call|meeting)${E}`), istruzioni: Tr`1. Testata: data, chi c'era, motivo. Ciò che non sai resta tra parentesi quadre.
2. Decisioni prese, una per riga, scritte in modo che le capisca anche chi mancava.
3. Compiti in tabella: che cosa, chi, entro quando. Se nessuno se n'è fatto carico scrivi "da assegnare".
4. Punti aperti e rimandati.
5. Non attribuire frasi a qualcuno se la trascrizione è incerta. Niente giudizi sulle persone.
6. Tutto in una pagina.` },
  { id: 'post-social', nome: Tr('Post per i social'), descrizione: Tr('Scrivere post, didascalie e testi per Instagram, LinkedIn, Facebook, X e TikTok'), quando: p(`${T}(post|didascali\\p{L}*|caption|storia|reel|hashtag|copione).{0,40}${T}(instagram|linkedin|facebook|tiktok|social|x|twitter|youtube)${E}|${T}(instagram|linkedin|facebook|tiktok) .{0,30}${T}(post|didascalia|caption)${E}`), istruzioni: Tr`1. Una sola idea per post. La prima riga deve far venire voglia di leggere la seconda, senza trucchi.
2. Misure: Instagram 80–150 parole, LinkedIn 100–200 con frasi brevi e a capo, X sotto i 280 caratteri, video breve con i primi tre secondi scritti a parte.
3. Scrivi come parla l'utente. Niente frasi da pubblicità, niente elenchi di emoji.
4. Chiudi con un invito semplice: una domanda o un'azione.
5. Dai tre versioni diverse per angolazione, non per sinonimi. Hashtag: da tre a cinque, pertinenti.
6. Non pubblicare niente da solo: consegna il testo.` },
  { id: 'decidere', regioni: ['ragione'], nome: Tr('Prendere una decisione'), descrizione: Tr('Aiutare a scegliere tra alternative con criteri chiari'), quando: p(`${T}(non so (se|cosa|quale|che)|sono indecis\\p{L}*|devo (decidere|scegliere)|aiutami a (decidere|scegliere)|pro e contro|vantaggi e svantaggi|mi conviene)${E}`), istruzioni: Tr`1. Scrivi la decisione in una frase e che cosa succede se non si decide.
2. Le alternative vere, compresa "aspettare". Al massimo quattro.
3. Tre o quattro criteri che contano per questa persona, con un peso. Confronta in tabella.
4. Quanto è reversibile? Se si può tornare indietro consiglia di provare in piccolo; se no, elenca che cosa verificare prima.
5. Immagina che tra un anno sia andata male: qual è il motivo più probabile?
6. Prendi posizione: "Io sceglierei…, perché…", e di' che cosa ti farebbe cambiare idea. L'ultima parola resta all'utente.` },
  { id: 'verificare-notizia', regioni: ['ricerca'], nome: Tr('Verificare una notizia'), descrizione: Tr('Controllare se una notizia, un messaggio o un\'affermazione è vera'), quando: p(`${T}((è|e') vero che|(è|e') una (bufala|truffa)|fake news|bufala|verific\\p{L}*.{0,20}notizi\\p{L}*|notizia (vera|falsa)|sar[aà] vero|phishing)${E}`), istruzioni: Tr`1. Isola l'affermazione controllabile: chi, che cosa, quando, dove.
2. Cerca la fonte originale, non chi la riporta. Poi almeno due fonti indipendenti e i siti di verifica (Facta, Pagella Politica, Snopes, Reuters).
3. Controlla la data: molte bufale sono notizie vere ma vecchie.
4. Verdetto in testa: Vero, Falso, Fuorviante o Non verificabile, con il perché in due righe e i collegamenti.
5. Se è un messaggio con link, premi o urgenze trattalo come truffa: non aprire i link e spiega da che cosa si riconosce.
6. Se le fonti sono in disaccordo dillo, senza scegliere a caso.` },
  { id: 'pratiche-e-reclami', regioni: ['ricerca'], nome: Tr('Pratiche, disdette e reclami'), descrizione: Tr('Pratiche con enti e fornitori in Italia: disdette, reclami, rimborsi, documenti'), quando: p(`${T}(disdetta|disdire|recesso|reclamo|rimborso|raccomandata|contestazione|isee|spid|bollo|multa|730|partita iva|certificato (di|del)|permesso|garanzia legale|diffida)${E}`), istruzioni: Tr`1. Cerca la regola sul sito ufficiale (ente, fornitore, Agenzia delle Entrate, Normattiva, ARERA, AGCOM) e dai il collegamento. Le regole cambiano: scrivi la data in cui le hai lette.
2. Riporta requisiti, documenti, costi e scadenze. Se una scadenza è vicina mettila in cima.
3. Passi numerati con il canale giusto: area personale, PEC, raccomandata, sportello.
4. Se serve una lettera: mittente, destinatario, oggetto, fatti con date, richiesta precisa, termine per rispondere, allegati, luogo e data. Segnaposto per i dati personali.
5. Non chiedere e non scrivere password, codici SPID o dati della carta.
6. Per somme importanti, cause o situazioni dubbie consiglia un patronato, un CAF, un'associazione di consumatori o un avvocato.` },
  { id: 'allenamento', regioni: ['ragione'], nome: Tr('Allenarsi'), descrizione: Tr('Programmi di allenamento graduali secondo livello e obiettivo'), quando: p(`${T}(allenament\\p{L}*|allenarmi|scheda (di |per la )?palestra|programma (di )?(corsa|palestra|esercizi)|dimagrire|massa muscolare|correre (5|10|21) ?km)${E}`), mai: p(`${T}(ricordami|promemoria|chiamami)${E}`), istruzioni: Tr`1. Livello, giorni disponibili, attrezzi, dolori o patologie: usa ciò che sai, il resto supponilo prudente e scrivilo.
2. Tabella della settimana con esercizio, serie, ripetizioni o minuti, recupero. Riscaldamento e scarico compresi.
3. Progressione di quattro settimane: aumenta una sola variabile alla volta, circa il 10%.
4. Spiega in una riga l'esecuzione degli esercizi delicati e l'alternativa facile.
5. Dolore al petto, giramenti di testa o dolore articolare: fermarsi e sentire un medico. Con patologie, gravidanza o farmaci il medico va sentito prima.
6. Niente promesse di chili persi e niente diete estreme.` },
  { id: 'presentazione', nome: Tr('Preparare una presentazione'), descrizione: Tr('Scaletta, testi e note per presentazioni e discorsi'), quando: p(`${T}(presentazion\\p{L}*|slide\\p{L}*|diapositiv\\p{L}*|powerpoint|pptx?|discorso (per|di))${E}`), mai: p(`${T}lettera di presentazione${E}`), istruzioni: Tr`1. Rispetta il numero di diapositive chiesto, copertina compresa. Prima il messaggio: che cosa deve ricordare o fare il pubblico quando esce. Una frase.
2. Scaletta: problema, perché adesso, soluzione, prova, richiesta. Circa una diapositiva al minuto.
3. Ogni titolo è una frase che dice il messaggio, non un argomento: "Le vendite crescono solo online", non "Vendite".
4. Al massimo venti parole per diapositiva: il resto va nelle note di chi parla.
5. Per ogni numero indica il grafico più adatto e la fonte.
6. Consegna titolo, contenuto e note di ogni diapositiva; poi le tre domande difficili che faranno, con la risposta. Se chiede il file, creane uno solo con crea_documento (.pptx), con le note dentro ogni diapositiva ("Note: …"), e nella risposta non ripeterne il contenuto.` },
  { id: 'pagina-web', regioni: ['codice'], nome: Tr('Creare una pagina web'), descrizione: Tr('Creare pagine web, siti di una pagina e piccole app in HTML'), quando: p(`${T}(${F}|realizz\\p{L}*|progett\\p{L}*).{0,50}${T}(sito|pagina web|landing|pagina html|web ?app|portfolio)${E}`), istruzioni: Tr`1. Un solo file index.html con stile e codice dentro, senza librerie esterne, salvo richiesta diversa.
2. Contenuti veri o segnaposto evidenti tra parentesi quadre: non inventare recensioni, numeri o clienti.
3. Funziona dal telefono in su: caratteri da 16 px, righe sotto i 70 caratteri, contrasto alto, pulsanti da 44 px, titoli in ordine, testo alternativo alle immagini.
4. Una scelta di stile precisa, legata all'argomento: due caratteri, una tinta d'accento, spazi ampi. Evita sfumature viola e schede tutte uguali.
5. I moduli non fingono di inviare: di' che cosa manca per farli funzionare.
6. Salva nella cartella di lavoro, aprila e controlla che non ci siano errori. Di' dove si trova.` },
];
// Le stesse richieste, dette in inglese. < e > sono i bordi di parola.
const INGLESE = {
  'scrivere-mail': "(?:write|draft|reply to|answer|send|prepare).{0,40}<(?:e-?mail|mail|message to)>",
  'riassumere': "(?:summari[sz]e|summary|sum up|key points|main points|tl;?dr|in short what)",
  'correggere-testo': "(?:correct|proofread|improve|polish|fix|revise|reread).{0,40}<(?:text|sentences?|essay|letter|article|grammar|spelling|punctuation|draft)>",
  'tradurre': "(?:translate|translation)>|<(?:how do you say|say|write) .{0,60}<in (?:english|french|german|spanish|portuguese|italian|chinese|japanese|arabic|russian|romanian)",
  'confrontare-acquisti': "(?:which|what|should i).{0,40}<(?:buy|purchase|get)>|<(?:best|recommend|compare|worth|choose).{0,60}<(?:buy|purchase|phones?|smartphones?|laptops?|pc|computers?|tvs?|headphones|monitors?|nas|printers?|cars?|bikes?|tablets?|plans?|deals?|subscriptions?|appliances?|washing machines?|vacuums?|routers?|cameras?|watch(?:es)?)",
  'pianificare-viaggio': "(?:trips?|travel|itinerar(?:y|ies)|holidays?|vacations?|weekend in|day out|tour of|what to see|things to do in)",
  'cucinare': "(?:recipes?|cook(?:ing)?|bake|ingredients|what (?:can|should) i (?:cook|make for (?:dinner|lunch)|eat))",
  'menu-e-spesa': "(?:weekly menu|menu for the week|meal plan|meal prep|grocery list for)",
  'conti-di-casa': "(?:(?:household|family|monthly|personal) budget|monthly expenses|how much do i (?:spend|save)|mortgage payments?|split the (?:bills|expenses))",
  'fogli-e-dati': "(?:csv|excel|xlsx?|ods|spreadsheets?|pivot table|chart (?:from|of|with) (?:the )?data)",
  'scrivere-script': "(?:write|create|make|build|develop).{0,50}<(?:script|program|bot|function|tool|python automation)",
  'riordinare-file': "(?:tidy|organi[sz]e|sort|clean up|rename|duplicates?).{0,50}<(?:files?|folders?|downloads?|documents?|photos?|pictures?|desktop)",
  'diagnosi-pc': "(?:pc|computer|laptop|system|disk|wi-?fi|network|audio|sound|bluetooth|fans?|ram|graphics card)>.{0,60}<(?:slow|freez\\p{L}*|full|not working|doesn't work|won't (?:start|connect|turn on)|hot|overheat\\p{L}*|restart\\p{L}*|crash\\p{L}*|problems?|error)",
  'studiare': "(?:study|studying|exam|revise|revision|explain (?:to )?me|(?:give me|make me) (?:some |a )?(?:questions|quiz|flashcards|outline))",
  'curriculum': "(?:curriculum|cv|resume|cover letter|job interview|job application|linkedin profile)",
  'verbale': "(?:minutes|notes|transcript|summary).{0,40}<(?:meeting|call|assembly)",
  'post-social': "(?:post|caption|story|reel|hashtags?|script).{0,40}<(?:instagram|linkedin|facebook|tiktok|social|twitter|youtube)",
  'decidere': "(?:i (?:don't|do not) know (?:if|what|which|whether)|i'm torn|help me (?:decide|choose)|i (?:have|need) to (?:decide|choose)|pros and cons|should i .{3,80} or)",
  'verificare-notizia': "(?:is it true that|is this (?:true|a scam|fake)|fake news|hoax|fact[- ]?check|phishing|scam)",
  'pratiche-e-reclami': "(?:cancel (?:my )?(?:subscription|contract)|complaint|refund|warranty|dispute|tax return|permit|certificate of)",
  'allenamento': "(?:workout|training plan|gym (?:plan|routine)|lose weight|muscle mass|run (?:a )?(?:5|10|21) ?k)",
  'presentazione': "(?:presentation|slides?|slide deck|powerpoint|pptx?|speech (?:for|about))",
  'pagina-web': "(?:create|make|build|design|write).{0,50}<(?:website|web ?page|site|landing|html page|web ?app|portfolio)"
};
for (const s of PRONTE) if (INGLESE[s.id]) s.quando = p(`${s.quando.source}|${('<(?:' + INGLESE[s.id] + ')>').replaceAll('<', T).replaceAll('>', E)}`);
