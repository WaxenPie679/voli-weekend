# DoVai · casi d'uso e audit UX esterno

2 dicembre 2026 · branch di prova `prova/audit-ux`

Auditor: skill **UI UX Pro Max** (regole a priorità 1→10, banca dati UX, ragionamento sul tipo di prodotto), affiancata da `design:design-critique` (gerarchia e coerenza per caso d'uso) e `design:ux-copy` (frasi). Il brand Limonaia, i caratteri e il logo restano fissi: l'audit lavora su struttura, testi e comportamento, non sull'identità.

Pagine esaminate su telefono (390×844) e computer (1366×900), in Gratis e in Premium d'anteprima: home, Puglia, Storico prezzi (tratta di partenza e Bari → Tirana), Premium, Come funziona, Domande.

---

## 1. Che prodotto è, per l'auditor

UI UX Pro Max classifica DoVai come **strumento di confronto prezzi per viaggi** e indica:

- **stile**: «Minimalism & Swiss»: funzionale, essenziale, alta leggibilità, niente decorazione senza scopo;
- **schema**: imbuto in tre passi con **divulgazione progressiva**: in ogni passo solo l'informazione che serve, un'azione principale per schermata;
- **da evitare**: prenotazione complicata e telefono trascurato.

(Palette e caratteri proposti dalla banca dati sono stati scartati: il brand DoVai è già deciso.)

La conseguenza è semplice: **ogni elemento deve aiutare a decidere e prenotare un volo**. Quello che non serve a questo, o che dice «non è pronto», toglie fiducia.

---

## 2. Chi usa il sito e cosa vuole fare

### Caso 1 · «Questo weekend dove vado spendendo poco?»
**Chi**: chi è flessibile sulla meta, parte da un aeroporto preciso, guarda dal telefono in pausa.
**Processo**: apre la home o la pagina del suo bacino → sceglie l'aeroporto e il prezzo massimo → scorre i biglietti → apre quello che gli piace → va su Kiwi o sulla compagnia.
**Cosa serve davvero**: tratta, date e ore, prezzo, durata del soggiorno, bottone per prenotare. Niente altro sul biglietto chiuso.
**Cosa lo ostacolava**:
- ogni biglietto ripeteva «visto ieri alle 15:10»: rumore e, peggio, l'impressione di dati vecchi;
- in Gratis ogni biglietto aveva «Compra o aspetta? · Premium»: lo stesso invito ripetuto 12 volte;
- in Premium ogni biglietto ripeteva «Il consiglio arriva tra circa 8 giorni»: un annuncio di cosa non c'è;
- dopo 6 biglietti un grande riquadro giallo («Il canale sta per aprire», «Il riassunto del martedì arriva presto») interrompeva i risultati per proporre due cose che non esistono;
- dentro il biglietto aperto, «Ricevilo prima la prossima volta» portava a quel riquadro.

### Caso 2 · «Ho in mente una meta: quale weekend costa meno?»
**Chi**: chi ha già una meta (Tirana, Londra) e decide la data.
**Processo**: apre Storico prezzi → sceglie partenza e meta → guarda i weekend → apre il più economico → prenota.
**Cosa lo ostacolava**:
- la pagina si apriva su **Bari → Alghero** (la prima in ordine alfabetico), che non ha voli nel weekend: il primo contatto era «Nei prossimi 12 mesi non abbiamo voli del weekend per questa tratta»;
- «Quando partire», la parte utile a tutti, era **l'ultima** delle tre sezioni, dopo una sezione Premium e un grafico tecnico;
- righe di servizio in vista: «Dati raccolti da 20 giorni · aggiornato ieri alle 07:16», «seguita da 20 giorni», «la linea si allunga ogni giorno».

### Caso 3 · «Compro adesso o aspetto?»
**Chi**: chi ha già scelto il volo e teme che il prezzo salga (il motivo di Premium).
**Processo**: Storico prezzi → Quando comprare → legge il consiglio.
**Cosa lo ostacolava**:
- «Il grafico arriva con la raccolta di stanotte» e «Il consiglio arriva tra circa N settimane»: frasi da cantiere;
- il titolo «Tracking volo singolo» mescola inglese e italiano e non dice a cosa serve.

### Caso 4 · «Mi posso fidare? Quanto costa Premium?»
**Chi**: chi arriva per la prima volta, o un investitore che guarda il prodotto.
**Processo**: Come funziona → Premium → Domande.
**Cosa lo ostacolava**:
- la pagina Premium chiedeva subito «Quale ti fa più comodo?» **senza dire cosa contiene Premium** né cosa cambia rispetto a Gratis;
- «Scegli: adesso non paghi niente», «Premium non è ancora in vendita», «Premium · esempio»: suonano provvisorie;
- in Come funziona: «arriverà con Premium», «Più avanti ci sarà anche Premium», l'esempio «visto alle 9:30»;
- la domanda «Come funzionerà il canale WhatsApp?» con risposta «Il canale sta per aprire»;
- il piede ripeteva due avvertenze simili in due paragrafi.

### Caso 5 · Dimostrazione Gratis / Premium (investitori)
**Processo**: interruttore in testata → la striscia scura spiega in che vista sei → si torna a Gratis.
**Cosa lo ostacolava**: l'etichetta «Premium · esempio» e la frase «Premium non è ancora in vendita» indeboliscono la dimostrazione. Basta dire che è un'anteprima.

---

## 3. Risultati dell'audit, per priorità UI UX Pro Max

| # | Regola | Dove | Problema | Proposta |
|---|---|---|---|---|
| 1 | `content-priority`, `whitespace-balance` (p. 5–6) | biglietto | 6 righe nel corpo chiuso, di cui una («visto ieri alle…») non utile alla scelta | biglietto chiuso = tratta, date, soggiorno, bagaglio e compagnia, prezzo |
| 2 | `primary-action` (p. 4) | biglietto Gratis | l'invito a Premium su ogni biglietto compete con «Vedi su Kiwi» | un solo invito a Premium, nel riquadro dopo la lista |
| 3 | `empty-states` (p. 8) | biglietto Premium, Quando comprare | «arriva tra N giorni» al posto del contenuto | se il consiglio non c'è, non si scrive niente; lo stato vuoto dice cosa manca, non quando arriverà |
| 4 | `content-priority`, `scroll-behavior` | lista dei voli | riquadro «sta per aprire» in mezzo ai risultati | tolto finché canale ed email non esistono (il codice resta, si riaccende con una riga) |
| 5 | Caso 2 · default sensato (nessuna regola trovata in banca dati: regola generale) | Storico | tratta iniziale alfabetica e spesso vuota | tratta iniziale = la meta più economica da quell'aeroporto |
| 6 | `progressive-disclosure` (p. 8) | Storico | sezione Premium e grafico tecnico prima di quella utile a tutti | ordine: Quando partire → Quando comprare → Il prezzo di un volo nel tempo |
| 7 | `consistency`, coerenza della voce | Storico, Come funziona | «Tracking volo singolo», «Niente ferie.» | «Il prezzo di un volo nel tempo»; la regola del weekend senza la coda |
| 8 | fiducia (p. 4 `style-match`: strumento professionale) | ovunque | righe di servizio su date di aggiornamento e giorni di raccolta | tolte dalla vista; l'avvertenza sul prezzo resta una sola, nel piede e in Come funziona |
| 9 | `visual-hierarchy`, imbuto in tre passi | Premium | si sceglie il piano prima di sapere cosa si compra | 1) cosa hai in più (confronto Gratis/Premium) 2) prezzo 3) scelta |
| 10 | `nav-state-active`, chiarezza dell'interruttore | testata | «Premium · esempio» | «Premium» + striscia «Anteprima di Premium con i dati reali» |
| 11 | `consistent-help` (p. 1) | piede | due avvertenze quasi uguali | una frase sola |

