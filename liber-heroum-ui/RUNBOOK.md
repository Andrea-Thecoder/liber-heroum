# liber-heroum-ui · Runbook

> Procedure operative e risoluzione dei problemi di **liber-heroum-ui** in ambiente di sviluppo locale. La produzione non è ancora definita.

|                                                       |                                                                       |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| **Ultimo aggiornamento**                              | 3 novembre 2026                                                       |
| **Per l'installazione e la descrizione del progetto** | vedi il [README](README.md)                                           |
| **Per il backend**                                    | vedi il [Runbook di liber-heroum-api](../liber-heroum-api/RUNBOOK.md) |

**Indice**

- [1. Panoramica operativa](#1-panoramica-operativa)
- [2. Avvio e arresto](#2-avvio-e-arresto)
- [3. Procedure ordinarie](#3-procedure-ordinarie)
- [4. Problemi noti](#4-problemi-noti)

---

## 1. Panoramica operativa

### Componenti

Il frontend gira fuori da Docker (`npm run dev`). Per funzionare servono Supabase Auth e il backend, che si gestisce dal [Runbook di liber-heroum-api](../liber-heroum-api/RUNBOOK.md).

| Servizio            | Cosa fa               | Dipende da                           | Controllo di stato                                                                      |
| ------------------- | --------------------- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| **liber-heroum-ui** | Interfaccia web (SPA) | Supabase Auth, liber-heroum-api      | Aprire la [home](http://localhost:5173)                                                 |
| Supabase Auth       | Login, token, ruoli   | –                                    | [Dashboard di Supabase](https://supabase.com/dashboard)                                 |
| liber-heroum-api    | API REST              | PostgreSQL, SeaweedFS, Supabase Auth | vedi il [Runbook di liber-heroum-api](../liber-heroum-api/RUNBOOK.md#2-avvio-e-arresto) |

Le porte sono nel [README › Mapping delle porte](README.md#mapping-delle-porte).

### Dove guardare i log

| Cosa               | Come                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Server di sviluppo | Console in cui gira `npm run dev`.                                                                               |
| Errori nel browser | Console degli strumenti per sviluppatori (F12). La scheda **Network** mostra le chiamate all'API e le risposte.  |
| Backend            | Vedi il [Runbook di liber-heroum-api › Dove guardare i log](../liber-heroum-api/RUNBOOK.md#dove-guardare-i-log). |

---

## 2. Avvio e arresto

### Avviare il progetto

**Prerequisiti**: vedi [README › Prerequisiti](README.md#prerequisiti).

1. Avviare il backend seguendo il [Runbook di liber-heroum-api › Avvio e arresto](../liber-heroum-api/RUNBOOK.md#2-avvio-e-arresto).

2. Avviare il frontend con i comandi di [README › Avvio in ambiente locale](README.md#3-avvio-in-ambiente-locale).

3. Controllare la console.

   Atteso: Vite stampa l'indirizzo locale `http://localhost:5173/`.

4. Verificare il frontend. Aprire la [home](http://localhost:5173) e usare il pulsante di accesso.

   Atteso: compare la pagina `/accedi`. Dopo il login si arriva alla schermata dei personaggi.

### Fermare il progetto

Fermare il server di sviluppo con `Ctrl+C`.

### Riavviare il progetto

Fermare il server con `Ctrl+C` e rilanciare `npm run dev`. Le variabili d'ambiente si leggono all'avvio: dopo ogni modifica a `.env` serve un riavvio.

---

## 3. Procedure ordinarie

### Aggiornare il contratto dell'API

Da fare quando il backend cambia endpoint o DTO. Con il backend acceso, dalla radice del frontend:

```bash
curl -o openapi/swagger.json http://localhost:8080/api/v1/liber-heroum-api/v3/api-docs
npm run api:generate
npm run check
```

Atteso: `src/lib/api/schema.d.ts` viene rigenerato e `npm run check` termina senza errori. Se ci sono errori di tipo, indicano dove adattare il codice.

Un messaggio d'errore nuovo del backend va tradotto in `src/lib/api/messages.ts`.

### Costruire e provare la build

```bash
npm run build
npm run preview
```

Atteso: la build termina senza errori e produce `build/`. L'anteprima è su `http://localhost:4173`.

La build è statica e ha il fallback `index.html`: un hosting deve servire `index.html` per ogni percorso.

### Verifica completa prima di un commit

```bash
npm run verify
```

Esegue in ordine: type check, lint, test unitari, build. Il comando si ferma al primo passo che fallisce: per i casi più comuni vedi «Build e test» nei [Problemi noti](#4-problemi-noti).

Atteso: il comando termina senza errori.

### Cambiare le variabili d'ambiente

Modificare `.env` e riavviare il frontend. Significato e valori: [README › Variabili d'ambiente](README.md#variabili-dambiente).

---

## 4. Problemi noti

### Installazione e avvio

| Sintomo                                                     | Causa probabile                                                              | Rimedio                                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm install` si ferma con un errore sulla versione di Node | Node precedente alla 22.17 (`engine-strict=true`).                           | Controllare `node --version` e usare Node 22.17 o successivo.                                   |
| Errore all'avvio sulle variabili d'ambiente                 | Il file `.env` manca o ha valori non validi (`src/lib/env.ts` li controlla). | `cp .env.example .env`, controllare i valori e riavviare.                                       |
| Vite parte su una porta diversa, per esempio `5174`         | La porta `5173` è occupata da un altro processo.                             | Chiudere il processo che usa `5173` e riavviare: il CORS dell'API accetta solo quell'indirizzo. |

### Accesso

| Sintomo                                                                                      | Causa probabile                                                                                                                 | Rimedio                                                                                                                                                            |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dopo il login si torna alla home con un messaggio in basso a destra, o compare la pagina 403 | L'app ha chiamato `POST /me` e non è andata, oppure l'account non ha né `user` né `admin`: in questi casi disconnette l'utente. | Leggere il messaggio. Per 401, 403 o API che non risponde vedi il [Runbook di liber-heroum-api › Accesso e token](../liber-heroum-api/RUNBOOK.md#accesso-e-token). |
| Chiamate all'API bloccate da CORS nella console del browser                                  | Il frontend non gira su `http://localhost:5173`, l'unica origine ammessa dall'API, oppure il backend è spento.                  | Usare la porta `5173` e controllare il backend: [Runbook di liber-heroum-api › Avvio e arresto](../liber-heroum-api/RUNBOOK.md#2-avvio-e-arresto).                 |
| 401 su tutte le chiamate all'API                                                             | Il token è scaduto, o frontend e backend usano due progetti Supabase diversi.                                                   | Vedi il [Runbook di liber-heroum-api › Accesso e token](../liber-heroum-api/RUNBOOK.md#accesso-e-token).                                                           |

### Build e test

| Sintomo                                                                        | Causa probabile                                           | Rimedio                                                                    |
| ------------------------------------------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run check` dà errori di tipo dopo un cambio nel backend                   | Il contratto dell'API e `schema.d.ts` non sono allineati. | Vedi [Aggiornare il contratto dell'API](#aggiornare-il-contratto-dellapi). |
| I test dei componenti (`*.svelte.spec.ts`) non partono perché manca il browser | Chromium di Playwright non è installato.                  | `npx playwright install chromium`. `npm run test:e2e` li scarica da solo.  |
| `npm run test:e2e` non parte                                                   | La porta `4173` è occupata.                               | Chiudere il processo che la usa.                                           |

### Interfaccia

| Sintomo                               | Causa probabile                     | Rimedio                                   |
| ------------------------------------- | ----------------------------------- | ----------------------------------------- |
| Un errore dell'API compare in inglese | Il messaggio non è ancora tradotto. | Aggiungerlo in `src/lib/api/messages.ts`. |
