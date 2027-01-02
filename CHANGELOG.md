# Changelog

Le modifiche rilevanti di **Liber Heroum** (backend e frontend) vengono annotate in questo file. Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/).

## [Non rilasciato]

### Aggiunto

- Frontend: ogni strumento della barra di scrittura ha una scorciatoia, mostrata con il nome passando il mouse sul pulsante e adattata al sistema (Ctrl su Linux e Windows, ⌘ su Mac). Nuove: Ctrl+K parola chiave, Ctrl+Alt+C colore del testo, Ctrl+Alt+R linea di separazione.
- Frontend: le parole chiave si leggono meglio, con un alone giallo e una chiavetta al posto del fondo scuro con la riga.
- Backend: `GET /limits`, pubblico, con i limiti applicati a piani, diari (anche le parole chiave), storie, file e immagini del feedback.
- Backend: parole chiave nelle pagine dei diari e ricerca `GET /pages?keyword=...` in tutti i diari dell'utente o in uno solo, con la data dell'ultima modifica del testo (migrazione `V1.3`).
- Frontend: nell'editor del diario il tasto con la chiave segna il testo scelto come parola chiave; dalla lista dei diari si cerca in tutti i diari, con un tasto che porta alla pagina. Una parola chiave a fine pagina non si spezza: passa intera alla pagina dopo.
- Tendina «Parole chiave del diario» sotto il libro (`GET /diaries/{diaryId}/keywords`): una parola per riga, in ordine alfabetico, con i numeri delle pagine da premere e una ricerca che vale solo per quel diario.
- Frontend: tutorial interattivo in cinque capitoli («Primi passi», «Il diario», «La storia», «Le schede», «Account»). Il primo è proposto una volta sola al primo ingresso; tutti si avviano dalla nuova pagina «Guida», nel menu dell'account, che segna quelli completati. Durante un passo si può usare solo quello che il passo chiede; si esce quando si vuole. Le azioni si possono saltare: il capitolo prosegue a parole dove non c'è niente da mostrare.
- Frontend: la pagina Privacy dice durata e cancellazione di tema, accesso e tutorial.
- Icona del sito con il sigillo e la penna, al posto di quella di SvelteKit; nella schermata Home del telefono anche con le lettere L e H. Nei titoli delle pagine, nei testi, nelle email e nei PDF il separatore è il trattino.
- Frontend: «Torna alla home» nelle pagine di accesso, registrazione e verifica dell'email.
- Frontend: accanto al nome del sito e nei tondi di cera della home e delle pagine di accesso c'è il sigillo con la penna e le lettere L e H, al posto della penna generica.
- Frontend: anteprima con titolo, descrizione e immagine quando si condivide un link; `sitemap.xml` con le pagine pubbliche. Nuova variabile `VITE_SITE_URL`.
- Frontend: link «Salta al contenuto» per chi usa la tastiera, controlli automatici di accessibilità con `axe-core` e nomi dei pulsanti dell'ordinamento e dei titoli uguali al testo che si vede. Il menu della home passa al burger sotto i 1100 px, così non va più su due righe.
- Frontend: etichetta «Beta» accanto al nome del sito e avviso nella home e nella registrazione.
- Frontend: intestazioni di sicurezza del sito, generate a ogni build. La Content-Security-Policy è in modalità prova: segnala nella console senza bloccare. Nuova variabile `VITE_STORAGE_URL`. `robots.txt` esclude le pagine di accesso e quelle private.
- Backend: accesso con Supabase Auth, con `SUPABASE_URL` e `SUPABASE_SECRET_KEY` dall'ambiente.
- Frontend: login, registrazione, verifica email, recupero e cambio password con pagine nostre e Supabase Auth. Si entra con l'email. Nuove variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Backend pronto per la produzione su Railway: `Dockerfile`, profilo `prod` (database Supabase con TLS verificato, bucket S3 di Railway, Swagger spento) e controlli `/livez` e `/readyz`.
- Limiti del piano gratuito controllati dal backend a ogni creazione: 3 personaggi (personaggi e master insieme), 3 diari per personaggio, 1 scheda PDF per personaggio; il premium non ha limiti di personaggi e diari e ha 10 schede per personaggio. Valori configurabili (`app.plan.*` nel backend, `VITE_FREE_*` e `VITE_PREMIUM_*` per i numeri mostrati nella pagina Piani).
- Spazio per i file per account (100 MB nel gratuito, 5 GB nel premium, `app.plan.*.max-storage`): il backend calcola lo spazio usato da immagini e PDF dell'account e blocca i caricamenti oltre il limite; una sostituzione che non fa crescere lo spazio passa sempre. Il profilo mostra lo spazio usato con una barra.
- Card "Hai raggiunto il limite" al posto di "Nuovo personaggio", "Nuovo diario" e "Nuova scheda" quando il piano dell'utente è al limite, con il numero ammesso e cosa fare per crearne un altro.
- Metriche del backend: endpoint `/actuator/prometheus`, Prometheus e Grafana nel `docker-compose` con la dashboard **Liber Heroum API** (richieste, tempi di risposta p95, errori, memoria, CPU, connessioni al database).

