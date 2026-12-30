# Changelog

Le modifiche rilevanti di **Liber Heroum** (backend e frontend) vengono annotate in questo file. Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/).

## [Non rilasciato]

### Aggiunto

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

- Keycloak: provider, estensione, tema, realm, container (anche Mailpit) e librerie. L'accesso è solo di Supabase Auth, anche in locale.
- Email degli utenti dal database (`app_user.email`, migrazione `V1.2`) e da `GET /me`: sta solo in Supabase. Il profilo la legge dalla sessione, la copia dei dati dal token.
- Variabili `VITE_KEYCLOAK_*` e `VITE_THEME_COOKIE_DOMAIN`.

### Corretto

- Backend: il pacchetto per la produzione (jar) non trovava le entity del database e ogni richiesta di un utente rispondeva 500. Ora le trova e, se mancassero, il backend non parte.
- Eliminando l'account gli altri dispositivi restavano dentro e al ricaricamento il backend creava un profilo vuoto. Ora il profilo si crea solo se l'account esiste ancora su Supabase, e gli altri dispositivi escono da soli alla prima richiesta che non trova più i dati o quando si torna sulla scheda.
- Diario e Background: il testo non salvato si recupera alla riapertura, con un avviso. Se la stessa pagina o storia è stata modificata altrove, si sceglie tra versione salvata e propria versione. Due schede aperte sullo stesso diario non si prendono più il testo a vicenda.
- Cambio e recupero password: se la password è cambiata ma gli altri dispositivi non si scollegano, l'app lo dice invece di mostrare un errore generico.

### Modificato

- Registrazione in due passi: prima i dati, poi la password.
- Il link di conferma dell'email conferma subito, senza un secondo clic. Se è scaduto o già stato usato, la pagina lo dice. In entrambi i casi si torna da soli alla home.
- Le password nuove devono avere almeno 11 caratteri con minuscole, maiuscole, numeri e simboli (registrazione, recupero e cambio); le regole sotto il campo si spuntano mentre si scrive, come "Le due password coincidono". Le password già in uso continuano a funzionare.
- FAQ riscritte e allineate all'app: esportazione dei dati, limiti dei piani, connessione che cade.
- Privacy ridotta alle informazioni richieste dalla legge e corretta sulle bozze: dopo una disconnessione il testo non salvato può non tornare.
- Privacy: indicate le copie di sicurezza del database, cifrate, conservate su GitHub per 15 giorni.
- Privacy: indicati i fornitori (Supabase, Railway, Google) e dove stanno i dati: conservati nell'Unione europea, con il server dell'app in California.
- Actuator del backend spostato sulla porta interna `8081`: l'health ora è `http://localhost:8081/actuator/health` (prima `http://localhost:8080/api/v1/liber-heroum-api/actuator/health`); `/actuator/metrics` non è più esposto, gli stessi numeri sono in `/actuator/prometheus`.

- Il prodotto si chiama **Liber Heroum** ("Le cronache dei tuoi eroi"): rinominati testi e titoli dell'app, pagine di login ed email di Keycloak (sigillo "LH"), nomi visualizzati nel realm, titolo dell'API e nome del file dell'esportazione dei dati. Rinominati anche i nomi tecnici: cartelle `liber-heroum-api` e `liber-heroum-ui`, package `it.liberheroum`, realm `liber-heroum-dev`, client e audience di Keycloak, database, percorso dell'API (`/api/v1/liber-heroum-api`), tema ed estensione di Keycloak, cookie del tema (`lh-theme`) e archivio delle bozze nel browser (il tema scelto e le bozze non salvate si perdono una volta).
