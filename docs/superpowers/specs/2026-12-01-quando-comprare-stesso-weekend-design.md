# «Quando comprare» con lo stesso volo seguito nel tempo, andata e ritorno e grafico da toccare

Data: 01/12/2026 · Ramo: `feat/storico-profilo-premium` (prima di unire la PR WaxenPie679/voli-weekend#21)

## Perché

Bruno mostrerà il sito privato agli investitori come proof of concept, forse già a dicembre 2026.

Il grafico «Quando comprare» di oggi non dice la verità che promette:
- mette uno accanto all'altro i prezzi di stanotte per date lontane e vicine;
- con 20 giorni di raccolta, il punto «a 50 settimane» viene solo da novembre 2027 e quello «a 2 settimane» solo da dicembre 2026;
- così confonde la stagione con l'anticipo.

Bruno vuole tre cose:
- **Un metodo vero:** il grafico cresce nel tempo in modo reale.
- **Andata e ritorno insieme:** chi parte per un weekend compra due voli, quindi serve anche la vista combinata.
- **Una lettura facile:** si tocca il grafico per leggere una settimana, e un riquadro info spiega in modo semplice cosa si vede.

L'interfaccia su iPhone deve essere molto usabile e dare una sensazione premium.

## Obiettivi

1. **Nuovo metodo.** «Quando comprare» mostra come cambia il prezzo **dello stesso volo** (o dello stesso weekend) mentre la partenza si avvicina. Ogni volo e ogni weekend è confrontato solo con sé stesso.
2. **Tre viste:**
   - **Andata e ritorno**, che si apre per prima;
   - **Andata**;
   - **Ritorno**.
3. **Grafico da toccare.** Toccando o scorrendo il dito, il grafico si ferma su una settimana. Un riquadro sotto il grafico dice cosa succede in quella settimana.
4. **Riquadro info.** Un riquadro «Come leggere il grafico» spiega il metodo in tre frasi semplici.
5. **Nuovo nome.** «Un volo alla volta» diventa **«Tracking volo singolo»**.
6. **Rifinitura su iPhone** di tutta la sezione:
   - valori della scala tondi;
   - spiegazione di una riga;
   - tasti grandi da toccare col pollice.

## Non obiettivi

- Cambiare «Tracking volo singolo» oltre al nome, o cambiare «Quando partire».
- Aprire «Quando comprare» al profilo Gratis: resta solo Premium, col lucchetto in Gratis come oggi.
- Il weekend lungo nel grafico andata e ritorno: si usa solo il weekend normale. Vedi «Scelte lasciate a chi costruisce».
- Cambiare la raccolta notturna dei prezzi. Cambia solo il riepilogo che la legge.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Un punto del grafico che non viene da prezzi visti davvero: niente stime, niente medie inventate, niente dati d'esempio.
- Un grafico lungo subito ma che mescola di nuovo stagione e anticipo.
- Un riquadro info che usa parole tecniche (mediana, quantile, percentile, serie storica, campione).
- Un riquadro che compare sopra il dito e lo copre, su iPhone.
- Un consiglio («Compra», «Puoi aspettare») basato su settimane non ancora osservate.

## Il metodo (deciso con Bruno)

### Unità che si segue

- **Andata e Ritorno:** l'unità è **un volo**, cioè compagnia + tratta + data di partenza. Ogni volo in vendita lo vediamo ogni notte, da quando appare fino alla partenza. Si usano tutti i voli della tratta, non solo quelli del weekend, come il grafico di oggi.
- **Andata e ritorno:** l'unità è **un weekend**, identificato dal suo sabato.
  - Ogni notte si prende la coppia più economica di quel weekend, con le regole che il sito usa già: `bestTrip(outMap, backMap, saturday, 'weekend')` in `web/weekend-trips.js`.
  - L'andata è venerdì dalle 18:00 o sabato, il ritorno è domenica.
  - Le due compagnie possono essere diverse. Il prezzo è la somma dei due voli visti **la stessa notte**.
  - Ryanair e Wizz vendono solo sola andata, quindi questa somma è esattamente quello che uno avrebbe pagato quella notte.

### Confronto con sé stesso

Per ogni unità (volo o weekend):
- La **settimana w** è `floor((giorno di partenza − notte di osservazione) / 7)`, come oggi. Per il weekend il giorno di partenza è il sabato.
- Il **prezzo di riferimento** è il prezzo di quell'unità nella settimana della partenza (w = 0). Se ci sono più notti in quella settimana, si usa il valore centrale dei suoi prezzi.
- Il **prezzo della settimana w** è il valore centrale dei suoi prezzi nelle notti di quella settimana.
- La **variazione** è `prezzo(w) / riferimento − 1`. Esempio: −0,18 vuol dire «il 18% in meno della settimana di partenza».

Conseguenze:
- Contano solo le unità di cui abbiamo visto **anche** la settimana della partenza, cioè voli e weekend già partiti o in partenza questa settimana.
- Un'unità senza prezzo in una settimana, perché esaurita o non in vendita, non conta per quella settimana.

### Dal singolo volo alla curva

Per ogni settimana w, con le variazioni di tutte le unità viste in quella settimana:
- la **linea** è il valore centrale (mediana);
- la **fascia** va dal 25° al 75° percentile, cioè «metà dei voli (o dei weekend) sta qui dentro»;
- **n** è quante unità ci sono.

**Soglia di visibilità: una settimana compare solo con almeno 3 unità** (scelta di Claude, confermata nel progetto). Le settimane sotto soglia restano grigie con «ancora da osservare».

La curva quindi parte dalla partenza (w = 0, variazione 0 per definizione) e si allunga verso sinistra man mano che i voli seguiti arrivano alla partenza. Con 20 giorni di raccolta copre circa 2–3 settimane, con 90 giorni circa 12–13, dopo un anno tutte.

### Consiglio sotto il grafico

- **Stesse frasi e stessa regola di oggi** (spec del 01/12, «Consiglio sul biglietto»): `rise`, `motivo` e le frasi restano identiche. Cambia solo la curva su cui si calcolano: la nuova curva relativa, solo sulle settimane visibili.
- **Soglie:** valgono quelle di oggi, cioè almeno 5 unità per settimana e almeno 8 settimane utili. Si applicano a `1 + variazione` al posto del prezzo.
- **Con poche settimane osservate** il consiglio dice la frase già prevista: «Nessuna salita chiara finora».
- **Ogni vista ha il suo consiglio:** Andata e ritorno, Andata e Ritorno.
- **Il consiglio sul biglietto** in «Quando partire» e nell'esploratore continua a usare la curva di Andata della compagnia, come oggi. Ricavarlo dalla nuova curva relativa è lasciato a chi costruisce, con un vincolo: le frasi e le regole devono restare quelle della spec del 01/12.

## Dove si calcola (approccio)

Abbiamo considerato tre approcci:

1. **Scelto: di notte, nel riepilogo dello storico** (`src/history/summary.js`, `buildSummary`).
   - Il riepilogo legge già tutte le notti, una dopo l'altra, con lo stato di ogni volo.
   - Aggiunge le nuove curve ai file per tratta.
   - Il sito le legge come legge le altre.
2. **Scartato: nel sito, a ogni pubblicazione oraria.** Dovrebbe scaricare tutto lo storico ogni ora e rifare ogni volta lo stesso lavoro.
3. **Scartato: nel browser.** Servirebbe lo storico intero sul telefono.

### Cosa aggiunge il riepilogo

Nei file `<DA>-<A>.json` dei rami `summary*`, accanto a quello che c'è già:
- **Per compagnia:** `relativa` è un elenco di righe `[settimana, mediana, p25, p75, n]`, con le variazioni come numeri (−0,18), arrotondate a 3 decimali. Ci sono anche `riseRelativa` e `motivoRelativa`, calcolati come `rise` e `motivo` ma sulla curva relativa.
- **Per tratta, solo quando `from` è un aeroporto di casa del gruppo:** `andataRitorno` con `{ relativa, rise, motivo }`. Unisce l'andata `from→to` e il ritorno `to→from`.
- **`curve`, `rise`, `motivo` e `flights` restano come sono**, perché li usano anche la vecchia pagina in `web/` e il consiglio sul biglietto.

Nell'indice non cambia niente.

### Cosa cambia nel sito

**`sito/storico-dati.js`, `trattaStorico`:**
- porta nei file `storico/tratte/*.json` i campi nuovi;
- salta le righe malformate come fa già.

**`sito/pagine/storico.js` e `sito/statico/js/storico.js` / `storico-logica.js`:**
- **«Quando comprare»** ha un suo selettore a segmenti `[ Andata e ritorno | Andata | Ritorno ]`.
  - Andata e ritorno è scelto all'apertura.
  - Il selettore «Direzione» in alto resta e vale per le altre sezioni.
  - Nella vista Andata o Ritorno ci sono le curve per compagnia, una sotto l'altra sul telefono.
  - Nella vista Andata e ritorno c'è una curva sola, senza compagnia nel titolo.
- **Il grafico:**
  - In verticale mostra la variazione in %. La linea dello 0% ha l'etichetta «settimana di partenza».
  - I valori della scala sono tondi, di 10 in 10 o di 20 in 20.
  - In orizzontale ci sono le settimane, con la partenza a destra.
  - Sono disegnate solo le settimane visibili.
  - A sinistra c'è un'area grigia con «ancora da osservare», fino a 12 settimane o fino alla prima settimana visibile se è più lontana.
- **Il grafico si tocca:**
  - Toccando o trascinando il dito, il grafico si ferma sulla settimana più vicina, con una linea verticale e un punto.
  - Il **riquadro della settimana sta sotto il grafico** e si aggiorna mentre si scorre. Contiene:
    - «N settimane prima» (oppure «Settimana della partenza»);
    - «di solito il X% in meno / in più della settimana di partenza»;
    - «metà dei voli tra −A% e −B%» (oppure «metà dei weekend…»);
    - «visto su N voli / weekend».
  - All'apertura il riquadro mostra la settimana visibile più lontana.
  - Da tastiera il grafico si raggiunge col tasto Tab, e le frecce sinistra e destra cambiano settimana.
  - Il riquadro ha `aria-live="polite"`.
  - Il grafico resta `role="img"` con un `aria-label` che dice il dato chiave. Se cambia ruolo per essere usato da tastiera, deve continuare a dire il dato chiave.
- **Riquadro info «Come leggere il grafico»:**
  - è chiuso all'apertura e si apre col tocco;
  - testo proposto, con le parole di Bruno:
    > Seguiamo ogni volo notte per notte, da quando è in vendita fino alla partenza.
    > Ogni settimana confrontiamo il suo prezzo con quello che aveva nella settimana della partenza: così la stagione non conta.
    > Il grafico mostra solo le settimane che abbiamo già visto su almeno 3 voli, e si allunga ogni settimana.
  - nella vista Andata e ritorno dice «weekend» al posto di «volo» e aggiunge: «Andata e ritorno è la coppia più economica del weekend, anche di due compagnie diverse.»
- **Spiegazione sopra il grafico:** una riga sola, per esempio «Come cambia il prezzo dello stesso volo prima della partenza.»
- **Nome:** «Un volo alla volta» diventa «Tracking volo singolo», in pagina, nel menu dei contenuti e nei test.

**`sito/DESIGN.md`:** si aggiornano grafico, riquadro della settimana, riquadro info e selettore.

## Vincoli

- Valgono tutti i vincoli della spec `2026-12-01-storico-e-profilo-premium-design.md`:
  - solo dati veri;
  - striscia Premium;
  - Gratis identico a oggi;
  - palette Limonaia;
  - Gabarito / DM Sans / JetBrains Mono, frecce solo in mono;
  - nessun servizio esterno nuovo;
  - nuovi JS versionati;
  - `prefers-reduced-motion`.
- iPhone come riferimento:
  - Safari e WebKit a 375–430 px;
  - aree da toccare di almeno 44 × 44 px;
  - scorrere il dito sul grafico non deve far scorrere la pagina in orizzontale (`touch-action: pan-y`);
  - nessuno scorrimento di lato della pagina.
- Contrasto AA per tutti i testi nuovi, in Gratis e in Premium.
- Il riepilogo notturno deve restare sotto i tempi attuali del workflow `history.yml`. Le coppie del weekend si calcolano una notte alla volta, senza tenere in memoria tutte le combinazioni.
- I file per tratta crescono al massimo di qualche KB compresso.
- Un file notturno senza i campi nuovi (prima della prima notte dopo l'unione) non deve rompere niente. «Quando comprare» dice allora: «Il grafico arriva con la raccolta di stanotte.»

## Risposte alle domande del revisore (scelte di Claude)

1. **Andata e ritorno appartiene alla città da cui si parte.** «Roma → Bari» è un weekend che parte da Roma.
   - `andataRitorno` si calcola solo nel ramo del gruppo in cui `from` è un aeroporto di casa.
   - In `tratteUniche`, quando lo stesso file `<DA>-<A>` arriva da due rami, si tiene il file con più giorni come oggi, ma `andataRitorno` si prende sempre dalla copia del ramo in cui `DA` è di casa.
   - Se quella copia non c'è ancora, la vista Andata e ritorno dice «Il grafico arriva con la raccolta di stanotte.»
2. **Il selettore di «Quando comprare» vale solo per quella sezione** e all'apertura copia la «Direzione» in alto:
   - con «Direzione» Andata si apre su **Andata e ritorno**, con Ritorno (`?dir=ritorno`) su **Ritorno**;
   - **Andata e ritorno** e **Andata** usano il file `casa→meta`, **Ritorno** usa il file `meta→casa`;
   - la pagina scarica il secondo file solo quando serve, e lo tiene per non riscaricarlo;
   - un segmento senza file, per esempio una tratta seguita solo al ritorno, è disattivato come oggi lo sono le direzioni.
   - Cambiare il segmento non cambia la «Direzione» in alto, né l'indirizzo.
3. **Settimana della partenza di un weekend:** valgono solo le notti prima del sabato, venerdì compreso, perché la raccolta è di notte e il venerdì sera è ancora prenotabile. Per un volo valgono le notti fino al giorno della partenza, come oggi.
4. **Nessuna settimana sopra la soglia:**
   - il grafico mostra solo l'area grigia;
   - il riquadro della settimana dice «Ancora nessuna settimana vista su almeno 3 voli (weekend): il grafico parte quando i primi voli seguiti arrivano alla partenza.»;
   - il consiglio segue il punto 5.
5. **Il consiglio con il nuovo metodo** (da confermare con Bruno: è un testo nuovo):
   - l'attesa non si conta più in giorni ma in **settimane osservate**;
   - sotto le 8 settimane utili la frase è «Il consiglio arriva tra circa N settimane», con N = 8 − settimane utili;
   - questa frase sostituisce «Il consiglio arriva tra circa N giorni» **solo in «Quando comprare»**;
   - le altre frasi e la regola di `rise` restano identiche.
6. **Buchi e scala:**
   - una settimana sotto soglia tra due visibili interrompe linea e fascia, senza unire i punti;
   - il tocco si ferma solo sulle settimane visibili;
   - la scala verticale contiene tutta la fascia ed è arrotondata a valori tondi, senza tagliare nulla.
7. **Oltre 52 settimane:** per la curva relativa quei voli non contano (non si schiacciano sulla settimana 52).

## Scelte lasciate a chi costruisce

- Come tenere in memoria, notte per notte, i prezzi di ogni volo e di ogni weekend per calcolare il valore centrale di ogni settimana, purché il risultato sia quello descritto qui.
- Il disegno preciso di linea, fascia, area grigia e punto toccato, dentro `sito/DESIGN.md`.
- L'animazione del punto toccato, che va spenta con `prefers-reduced-motion`.
- Il weekend lungo nella vista andata e ritorno: fuori da questo lavoro.
- Se il consiglio sul biglietto debba passare alla curva relativa: solo se non cambia frasi e regole. Altrimenti resta com'è e lo si annota.

## Scelte di Claude da confermare

- Soglia di 3 voli o weekend per mostrare una settimana.
- Andata e ritorno come vista che si apre per prima.
- Area «ancora da osservare» larga fino a 12 settimane.
- Testo del riquadro info.
- Le risposte 1–7 qui sopra.
