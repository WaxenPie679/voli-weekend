# DoVai · Ricerca voli

Questo è il motore di DoVai. Cerca i voli weekend più economici (diretti Ryanair e Wizz Air) da quattro bacini e pubblica i risultati in due posti:

- il **sito dovaivoli.it**, privato con password;
- la **vecchia webapp «Voli Weekend»**, che dà le notifiche sull'iPhone e segue le tratte.

Tutto ciò che non è codice (brand, business plan, testi, cruscotto, studi, deck) sta nell'altro repository, **Voli Weekend Servizio** (cartella `../Voli Weekend Servizio`, privato). Quello è la cabina di regia.

## Le regole della ricerca

- Bacini e aeroporti:
  - Puglia: BRI e BDS;
  - Milano e Bergamo: MXP, LIN e BGY;
  - Roma: FCO e CIA.
- Orari: andata il venerdì dalle 18:00 o il sabato, ritorno la domenica con arrivo entro le 23:59.
- Solo voli diretti, fino a 400 € andata e ritorno, 1 adulto, bagaglio a mano piccolo.
- Periodo: i prossimi 13 weekend. Dal 4° al 12° mese e i weekend lunghi li dà lo storico notturno.

## Come gira

```
Ryanair, Wizz (API pubbliche, vedi docs/sources.md)
      │
      ▼
GitHub Actions ──scrive──▶ rami dati ──letti da──▶ sito dovaivoli.it (Cloudflare Pages)
                                                └▶ vecchia webapp (GitHub Pages) + notifiche iPhone
```

| Lavoro (cartella `.github/workflows/`) | Cosa fa | Quando (ora UTC) | Dove scrive |
|---|---|---|---|
| `direct.yml` | Ricerca diretti per i 4 gruppi (puglia, milano, bergamo, roma) | ogni 15 minuti, a :07 :22 :37 :52 | ramo `data` |
| `tracking.yml` | Controlla le tratte seguite (issue GitHub) e manda gli avvisi di ribasso | ogni 2 ore, a :23 | ramo `data` |
| `history.yml` | Storico prezzi dei prossimi 12 mesi, riepilogo per tratta, file Premium | ogni notte alle 03:41 | rami `history*` e `summary*` |
| `sito.yml` | Test, preparazione e pubblicazione del sito su Cloudflare Pages `dovai` | ogni ora a :41 e a ogni modifica su `main` | Cloudflare |
| `health.yml` | Check-up: scrive su Telegram solo se qualcosa non va | ogni giorno alle 06:13 | Telegram |
| `pages.yml` | Pubblica la vecchia webapp (`web/`) | a ogni modifica di `web/` | GitHub Pages |
| `test.yml` | Esegue tutti i test | a ogni push e PR | — |
| `keepalive.yml` | Riattiva i lavori programmati (GitHub li spegne dopo 60 giorni senza attività) | il 1° del mese | — |
| `pulizia-cloudflare.yml` | Cancella le vecchie anteprime su Cloudflare | a mano | Cloudflare |

**I rami dati** (`data`, `history`, `history-milano`, `history-roma`, `history-bergamo`, `summary*`) contengono solo dati scritti dai lavori. Non vanno toccati a mano. Il gruppo puglia usa i nomi senza suffisso.

**Attenzione:** GitHub non garantisce gli orari programmati. Con i lavori molto frequenti a volte li salta o li ritarda per ore, come è successo l'1/12/2026. Se il check-up segnala «dati fermi», si rilanciano a mano da Actions → workflow → *Run workflow*.

## Le cartelle

| Cartella | Cosa c'è |
|---|---|
| `src/` | Il motore. `run.js` cerca i voli, `sources/` contiene i collegamenti a Ryanair e Wizz, `gruppi.js` i bacini, `filter.js` le regole, `alerts.js`, `push.js` e `telegram.js` gli avvisi, `health.js` il check-up. In `history/` c'è lo storico, in `tracking/` le tratte seguite. |
| `sito/` | Il sito dovaivoli.it. `build.js` lo prepara in `sito/dist/` (non va su git). Poi ci sono `pagine/` (home, bacino, storico, premium…), `parti/` e `statico/`, e le impostazioni: `config.js` (privato sì/no, Kiwi) e `titolare.js`. |
| `functions/` | Le funzioni Cloudflare del sito: il contatore delle visite (database D1 `dovai-numeri`) e la tua pagina `/numeri/`. |
| `web/` | La vecchia webapp «Voli Weekend»: elenco voli, tratte seguite, storico e notifiche. `DESIGN.md` e `PRODUCT.md` (nella radice) la descrivono. |
| `scripts/` | Gli attrezzi: `serve.js` (anteprima locale), `prepare-*`/`publish-*` (leggono e scrivono i rami dati dentro i lavori), `icons.mjs` (rifà le icone della webapp), `prova-profilo.mjs` (prova Gratis/Premium nel browser). |
| `test/` | I test automatici (`npm test`). |
| `docs/` | `sources.md` (come funzionano le API). In `archivio/` ci sono i piani e i progetti delle funzioni già fatte. |
| `data/` | Una copia locale dei dati per le prove. Non va su git. |
| `.secrets/` | Chiavi locali. Non va su git e non si tocca. |

## Comandi

```bash
npm install
npm test            # tutti i test
npm run sito:vedi   # prepara il sito e lo apre su http://127.0.0.1:5190
npm run serve       # vecchia webapp su http://127.0.0.1:5190 (con ?sample=1 usa i dati di esempio)
npm run direct      # ricerca Ryanair + Wizz in ./data
npm run tracking    # tratte seguite
npm run history     # storico prezzi in ./history
npm run summary     # riepilogo per tratta in ./summary
```

La porta 5180 è di SMOT: non usarla mai.

**Vecchia webapp sull'iPhone:** apri l'indirizzo GitHub Pages in Safari, poi Condividi → **Aggiungi alla schermata Home**.

## Sito dovaivoli.it

**Privato (dal 25/11/2026).** In `sito/config.js` c'è `PRIVATO = true`. Ogni pagina chiede una password e i motori di ricerca restano fuori (`robots.txt` e `noindex`). Le pagine legali non nominano il titolare.

La password sta su GitHub nel segreto `SITO_PASSWORD`, con un nome utente qualsiasi. Nel sito pubblicato finisce solo l'impronta della password. Senza il segreto il sito resta chiuso a tutti.

**Per aprirlo al pubblico** servono due passi:

1. In `sito/config.js` metti `PRIVATO = false`.
2. In `sito/titolare.js` scrivi `nome` e `citta`.

Se uno dei due campi è vuoto, la pubblicazione si rifiuta di partire. Su GitHub il giro resta verde, con l'avviso «Mancano nome e città del titolare».

**Segreti e variabili su GitHub:**

- Segreti:
  - `CLOUDFLARE_API_TOKEN`, con il permesso «Cloudflare Pages · Edit»;
  - `CLOUDFLARE_ACCOUNT_ID`;
  - `SITO_PASSWORD`;
  - quelli di Telegram e delle notifiche.
- Variabile: `CF_BEACON`, che serve a Web Analytics.
- Affiliazione Kiwi: quando avrai l'id, scrivilo in `KIWI_AFFILIATO` dentro `sito/config.js`. Finché è vuoto, il sito non parla di link affiliati.

## Fonti

Le API di Ryanair e Wizz sono pubbliche ma non ufficiali (vedi `docs/sources.md`). Se una smette di rispondere, il check-up lo segnala e l'altra continua a lavorare.
