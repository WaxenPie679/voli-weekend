# Storico prezzi e profilo Premium d'esempio · piano di realizzazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sul sito privato dovaivoli.it ci sono la pagina `/storico/` e un interruttore «Gratis / Premium · esempio» che mostra il Premium con i dati veri e si aggiorna da solo ogni notte.

**Architecture:**
- La raccolta notturna produce un riepilogo dello storico per ogni gruppo.
- La build oraria del sito (`sito/build.js`) scarica riepiloghi e `premium*.json` e li riduce in file statici sotto il dominio: `storico/indice.json`, `storico/tratte/*.json`, `premium.json`.
- Nel browser, `profilo.js` decide il profilo e lo segna su `<html data-profilo>`. `esplora.js` e `storico.js` leggono il profilo e caricano i dati Premium solo quando serve.
- Tutta la logica sta in moduli puri, testati in Node come `logica.js`.

**Tech Stack:** Node ≥ 24, ESM, `node --test`, HTML/CSS/JS senza framework, SVG a mano, GitHub Actions, Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-01-storico-e-profilo-premium-design.md`. Approvato da Bruno il 01/12/2026: leggerlo prima di ogni task.

## Global Constraints

- Solo dati veri: nessun grafico, prezzo o immagine d'esempio, da nessuna parte.
- Il profilo Premium dice sempre: «Stai guardando Premium d'esempio, con i dati veri. Premium non è ancora in vendita.» con il link «Torna a Gratis».
- In Gratis il sito è identico a oggi: lucchetti verso `/premium/`, nessun grafico in «Quando comprare».
- Testi delle sezioni: `Voli Weekend Servizio/testi/STORICO.md`, con le eccezioni scritte nella spec.
- Stato del profilo:
  - `?profilo=premium|gratis` vince ed è ricordato;
  - poi `localStorage['dovai-profilo']` (letture e scritture in try/catch);
  - poi `gratis`.
  - Senza JS: Gratis.
- Eventi del contatore: `profilo-premium` e `profilo-gratis`, una volta per caricamento di pagina.
- Il calcolo della soglia del 3% non cambia.
- Consiglio sul biglietto:
  - «Puoi aspettare: di solito sale da circa X settimane prima»;
  - «Compra: da qui di solito sale»;
  - «Il consiglio arriva tra circa N giorni» solo con `motivo === 'pochi-giorni'`, con N = 28 − giorni raccolti;
  - altrimenti «Nessuna salita chiara finora», oppure con `minimo-ora`: «Di solito non sale prima della partenza».
- Biglietti dai file notturni: «visto stanotte», oppure «visto il G mese» se il giorno non è oggi.
- Lo storico segue gli aeroporti di `BACINI` in `sito/config.js` (BRI, BDS, MXP, BGY, FCO, CIA): LIN resta fuori.
- `PROFILO_ESEMPIO` in `sito/config.js` (default `PRIVATO`). Con `false` niente interruttore, niente `premium.json` e niente link «Guarda com'è Premium».
- Ogni nuovo JS nel browser è versionato con `?v=${versione(...)}`, compresi i moduli importati da `esplora.js` e `storico.js`.
- Accessibilità:
  - interruttore `role="radiogroup"` con due `role="radio"` e `aria-checked`;
  - grafici `role="img"` con un `aria-label` che dice il dato chiave;
  - niente animazioni con `prefers-reduced-motion`.
- Stile: palette Limonaia, Gabarito / DM Sans / JetBrains Mono, frecce solo in mono (`sito/DESIGN.md`).
- Nessun servizio esterno nuovo. Tutti i file nuovi passano dal `_worker.js` della password.

## Review Focus

1. **Archiviazione bloccata** (Safari privato, `localStorage` che lancia un'eccezione): l'interruttore funziona lo stesso per la pagina, nessun errore. → test in Task 5.
2. **`?profilo=premium` ma `premium.json` non si carica**: il sito resta usabile in Gratis e la striscia dice «I dati Premium adesso non si caricano.». Non resta mai una pagina vuota. → test in Task 5.
3. **Bacino senza riepilogo** (Milano e Roma prima della prima notte, oppure un ramo mancante): `/storico/` dice «Lo storico di questo bacino parte stanotte.» e gli altri bacini funzionano. → test in Task 3.
4. **Stesso volo in `voli.json` e `premium.json`** (weekend dei primi 3 mesi): un solo biglietto, quello orario (più fresco). → test in Task 3.
5. **`?volo=<chiave>` di un volo solo Premium aperto in Gratis**: al posto di «nessun volo» compare il riquadro «Questo volo si vede con Premium» con il link «Guarda com'è Premium». → test in Task 5.

---

### Task 1: Riepilogo dello storico con motivo e basi di casa per gruppo

**Files:**
- Modify: `src/history/summary.js` (`risePoint`, `buildSummary`, `writeSummary`, CLI)
- Test: `test/history-summary.test.js`

**Interfaces:**
- Produces:
  - `riseReason(curve, rel) -> null | 'pochi-giorni' | 'poche-settimane' | 'minimo-ora' | 'nessuna-salita'`: null quando `risePoint` dà un numero;
  - `buildSummary(days, routes, { generatedAt, home })` con `home: string[]` (default `['BRI','BDS']`);
  - in ogni file tratta, `airlines[a].motivo`;
  - la CLI accetta `--home MXP,LIN`.

- [ ] **Step 1: test che falliscono**
  - `riseReason`: `rel 'prima'` → `'pochi-giorni'`;
  - meno di 8 settimane utilizzabili → `'poche-settimane'`;
  - minimo alla settimana 0 → `'minimo-ora'`;
  - nessun tratto sopra il +10% → `'nessuna-salita'`;
  - caso con `rise` numerico → `null`.
  - `buildSummary` con `home: ['FCO','CIA']` e tratta assente da routes `FCO-STN` → `city === 'STN'`; `STN-FCO` → `city === 'STN'`.
  - `buildSummary` mette `motivo` accanto a `rise` per ogni compagnia.
- [ ] **Step 2:** `node --test test/history-summary.test.js` → FAIL (`riseReason` non definita).
- [ ] **Step 3:** implementare.
  - `riseReason` ripete le condizioni di `risePoint` nello stesso ordine.
  - Ripiego della città: `home.includes(to) ? from : to`.
  - CLI: `--home` diviso per virgole; senza, legge `process.env.GRUPPO` e usa gli aeroporti del gruppo da `src/gruppi.js`, altrimenti BRI/BDS.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `feat(storico): motivo del consiglio e basi di casa per gruppo nel riepilogo`.

### Task 2: Riepiloghi notturni per tutti i gruppi

**Files:**
- Modify: `.github/workflows/history.yml`, `scripts/publish-summary.sh`
- Test: `test/sito/workflow.test.js` (oppure `test/history-workflow.test.js` se esiste già un posto per `history.yml`)

**Interfaces:**
- Produces: rami `summary` (puglia), `summary-milano`, `summary-bergamo`, `summary-roma`, ognuno con `index.json` e `<da>-<a>.json`.
- `publish-summary.sh <cartella> [branch]`, con branch di default `summary`.

- [ ] **Step 1: test che falliscono.** Leggendo `history.yml` come testo:
  - il passo con id `summary` non ha più la condizione `matrix.gruppo == 'puglia'`;
  - il passo di pubblicazione del riepilogo passa `summary${{ matrix.suffix }}`;
  - nessun `matrix.gruppo == 'puglia'` resta sui due passi del riepilogo.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** togliere le condizioni sul gruppo e passare il ramo a `publish-summary.sh`. Lo script usa `${2:-summary}` nel push e mantiene il push forzato del singolo commit orfano. Il nome del branch locale temporaneo diventa unico per ramo (`$2-pub`), così i gruppi in parallelo non si pestano. La regola «solo se `publish_history` è riuscito» resta.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** commit `ci(storico): riepilogo per ogni gruppo sul suo ramo`.

### Task 3: Dati dello storico e del Premium nella build del sito

**Files:**
- Create: `sito/storico-dati.js` (solo Node)
- Modify: `sito/config.js`, `sito/build.js` (`prepara`, `intestazioni`)
- Test: `test/sito/storico-dati.test.js`, `test/sito/build.test.js`; fixture in `test/sito/fixtures/storico/`

**Interfaces:**
- `config.js` riceve:
  - `RIEPILOGO_URL = 'https://raw.githubusercontent.com/WaxenPie679/voli-weekend/'`, a cui si aggiunge `<ramo>/<file>`;
  - per ogni bacino `riepiloghi` (puglia: `['summary']`; milano-bergamo: `['summary-milano','summary-bergamo']`; roma: `['summary-roma']`) e `premium` (`['premium.json']`, `['premium-milano.json','premium-bergamo.json']`, `['premium-roma.json']`);
  - `PROFILO_ESEMPIO = PRIVATO`.
- Produces:
  - `scaricaStorico({ cartella }) -> Promise<{ riepiloghi: {[ramo]: {index, tratte: {[chiave]: file}} | null}, premium: {[nome]: json | null} }>`. Con `cartella` legge `cartella/<ramo>/…` e `cartella/<nome>`, come `scaricaDati`.
    - Riepiloghi: scarica `index.json`, poi solo le tratte con origine fra gli aeroporti del bacino.
  - `indiceStorico(riepiloghi) -> { generato, bacini: [{ slug, nome, pronto, giorni, primoGiorno, ultimoGiorno, affidabilita, tratte: [{ o, d, citta, paese, compagnie }] }] }`.
    - `giorni` del bacino = il minimo dei suoi rami.
    - `pronto: false` se un suo ramo manca.
  - `trattaStorico(file) -> { o, d, citta, giorni, affidabilita, ultimoGiorno, compagnie: { [cia]: { curva, rise, motivo, voli } } }`: stessi dati del riepilogo, senza campi inutili.
  - `consigliPremium(riepiloghi) -> { [\`${o}-${d}|${cia}\`]: { rise, motivo, giorni } }`.
  - `voliPremium(premiumFiles, { adesso, voliOrari }) -> volo[]`.
    - Ogni volo ha la forma di `riduci()` (`k o d citta paese va ri cia p url w visto resta`) più `tipo: 'weekend'|'lungo'` e `fonte: 'notte'`.
    - `va`/`ri` si ricavano da `date` + `time` (`"HH:MM-HH:MM"`). Se l'arrivo ha l'ora minore della partenza, l'arrivo è il giorno dopo.
    - `p = Math.ceil(price)`; `cia` = compagnia dell'andata; `url` = `out.bookingUrl`; `visto` = `out.seenOn`; `citta` via `cittaPulita`.
    - Fuori: i voli sopra `PREZZO_MAX`, quelli già partiti, e i `weekend` la cui chiave `chiaveVolo` è già in `voliOrari`.
    - File con `generatedAt` più vecchio di 36 ore: ignorati.
- `prepara()`:
  - con `PROFILO_ESEMPIO` scrive `premium.json` = `{ generato, voli, consigli }`;
  - scrive sempre `storico/indice.json` e `storico/tratte/<o>-<d>.json`, per entrambe le direzioni;
  - dà un avviso per ogni ramo mancante;
  - `_headers`: cache breve (300 s) per `/premium.json` e `/storico/*`.

- [ ] **Step 1: test che falliscono** (fixture ridotte copiate dai rami veri: due tratte BRI, una FCO, un `premium.json` con un `weekend` e un `lungo`):
  - `voliPremium` converte l'entry `lungo` BRI→FCO del 12/12: `va[0] === '2026-12-12T17:55'`, `p === 30`, `tipo === 'lungo'`, `fonte === 'notte'`;
  - un `weekend` con la stessa `chiaveVolo` di un volo orario non compare (Review Focus 4);
  - arrivo dopo mezzanotte → `va[1]` il giorno dopo;
  - un file vecchio di 40 h dà zero voli;
  - `indiceStorico` con `summary-roma` a `null` → bacino roma `pronto === false`, puglia `pronto === true` (Review Focus 3);
  - milano-bergamo con 7 e 6 giorni → `giorni === 6`;
  - `consigliPremium` dà la chiave `'BRI-STN|ryanair'` con il `motivo` del riepilogo;
  - `build.test.js`: con `PROFILO_ESEMPIO` false non c'è `dist/premium.json`; con true c'è, insieme a `dist/storico/indice.json`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** implementare `sito/storico-dati.js` e collegarlo in `prepara()`. Se `scaricaStorico` fallisce, la build non si ferma: scrive un indice con i bacini `pronto: false`.
- [ ] **Step 4:** `npm test` → PASS, poi `node sito/build.js` con dati veri → nessun errore. Stampa le dimensioni di `premium.json` e di `storico/` (obiettivo: `premium.json` sotto 400 KB gzip, singola tratta sotto 30 KB).
- [ ] **Step 5:** commit `feat(sito): dati dello storico e del Premium d'esempio nella build`.

### Task 4: Profilo nel browser (logica pura)

**Files:**
- Create: `sito/statico/js/profilo-logica.js`
- Test: `test/sito/profilo-logica.test.js`

**Interfaces:**
- Produces:
  - `leggiProfilo(search: string, salvato: string|null) -> 'gratis'|'premium'`;
  - `daSalvare(search) -> 'gratis'|'premium'|null`: il valore dell'indirizzo, se c'è;
  - `consiglio(volo, consigli, adesso: Date) -> { tipo: 'aspetta'|'compra'|'attesa'|'nessuno', testo: string }`;
  - `vistoNotte(volo, adesso) -> string`: «visto stanotte» oppure «visto il 3 dic»;
  - `filtraTipo(voli, tipo: 'weekend'|'lungo')`: un volo senza `tipo` vale `weekend`.

- [ ] **Step 1: test che falliscono**
  - `leggiProfilo('?profilo=premium', 'gratis') === 'premium'`;
  - `leggiProfilo('', 'premium') === 'premium'`;
  - `leggiProfilo('', null) === 'gratis'`;
  - `leggiProfilo('?profilo=boh', null) === 'gratis'`.
  - `consiglio`, con `adesso = 2026-12-10` e andata il `2027-02-20` (10 settimane):
    - `rise: 4` → `{ tipo: 'aspetta', testo: 'Puoi aspettare: di solito sale da circa 4 settimane prima' }`;
    - `rise: 12` → `{ tipo: 'compra', testo: 'Compra: da qui di solito sale' }`;
    - `motivo 'pochi-giorni', giorni 20` → `'Il consiglio arriva tra circa 8 giorni'`;
    - `'nessuna-salita'` → `'Nessuna salita chiara finora'`;
    - `'minimo-ora'` → `'Di solito non sale prima della partenza'`;
    - tratta assente → `null`.
  - Andata e ritorno: il ritorno si guarda con la chiave `${d}-${o}|${cia}`. Se uno dei due è `compra`, vince `compra`. Altrimenti decide l'andata.
  - `vistoNotte({ visto: '2026-12-10' }, new Date('2026-12-10T15:00:00Z')) === 'visto stanotte'`.
- [ ] **Step 2:** `node --test test/sito/profilo-logica.test.js` → FAIL.
- [ ] **Step 3:** implementare (funzioni pure, nessun DOM).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** commit `feat(sito): logica del profilo Premium d'esempio e del consiglio`.

### Task 5: Interruttore, striscia e esploratore in Premium

**Files:**
- Create: `sito/statico/js/profilo.js` (DOM)
- Modify:
  - `sito/parti/intestazione.js`: interruttore e script di avvio in testa, che mette `data-profilo` prima che la pagina si veda, come `AVVIO_AEREO`;
  - `sito/parti/filtri.js`: il segmento «Weekend lungo» e la voce mesi hanno una versione Premium nascosta in Gratis;
  - `sito/parti/riquadri.js` e `sito/pagine/premium.js`: link «Guarda com'è Premium, con i dati veri» (`?profilo=premium`, `data-conta="profilo-premium"`);
  - `sito/statico/js/esplora.js`: carica `premium.json` in Premium, fonde le liste, filtra per tipo e mesi fino a 12, gestisce `?volo=` dei voli solo Premium;
  - `sito/statico/js/biglietto-html.js`: in Premium, la riga del consiglio e «visto stanotte»;
  - `sito/statico/js/logica.js`: `leggiFiltri` e `scriviFiltri` con `tipo` (`?tipo=lungo`), e `mesi` che in Premium arrivano a 12;
  - `sito/statico/js/conta.js`: `profilo-premium` e `profilo-gratis` in `UNA_VOLTA`;
  - `sito/pagine/comune.js`: `SCRIPT_PROFILO` versionato.
- Test: `test/sito/pagine.test.js`, `test/sito/logica.test.js`, `test/sito/conta.test.js`, e un controllo Playwright in `scripts/` (vedi Step 4).

**Interfaces:**
- Consumes: Task 3 (`/premium.json` = `{ generato, voli, consigli }`), Task 4 (tutte le funzioni).
- Produces:
  - evento DOM `document.dispatchEvent(new CustomEvent('dovai:profilo', { detail: { profilo } }))`, che `storico.js` ascolta;
  - `window.dovaiPremium()`, una Promise dei dati Premium in cache (null se il caricamento fallisce).

- [ ] **Step 1: test che falliscono**
  - `pagine.test.js`: con `PROFILO_ESEMPIO` ogni pagina ha `role="radiogroup"` con due `role="radio"`, e c'è il testo esatto della striscia; senza, non ci sono. In Gratis i lucchetti ci sono ancora.
  - `logica.test.js`:
    - `leggiFiltri(new URLSearchParams('tipo=lungo'), …)` → `tipo === 'lungo'`;
    - `scriviFiltri` omette `tipo=weekend`;
    - `filtra` con `tipo` tiene solo i voli di quel tipo.
  - `conta.test.js`: `daInviare('profilo-premium', …)` vale una volta sola per pagina.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** implementare.
  - Cambio profilo:
    - aggiornare `data-profilo`, salvare in try/catch;
    - `history.replaceState` per togliere/mettere `profilo` dall'indirizzo;
    - mandare l'evento al contatore;
    - ridisegnare l'esploratore dentro `document.startViewTransition` se c'è e il movimento è permesso.
  - Se `premium.json` fallisce: il profilo torna `gratis` e la striscia mostra «I dati Premium adesso non si caricano.» (Review Focus 2).
  - Con `?volo=` di un volo solo Premium in Gratis: il riquadro «Questo volo si vede con Premium» con il link `?profilo=premium` (Review Focus 5).
- [ ] **Step 4:** `npm test` → PASS. Poi `npm run sito:vedi` e uno script Playwright (`scripts/prova-profilo.mjs`, Chromium e WebKit) che:
  - apre `/?profilo=premium` → il segmento «Weekend lungo» è attivo e ci sono biglietti con `tipo lungo`;
  - torna a Gratis → i lucchetti ci sono;
  - con `localStorage` che lancia un'eccezione (`addInitScript`) → l'interruttore funziona senza errori in console (Review Focus 1);
  - intercetta `/premium.json` con un 500 → striscia di errore e lista Gratis.
  - Exit 0 se tutto passa.
- [ ] **Step 5:** commit `feat(sito): interruttore Gratis / Premium d'esempio con i dati veri`.

### Task 6: Pagina `/storico/`

**Files:**
- Create:
  - `sito/pagine/storico.js` (HTML preparato: apertura, scelta tratta, tre sezioni con stati vuoti);
  - `sito/statico/js/storico-logica.js` (pura: porting di `web/storico-view.js`, senza `HOME` fissa);
  - `sito/statico/js/storico.js` (DOM, grafici SVG).
- Modify:
  - `sito/build.js`: pagina in elenco;
  - `sito/parti/intestazione.js`: voce «Storico prezzi» nel menu;
  - `sito/parti/piede.js`: voce nel piede;
  - `sito/statico/js/biglietto-html.js`: link «Storico prezzi» sul biglietto aperto → `/storico/?da=<o>&a=<d>`;
  - `sito/pagine/servizio.js`: la sezione «Lo storico» rimanda alla pagina;
  - `sito/statico/css/sito.css`.
- Test: `test/sito/storico-logica.test.js`, `test/sito/pagine.test.js`

**Interfaces:**
- Consumes: `/storico/indice.json` e `/storico/tratte/<o>-<d>.json` (Task 3); `leggiProfilo`, `consiglio`, l'evento `dovai:profilo`, `window.dovaiPremium()` (Task 4–5).
- Produces (in `storico-logica.js`):
  - `rigaStato(indiceBacino, adesso) -> 'Dati raccolti da N giorni · aggiornato alle HH:MM'`;
  - `testoQuandoComprare(compagnia, giorni) -> string`: stesse frasi del consiglio, ma riferite alla tratta;
  - `weekendDaMostrare(voli, { profilo, tipo, adesso }) -> [{ w, voli, piuBasso }]`: 3 mesi in Gratis, 12 in Premium;
  - `piuEconomico(weekend) -> { w, p } | null`.
  - Da `web/storico-view.js` si riportano `priceDomain`, `curvePaths`, `stepPoints`, `upcomingDepartures`, `scale`, con gli stessi test adattati.

- [ ] **Step 1: test che falliscono**
  - `rigaStato({ giorni: 20, … }, …)` → `'Dati raccolti da 20 giorni · aggiornato alle 07:16'`;
  - `weekendDaMostrare` in gratis non ha weekend oltre 3 mesi da `adesso`; in premium ne ha fino a 12, e con `tipo 'lungo'` solo voli lunghi;
  - `pagine.test.js`: `/storico/` ha l'H1 «Storico dei prezzi dei voli del weekend», le tre sezioni e i testi di stato «Carico i prezzi…», «Lo storico adesso non si carica. Riprova tra un minuto.», «Lo storico di questo bacino parte stanotte.». In Gratis la sezione «Quando comprare» non ha `<svg`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** implementare.
  - «Quando partire»: i voli gratis da `/voli.json`, quelli Premium da `window.dovaiPremium()`.
  - «Un volo alla volta»: i `voli` della tratta, cioè la linea a gradini dei cambi di prezzo per la data scelta.
  - «Quando comprare» in Premium: la curva mediana con la fascia p25–p75, una per compagnia, e `testoQuandoComprare` sotto.
  - Grafici con `role="img"` e `aria-label` col dato chiave.
  - La tratta si sceglie da `?da=&a=`, altrimenti la prima tratta del bacino.
- [ ] **Step 4:** `npm test` → PASS. `npm run sito:vedi` e lo script Playwright di Task 5 esteso a `/storico/?da=BRI&a=STN`:
  - in Premium c'è un `svg[role=img]` in «Quando comprare»;
  - in Gratis non c'è;
  - nessun errore in console, Chromium e WebKit.
- [ ] **Step 5:** commit `feat(sito): pagina Storico prezzi con le tre sezioni`.

### Task 7: Rifinitura grafica, anteprima e verifica

**Files:** `sito/statico/css/sito.css` e i file toccati sopra, solo per l'aspetto.

- [ ] **Step 1:** rifinitura con la skill `impeccable:impeccable`:
  - interruttore, striscia, grafici e colonne grigie con lucchetto nello stile del sito (`sito/DESIGN.md`);
  - telefono a 375 px senza scorrimento orizzontale;
  - contrasti AA in Gratis e in Premium.
- [ ] **Step 2:** `npm test` e lo script Playwright → PASS.
- [ ] **Step 3:** push del ramo e `gh workflow run sito.yml --ref feat/storico-profilo-premium` → anteprima su https://prova.dovai.pages.dev. Verificare online HTML, CSS, JS e `premium.json`, poi fare una schermata della home e di `/storico/` in Gratis e in Premium, su telefono e computer.
- [ ] **Step 4:** aprire la PR verso main (senza unirla) e mandare a Bruno il link dell'anteprima. L'unione la decide Bruno dopo averla provata.