### Rimosso

- Tag delle pagine: post-it, filtro "Cerca per tag" nella lista dei diari, `PUT /pages/{id}/tag`, `GET /diaries/{diaryId}/tags` e limiti `maxTags` e `maxTagLength` di `GET /limits`. Al loro posto ci sono le parole chiave. La migrazione `V1.4` elimina la tabella `diary_page_tag` con i tag già scritti.
- Variabili `VITE_FREE_*`, `VITE_PREMIUM_*` e `VITE_MAX_BACKGROUND_CHARS`: i limiti arrivano dal backend.
- Keycloak: provider, estensione, tema, realm, container (anche Mailpit) e librerie. L'accesso è solo di Supabase Auth, anche in locale.
- Email degli utenti dal database (`app_user.email`, migrazione `V1.2`) e da `GET /me`: sta solo in Supabase. Il profilo la legge dalla sessione, la copia dei dati dal token.
- Variabili `VITE_KEYCLOAK_*` e `VITE_THEME_COOKIE_DOMAIN`.

### Corretto

- Diario: una pagina non salva più testo di quanto ne mostra. Se la pagina e la successiva sono piene non si scrive altro e un avviso lo dice; un testo incollato troppo lungo si taglia allo spazio libero. Prima la riga che passava a una pagina 100 piena andava persa.
- Diario: «Annulla» nella pagina che aveva appena ricevuto una riga da quella prima la cancellava.
- Diario: se la connessione cade mentre del testo passa da una pagina alla successiva, quel testo non può più mancare da entrambe. Le pagine legate si salvano insieme, tutte o nessuna (`PATCH /diaries/{diaryId}/pages`), anche dopo aver chiuso il browser.
- Diario e Background: un salvataggio riuscito proprio mentre si chiudeva il browser diventava un falso conflitto alla riapertura.
- Diario: di più pagine nuove scritte senza rete tornava solo la prima se si chiudeva il browser prima del salvataggio. Ora tornano tutte, in ordine.
- Diario: se un salvataggio arrivava al server ma la risposta si perdeva, il testo scritto dopo su una pagina nuova andava perso o si duplicava, e su una pagina già salvata compariva un falso conflitto.
- Diario: con una pagina eliminata altrove e una pagina nuova da salvare, «Tieni la mia versione» ripeteva il conflitto senza fine.
- Diario: testo duplicato dopo aver aperto una pagina che non stava più nel foglio; due pagine nuove che si scambiavano di posto; doppia domanda per due pagine legate in conflitto.
- Ricerca per parola chiave: i risultati si aggiornano quando un diario viene eliminato o rinominato. Nelle liste «Mostra altri» non mescola più i risultati mentre cambia il filtro.
- Eliminando l'account restavano nel browser le note delle pagine da risistemare (`lh.crowded:*`).
- «Esci» cancellava il testo non ancora salvato senza dirlo. Ora prima lo salva e, se non riesce, chiede.
- Un paragrafo diviso fra due pagine del diario torna intero quando il testo si sposta: prima ogni passaggio lasciava un paragrafo in più. Vale per i paragrafi divisi da questa versione in poi.
- Frontend: scrivendo a metà di una pagina piena il cursore resta dove si scrive. Prima saltava alla pagina successiva insieme al testo spostato, e sul telefono il libro girava pagina.
- Backend: il pacchetto per la produzione (jar) non trovava le entity del database e ogni richiesta di un utente rispondeva 500. Ora le trova e, se mancassero, il backend non parte.
- Eliminando l'account gli altri dispositivi restavano dentro e al ricaricamento il backend creava un profilo vuoto. Ora il profilo si crea solo se l'account esiste ancora su Supabase, e gli altri dispositivi escono da soli alla prima richiesta che non trova più i dati o quando si torna sulla scheda.
- Diario e Background: il testo non salvato si recupera alla riapertura, con un avviso. Se la stessa pagina o storia è stata modificata altrove, si sceglie tra versione salvata e propria versione. Due schede aperte sullo stesso diario non si prendono più il testo a vicenda.
- Cambio e recupero password: se la password è cambiata ma gli altri dispositivi non si scollegano, l'app lo dice invece di mostrare un errore generico.