Controlli che l'auditor ha trovato **già a posto** e che la proposta non tocca: contrasti (≥4,5:1 documentati), bersagli ≥44 px, «Vai al contenuto», movimento ridotto rispettato, striscia delle partenze con pausa, nessuna emoji come icona, collegamenti profondi (`?volo=`, `?da=&a=`).

---

## 4. Cosa cambia nella branch di prova

1. **Biglietto**: niente «visto alle…»; in Gratis niente «Compra o aspetta?»; in Premium il consiglio solo quando c'è; niente «Ricevilo prima la prossima volta». «Perché due bottoni?» resta, senza l'ora.
2. **Lista** (home e bacini): niente riquadro canale/email in mezzo ai biglietti.
3. **Storico**: tratta iniziale = meta più economica; sezioni nell'ordine dei casi d'uso; niente righe su giorni di raccolta e aggiornamento; stati vuoti riscritti; «Il prezzo di un volo nel tempo».
4. **Premium**: pagina in tre passi (cosa contiene, confronto, piani).
5. **Testi**: Come funziona, Domande, piede, interruttore e sua striscia senza frasi provvisorie.

Non cambiano: colori, caratteri, logo, aereo, striscia delle partenze, filtri, grafici.

## 5. Da decidere (Bruno)

- Riaccendere il riquadro canale/email quando il canale WhatsApp apre davvero (`MOSTRA_AVVISI` in `sito/config.js`).
- Se l'invito a Premium sul singolo biglietto serve per misurare l'interesse (scelta del 24/11), si può rimettere solo sul biglietto **aperto**, non su quello chiuso.
