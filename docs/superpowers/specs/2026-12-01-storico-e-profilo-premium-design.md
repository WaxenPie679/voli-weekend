# Storico prezzi e profilo Premium d'esempio sul sito DoVai · progetto

> 01/12/2026 · decisioni di Bruno in chat · bacheca DoVai: nuove attività #51–#56 dello stesso giorno.
> Testi: `Voli Weekend Servizio/testi/STORICO.md` (giro 5, 24/11), `HOME.md`, `BACINI.md`.

## Perché

Bruno potrebbe incontrare i primi investitori **già a dicembre 2026**. Il sito dovaivoli.it, privato con password, deve essere una **prova di concetto completa**: si deve vedere il prodotto vero che funziona, gratis e Premium, non dei segnaposto.

Oggi mancano due cose:
1. la pagina **Storico prezzi** (`/storico/`), che c'è solo come frase («Presto qui si vedrà…»);
2. un modo di **mostrare il Premium**. Oggi è una «porta finta» (lucchetto → «Premium non c'è ancora»).

## Obiettivi

- Pagina `/storico/` con le tre parti di `STORICO.md`: **Quando comprare**, **Un volo alla volta**, **Quando partire**.
- **Interruttore di profilo «Gratis / Premium · esempio»**, valido su tutto il sito. Fa vedere dal vivo cosa si sblocca con Premium.
- **Solo dati veri**, per tutti i bacini (Puglia, Milano e Bergamo, Roma).
- I dati sono incompleti (Puglia dal 12/11, gli altri bacini da circa il 24/11) e **si allungano da soli** ogni notte, senza interventi.
- Si dice sempre con onestà quanti dati ci sono: «Dati raccolti da N giorni».

## Non obiettivi

- Pagamenti veri, account e accesso. Premium resta non acquistabile: la pagina `/premium/` resta com'è, con «Premium non c'è ancora» e Avvisami.
- Tratte seguite e avvisi push sul sito. Restano nella webapp e non sono in questo lavoro.
- Pagine SEO (#44) e apertura al pubblico (#51).
- Cambiare il motore dei prezzi o la raccolta notturna, oltre a quanto serve per avere i riepiloghi di tutti i bacini.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Mostrare dati inventati, grafici d'esempio o numeri finti, anche in un angolo.
- Far credere che Premium si possa comprare: in profilo Premium dev'essere sempre chiaro che è un **esempio**.
- Rompere o rallentare la vista gratis di oggi: esploratore, biglietto del giorno, animazioni.
- Il giorno in cui il sito diventa pubblico, regalare il Premium a tutti senza una decisione. Vedi «Uscita pubblica».

## Scelte di Bruno

1. **Solo dati veri**, anche se incompleti: «per ora va bene che mostrino quello che abbiamo già».
2. **Dati serviti dal sito stesso (A).** La costruzione oraria del sito legge lo storico e i file Premium e li mette dentro dovaivoli.it, dietro la password. Niente chiamate a GitHub dal browser.
3. **Interruttore unico nella testata (A).** Il sito contiene già sia la parte gratis sia quella Premium, e l'interruttore cambia cosa si vede. Il sito ricorda la scelta, e un link `?profilo=premium` apre direttamente la versione Premium. Chi usa l'interruttore viene contato.

## Strade considerate

| | Strada | Pro | Contro | Esito |
|---|---|---|---|---|
| Dati | **A. Dal sito** (build oraria → file sotto `/storico/`) | stesso dominio e stessa password, niente servizi esterni, veloce | più lavoro nella build | **scelta** |
| Dati | B. Dal browser su raw.githubusercontent (come la webapp) | rapido | dipende da GitHub durante la demo; i dati escono dal sito privato | scartata |
| Profilo | **A. Interruttore nella testata, una pagina sola** | effetto «tocco e cambia», link condivisibile | il browser riceve anche i dati Premium | **scelta** |
| Profilo | B. Due versioni del sito (`/demo-premium/…`) | semplice | niente effetto dal vivo, pagine doppie | scartata |
| Quando comprare | grafico con le settimane che ci sono + consiglio solo quando i dati bastano | onesto, cresce da solo | all'inizio non c'è il consiglio | **imposto dai dati** |

## Come è fatto oggi (punti toccati)

- **Raccolta notturna** (`.github/workflows/history.yml`): per ogni gruppo (puglia, milano, bergamo, roma) pubblica i CSV del giorno sui branch `history`, `history-milano`, `history-bergamo`, `history-roma`, e `premium*.json` sul branch `data`.
- **Il riepilogo per i grafici** (`src/history/summary.js` → branch `summary`) oggi si fa **solo per la Puglia**. Contiene `index.json` e un file per tratta `<da>-<a>.json` con, per compagnia:
  - `curve`: righe `[settimane prima della partenza, mediana, p25, p75, n]`;
  - `rise`: la settimana oltre cui conviene comprare, oppure null;
  - `flights`: per ogni data di volo i cambi `[giorno, stato, prezzo]`.
  - In più `daysCollected` e `reliability` (prima < 28 gg ≤ crescita < 90 gg ≤ affidabile).
  - `rise` resta null finché `reliability` è `prima` e servono 8 settimane utilizzabili.
  - Il ripiego per il nome della città presume BRI/BDS come basi di casa.
- **I file Premium** (`premium.json`, `premium-milano.json`, …, sul branch `data`) hanno ogni notte, per tratta, il miglior andata e ritorno per weekend (`kind: weekend`) e per weekend lungo (`kind: lungo`) su 12 mesi. Il 01/12 erano aggiornati e coprivano dal 2026-12-05 al 2027-11-27.
- **Il sito** (`sito/build.js`, `sito/dati.js`): ogni ora scarica `direct*.json`, li riduce in `voli.json` (3 mesi, solo weekend) e fa le pagine. Lucchetti oggi:
  - segmento «Weekend lungo» → `/premium/`;
  - «Fino a 12 mesi con Premium» nei filtri (`sito/parti/filtri.js`);
  - riquadro Premium in home.
  - `data-conta="premium-lucchetto"` li conta.
- **La webapp** ha già una pagina storico completa (`web/storico.js`, `web/storico-view.js`): grafici SVG fatti a mano, logica pura separata dal DOM. Si riusa la logica e si riscrive l'aspetto nello stile del sito.

## Il progetto

### 1 · Dati

1. **Riepilogo per tutti i bacini.**
   - Il passo `summary` di `history.yml` gira per ogni gruppo.
   - Ogni gruppo pubblica il suo riepilogo, per esempio sui branch `summary`, `summary-milano`, `summary-bergamo`, `summary-roma`, con la stessa regola di oggi: solo se i dati del giorno sono pubblicati.
   - `summary.js` prende le basi di casa dal gruppo, non più BRI/BDS fissi.
   - Milano e Bergamo restano due gruppi di raccolta ma sul sito sono un solo bacino.
   - Il primo giro notturno dopo l'unione crea i riepiloghi mancanti. Fino ad allora quei bacini mostrano «Lo storico di questo bacino parte stanotte».
2. **Build del sito.** A ogni costruzione oraria:
   - scarica i riepiloghi e i `premium*.json`;
   - scrive `storico/indice.json` (bacini → tratte, giorni raccolti, affidabilità, ultimo giorno) e `storico/tratte/<da>-<a>.json` (riepilogo della tratta ridotto a quello che la pagina usa);
   - scrive **`premium.json` del sito**: i voli dei mesi 4–12 e tutti i weekend lunghi, ridotti nella stessa forma dei voli di `voli.json`, con il tipo `weekend` o `lungo`. I campi mancanti nei file Premium si lasciano vuoti, oppure si ricavano senza inventare nulla.
   - Se una fonte manca o è vecchia, la build non si ferma: la parte interessata dice che i dati non ci sono, come già fa per i bacini senza dati freschi.
3. **Aggiornamento automatico.** Nessun passo a mano. La notte arrivano i dati nuovi e la build dell'ora dopo li pubblica. Il conteggio dei giorni e l'affidabilità crescono da soli. Il consiglio «quando comprare» compare da solo quando i dati bastano: per la Puglia, circa 28 giorni dal 12/11, quindi verso il 10/12.

### 2 · Profilo Gratis / Premium · esempio

- **Dove:** nella testata di ogni pagina c'è un interruttore a due voci, **Gratis** e **Premium · esempio**, con l'aspetto dei segmenti già usati nei filtri.
- **Stato:**
  - `?profilo=premium` (o `gratis`) nell'indirizzo vince e viene ricordato;
  - altrimenti vale la scelta salvata (`localStorage`, chiave `dovai-profilo`, letta e scritta in try/catch);
  - altrimenti Gratis.
  - Senza JavaScript il sito resta Gratis come oggi.
- **Cosa si vede in Premium · esempio:**
  - una striscia sottile sotto la testata: **«Stai guardando Premium d'esempio, con i dati veri. Premium non è ancora in vendita.»** con il link «Torna a Gratis»;
  - **esploratore** (home e bacini): segmento «Weekend lungo» attivo; il filtro mesi arriva a 12 mesi; i voli Premium (`premium.json`) si aggiungono alla lista;
  - **biglietto:** per la tratta, la riga «Compra o aspetta» se c'è un consiglio, altrimenti «Il consiglio arriva tra circa N giorni»;
  - **storico:** «Quando comprare» con il grafico vero; «Quando partire» su 12 mesi, con weekend e weekend lungo;
  - i lucchetti spariscono, e le voci che sbloccavano hanno una piccola etichetta «Premium».
- **Cosa si vede in Gratis:** esattamente il sito di oggi, con i lucchetti verso `/premium/`. In più, su `/premium/` e sul riquadro Premium in home, il link **«Guarda com'è Premium, con i dati veri»**, che attiva il profilo.
- **Passaggio:** senza ricaricare la pagina, con View Transitions dove il browser le ha e niente animazione con «riduci movimento». La posizione nella pagina resta.
- **Conteggio:** evento `profilo-premium` / `profilo-gratis` con il contatore che esiste già (`conta.js`), una volta per caricamento della pagina, come gli altri clic d'interesse. In `/numeri/` si vede accanto agli altri. Il calcolo della soglia del 3% non cambia in questo lavoro: è da decidere a parte.
- **Peso:** i dati Premium si scaricano solo quando si passa a Premium, oppure se la pagina si apre già in Premium. La vista gratis non diventa più lenta.

### 3 · Pagina `/storico/`

I testi sono quelli di `STORICO.md`. Lo stile è quello del sito (Limonaia, caratteri ufficiali, frecce solo in mono). La pagina va nel menu e nel piede.

- **Apertura:** il titolo e la riga di stato **«Dati raccolti da N giorni · aggiornato alle HH:MM»**.
- **Scegli la tratta:**
  - «Da dove parti»: i bacini e i loro aeroporti; «Dove vuoi andare»; Andata/Ritorno.
  - Se si arriva da un biglietto, la tratta è già scelta dall'indirizzo (`/storico/?da=BRI&a=STN`).
  - Il bottone «Storico prezzi» sul biglietto aperto porta qui.
- **1 · Quando comprare** (Premium):
  - **in Gratis:** il riquadro con il lucchetto e il bottone «Passa a Premium». Nessun grafico, né vero né finto. In più il link «Guarda com'è Premium».
  - **in Premium:** il grafico vero della curva, cioè mediana e fascia p25–p75 per settimane prima della partenza, per compagnia;
    - la riga sotto viene da `riseText` (già scritta nella webapp), riscritta con il tono dei testi;
    - con meno di 28 giorni: «Ancora pochi dati per dire quando conviene comprare: ne mancano circa N giorni.»
- **2 · Un volo alla volta** (gratis): scegli la data di partenza e vedi la linea del prezzo di quel volo da quando lo seguiamo, con «Lo seguiamo da N giorni».
- **3 · Quando partire:**
  - in Gratis: 3 mesi di weekend, con i prezzi di oggi; dopo, colonne grigie con il lucchetto «Vuoi vedere fino a 12 mesi? È in Premium.»;
  - in Premium: 12 mesi, con la scelta Weekend / Weekend lungo;
  - in evidenza «Il weekend più economico nei prossimi 3 (o 12) mesi»; toccando un weekend si vedono andata e ritorno, il tempo sul posto, «Vedi su Kiwi» e il bottone della compagnia.
- **Stati:**
  - in caricamento: «Carico i prezzi…»;
  - errore: «Lo storico adesso non si carica. Riprova tra un minuto.»;
  - bacino senza riepilogo: «Lo storico di questo bacino parte stanotte.»

### 4 · Uscita pubblica

Finché `PRIVATO = true` l'interruttore c'è.

`config.js` riceve `PROFILO_ESEMPIO` (per default uguale a `PRIVATO`). Con il valore `false` la build non mette l'interruttore né `premium.json`, e il sito torna alla porta finta. La scelta la si rifà in #51.

## Vincoli

- Sito privato: tutti i file nuovi passano dalla password (`_worker.js`), noindex.
- Nessun servizio esterno nuovo (decisione del contatore, 25/11).
- Cache: i JS nuovi importati vanno versionati come `esplora.js` (`?v=<hash>`), per non mischiare file vecchi e nuovi. Dopo il deploy si verificano anche CSS e JS online.
- Accessibilità come il resto del sito:
  - interruttore con `aria-pressed` o `role="radiogroup"`;
  - grafici con un testo alternativo che dice il dato chiave;
  - contrasti AA.
- Funziona su Safari/iPhone: lo si prova con WebKit in locale.
- Bruno vede un'anteprima su prova.dovai.pages.dev prima di ogni unione in main.
- Test con `npm test` come il resto del repo: logica pura separata dal DOM, come in `storico-view.js`.

## Scelte prese dopo il controllo del revisore (proposte di Claude, da verificare da Bruno)

1. **Regola di «Compra o aspetta».**
   - `rise` è la settimana prima della partenza da cui il prezzo di solito sale.
   - Se mancano più di `rise` settimane alla partenza: **«Puoi aspettare: di solito sale da circa X settimane prima»**. Altrimenti: **«Compra: da qui di solito sale»**.
   - Andata e ritorno si giudicano ognuno con la curva della sua compagnia e direzione. Se uno dei due dice «compra», il biglietto dice «compra».
   - `summary.js` salva anche **perché** `rise` manca (`motivo`: `pochi-giorni` | `poche-settimane` | `minimo-ora` | `nessuna-salita`).
   - «Il consiglio arriva tra circa N giorni» si scrive **solo** con `pochi-giorni`, con N = 28 − giorni raccolti.
   - Negli altri casi: «Nessuna salita chiara finora», oppure con `minimo-ora`: «Di solito non sale prima della partenza». Mai un N inventato.
2. **Prezzi orari e notturni insieme.** Si possono mischiare, ma ogni biglietto Premium che viene dai file notturni dice **«visto stanotte»** (o «visto il G mese»), come fa già la webapp con `seenOn`. La riga di stato della pagina resta quella dei voli gratis.
3. **Milano e Bergamo.**
   - Ogni tratta ha i suoi giorni raccolti, quindi la riga sulla tratta usa quelli.
   - La riga del bacino mostra il **più basso** dei due gruppi.
   - Lo storico segue gli aeroporti del sito (MXP, BGY): LIN resta fuori, come nell'esploratore.
4. **Peso.** Per il biglietto la build scrive **un file piccolo di consigli** (tratta, compagnia, direzione → `rise`/`motivo`) dentro i dati Premium. I file delle singole tratte si caricano solo su `/storico/`, quando si sceglie una tratta.
5. In Gratis «Quando comprare» non mostra nessun grafico, né vero né finto. Questo cambia `STORICO.md` del 24/11, che prevedeva un'immagine d'esempio.

## Lasciato a chi costruisce

- La forma esatta dei file `storico/…` e quanto ridurli: puntare a pochi KB per tratta.
- Come disegnare i grafici, se partire da `web/storico.js` e quanto riusare.
- I nomi dei branch dei riepiloghi.
- Il dettaglio della fusione dei voli Premium con quelli gratis: doppioni, chiavi, ordine.
- L'animazione del cambio profilo, nei limiti detti.