### Modificato

- Frontend: testi rivisti. L'app parla in forma impersonale, le attese dicono "in corso", FAQ, Piani, Contatti, Feedback e Privacy hanno un tono professionale, la storia del personaggio si chiama sempre "La storia". La FAQ sulla connessione dice che il testo non salvato resta sul dispositivo e torna alla riapertura del diario.
- Frontend: tutorial e FAQ dicono che numero di personaggi, diari, schede e spazio variano in base al piano. Nella pagina Piani «Parole chiave e ricerca nei diari» prende il posto dei tag.
- Frontend: i limiti mostrati nel sito arrivano da `GET /limits` e i testi li richiamano con un segnaposto; se l'API non risponde valgono i valori predefiniti, che un test confronta con quelli del backend.
- Registrazione in due passi: prima i dati, poi la password.
- Il link di conferma dell'email conferma subito, senza un secondo clic. Se è scaduto o già stato usato, la pagina lo dice. In entrambi i casi si torna da soli alla home.
- Le password nuove devono avere almeno 11 caratteri con minuscole, maiuscole, numeri e simboli (registrazione, recupero e cambio); le regole sotto il campo si spuntano mentre si scrive, come "Le due password coincidono". Le password già in uso continuano a funzionare.
- FAQ riscritte e allineate all'app: esportazione dei dati, limiti dei piani, connessione che cade.
- Privacy ridotta alle informazioni richieste dalla legge e corretta sulle bozze: dopo una disconnessione il testo non salvato può non tornare.
- Privacy: indicate le copie di sicurezza del database, cifrate, conservate su GitHub per 15 giorni.
- Privacy: indicati i fornitori (Supabase, Railway, Google) e dove stanno i dati: conservati nell'Unione europea, con il server dell'app in California.
- Actuator del backend spostato sulla porta interna `8081`: l'health ora è `http://localhost:8081/actuator/health` (prima `http://localhost:8080/api/v1/liber-heroum-api/actuator/health`); `/actuator/metrics` non è più esposto, gli stessi numeri sono in `/actuator/prometheus`.

- Il prodotto si chiama **Liber Heroum** ("Le cronache dei tuoi eroi"): rinominati testi e titoli dell'app, pagine di login ed email di Keycloak (sigillo "LH"), nomi visualizzati nel realm, titolo dell'API e nome del file dell'esportazione dei dati. Rinominati anche i nomi tecnici: cartelle `liber-heroum-api` e `liber-heroum-ui`, package `it.liberheroum`, realm `liber-heroum-dev`, client e audience di Keycloak, database, percorso dell'API (`/api/v1/liber-heroum-api`), tema ed estensione di Keycloak, cookie del tema (`lh-theme`) e archivio delle bozze nel browser (il tema scelto e le bozze non salvate si perdono una volta).
