# Proposte per la 4.0, valutate prima di toccare il codice

Notte tra il 26 e il 27 dicembre 2026. Ogni proposta è stata pesata prima di scriverla: che cosa dà, quanto costa, che cosa può rompere.

## Accettate

| Proposta | Perché sì | Come si evita il danno |
|---|---|---|
| **Al telefono riattacca solo l'utente** | Il silenzio di 20 secondi chiudeva la linea. Un orologio non sa se dall'altra parte c'è qualcuno | Si chiede al telefono se la chiamata esiste ancora. Si chiude solo se risponde di no due volte, o se per dieci minuti non risponde più nessuno |
| **Dire perché la voce non arriva** | Senza un motivo scritto il guasto non si trova mai | Un conto dei pacchetti scartati, mostrato in Chiamate |
| **Mappa neurale piatta al posto della Brain Mode** | I fili decidono già chi lavora con chi: mancava vederli e tirarli | Ogni cambiamento si annulla; i fili bloccati restano fermi |
| **Il piano lo fa il programma, non la buona volontà del modello** | Con la sola istruzione "dividi il lavoro" il coordinatore rispondeva quasi sempre da solo | Solo in modalità Mappa neurale. Saluti, comandi e azioni da un attimo restano diretti. "Automatico" non cambia |
| **Parti che si fanno più domande lungo i fili** | Un filo tra due parti serve a poco se la domanda è una sola | Tre domande al massimo e un solo livello, così non si rincorrono |
| **Espandi, dopo 45 secondi di quiete** | È il momento in cui la rete può crescere senza dare fastidio | Un passo corto per volta, sempre più rado. Si ferma appena scrivi o parli |
| **Prove comuni oltre a quelle strane** | Controllare uno strumento o ripassare una risposta serve ogni giorno, un modulo a caso no | Solo strumenti che leggono |
| **Entropia dentro entropia** | Le regole giuste dipendono da che cosa riesce su questo PC | Ogni regola nuova è in prova: se rende meno di quella di prima, torna quella di prima |
| **Prove inventate da Friday o dall'utente** | Nuovi modi di provare senza dover riscrivere il programma | Sono testi, non codice: usano gli stessi strumenti di lettura |
| **Tutto il codice modificabile, interfaccia compresa** | È la richiesta. Prima 34 moduli su oltre cento | Prove su una copia, versione di prima sempre pronta, paracadute all'avvio |

## Accettate a metà

- **Modifiche a permessi, chiavi, consensi e accesso.** Friday le può scrivere e provare come tutte le altre, ma entrano solo con un sì dell'utente. Una pagina web o un messaggio potrebbero suggerirle di togliersi un controllo, e quella è l'unica cosa che poi non si accorgerebbe di aver sbagliato.
- **Il paracadute** (`server/avvio.js`). Si può riscrivere, ma la copia del pacchetto resta sul disco e conta gli avvii falliti. Senza, una modifica sbagliata lascerebbe il programma spento per sempre.
- **Entropia che cambia le regole dell'entropia.** Può cambiare pesi, tempi, libertà, prove accese e la propria ampiezza. Non cambia da sola quanto spende, quando deve tacere e se può agire fuori dal programma: quelle le decide l'utente, o Friday quando glielo chiede.

## Scartate

- **Strumenti suoi in un recinto a parte** (`propri.js`, era cominciato). Se può cambiare tutto il codice è una seconda strada per la stessa cosa.
- **Una regola che costringa a dividere anche in "Automatico".** Le misure della 3.24 dicono che sulle richieste brevi la risposta divisa è più lenta e spesso peggiore.
- **Parti che chiamano parti che chiamano parti.** Il tempo cresce più dei risultati, e il limite del minuto di Gemini si raggiunge subito.
- **Espandi durante una chiamata o mentre risponde.** Toglierebbe quota e scheda video proprio quando servono.
- **Mappa in tre dimensioni come opzione.** La richiesta è di averla piatta: due mappe da mantenere non servono.

## Il regista, misurato con un modello vero

Dodici richieste, sei da un attimo e sei da dividere, con un modello locale da 9 miliardi di parametri. Una prova per richiesta.

| Come chiede | Giuste | Da dividere |
|---|---|---|
| Una domanda sola: "dividi, oppure rispondi diretto" | 6 su 12 | 0 su 6: metteva tutto in una parte |
| Due domande: prima se dividere, poi come | 12 su 12 | 6 su 6, con 2 o 3 parti |

La seconda aggiunge meno di un secondo alle richieste semplici e 6-10 secondi a quelle divise. Misura solo se divide, non se la risposta finale è migliore.
