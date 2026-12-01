# «Quando comprare» con lo stesso volo seguito nel tempo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the cross-section «Quando comprare» curve with curves built by following each flight / weekend over time. Add an Andata e ritorno view, a touchable chart with a per-week panel and an info box, and rename «Un volo alla volta» to «Tracking volo singolo».

**Architecture:**
- **Night:** `src/history/summary.js` gains two curves, both computed while it replays the nights.
  - A per-airline **relative curve**: each flight compared with its own price in the departure week.
  - A per-route **round-trip relative curve**: each weekend's cheapest pair via `bestTrip`, compared with itself.
- **Hourly site build:** `sito/storico-dati.js` copies the new fields into `storico/tratte/*.json`.
- **Browser:** pure helpers in `storico-logica.js` turn rows into visible weeks, scale, texts. `storico.js` draws the SVG, handles touch and keys, and fills the week panel.

**Tech Stack:** Node ≥ 24 ESM, `node --test`, luxon (already used in summary.js), plain browser JS modules, Playwright (Chromium + WebKit) in `scripts/prova-profilo.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-01-quando-comprare-stesso-weekend-design.md`. Also bound by `docs/superpowers/specs/2026-12-01-storico-e-profilo-premium-design.md`.

## Global Constraints

### Data
- Only real data: a chart point comes only from prices actually seen. No estimates, no interpolation across gaps, no example data.
- **Week number:** `w = floor((departure day − observation night) / 7)`.
  - Flights: the departure day is the flight date. Nights up to and including the departure day count, as today.
  - Weekends: the departure day is the Saturday. Only nights strictly before the Saturday count, Friday included.
  - Units more than 52 weeks away are dropped. They are not clamped to week 52.
- **Units:**
  - **Andata and Ritorno:** one flight = airline + origin + destination + date, using all dates.
  - **Andata e ritorno:** one weekend = its Saturday, priced each night with `bestTrip(outMap, backMap, saturday, 'weekend')` from `web/weekend-trips.js`. Airlines may be mixed, and both legs are seen the same night.
- **Per-unit values:**
  - week price = median of the unit's prices on its nights in that week;
  - reference = the week-0 price;
  - variation = `price(w) / reference − 1`, rounded to 3 decimals.
  - Only units with a week-0 price count.
- **Curve row:** `[w, mediana, p25, p75, n]` over the units' variations, with `quantile` from summary.js. Week 0 is always `[0, 0, 0, 0, n]`.
- **Visibility threshold:** a week is visible with `n >= 3`.
  - Below it, the week is a gap: the line and band break.
  - Touch snaps only to visible weeks.
  - The grey «ancora da osservare» area reaches 12 weeks, or the farthest visible week if that is farther.

### Advice in «Quando comprare»
- Advice uses the same rules as `risePoint` / `riseReason`, applied to rows `[w, 1+med, 1+p25, 1+p75, n]`. The rows are passed with rel `'crescita'`, so days no longer gate.
- `settimaneUtili` = count of weeks with `n >= 5`.
- **Texts, in priority order:**
  1. rise ≠ null → `Di solito il prezzo sale da circa ${plurale(rise,'settimana','settimane')} prima della partenza: conviene comprare prima.`
  2. settimaneUtili < 8 → `Il consiglio arriva tra circa ${plurale(8 − settimaneUtili,'settimana','settimane')}.`
  3. motivo `minimo-ora` → `Di solito non sale prima della partenza.`
  4. otherwise → `Nessuna salita chiara finora.`
- The ticket advice (`consiglioDiTratta`, `consigliPremium`) is **unchanged**.

### Fields and files
- Existing summary fields `curve`, `rise`, `motivo`, `flights` stay unchanged, because `web/` and the ticket advice use them.
- File without the new fields → «Quando comprare» says `Il grafico arriva con la raccolta di stanotte.`

### Texts on the page
- **Info box** (closed by default, opens on tap). Flights wording:
  > Seguiamo ogni volo notte per notte, da quando è in vendita fino alla partenza.
  > Ogni settimana confrontiamo il suo prezzo con quello che aveva nella settimana della partenza: così la stagione non conta.
  > Il grafico mostra solo le settimane che abbiamo già visto su almeno 3 voli, e si allunga ogni settimana.
- **Info box, Andata e ritorno:** the same with «weekend» for «volo» / «voli» («ogni weekend», «su almeno 3 weekend»), plus the line «Andata e ritorno è la coppia più economica del weekend, anche di due compagnie diverse.»
- **One-line intro:**
  - flights: `Come cambia il prezzo dello stesso volo prima della partenza.`
  - Andata e ritorno: `Come cambia il prezzo dello stesso weekend, andata e ritorno, prima della partenza.`
- **Week panel**, under the chart:
  - `N settimane prima` (week 1: `1 settimana prima`; week 0: `Settimana della partenza`);
  - `di solito il X% in meno` / `in più della settimana di partenza` / `di solito come nella settimana di partenza` (when the rounded X = 0);
  - `metà dei voli tra A% e B%` (or `weekend`), with signs, for example `−25% e −10%`;
  - `visto su N voli` (or `weekend`).
- **Panel with no visible week except 0:** `Ancora nessuna settimana vista su almeno 3 voli: il grafico parte quando i primi voli seguiti arrivano alla partenza.` (or `weekend`).
- **Rename:** «Un volo alla volta» → «Tracking volo singolo» everywhere it appears (page, comments, DESIGN.md, tests, prova script).

### Segmented control
- Inside «Quando comprare», `[ Andata e ritorno | Andata | Ritorno ]`.
- On open it follows the top Direzione: Andata → Andata e ritorno; `?dir=ritorno` → Ritorno.
- Andata e ritorno and Andata use the `casa→meta` file; Ritorno uses the `meta→casa` file. The second file is fetched on demand and cached.
- A segment with no data or no file is disabled.
- Changing the segment does not change the top Direzione or the URL.

### iPhone and accessibility
- Target Safari / WebKit at 375–430 px. Touch targets ≥ 44×44 px. `touch-action: pan-y` on the chart. No horizontal page scroll.
- The chart keeps `role="img"` with an `aria-label` stating the key datum. If it also needs keyboard focus, it uses `tabindex="0"` with that label. Left and right arrows move the week. The panel has `aria-live="polite"`.
- No animation with `prefers-reduced-motion`. AA contrast. Limonaia palette. Gabarito / DM Sans / JetBrains Mono, arrows only in mono.
- New browser modules go through the build importmap (`versione`).

### Unchanged
- «Quando comprare» stays Premium-only: Gratis keeps the lock box as today.
- No new external service.

## Review Focus

1. A route whose summary comes from a branch without the new fields. Expected: «Il grafico arriva con la raccolta di stanotte.», nothing breaks. Test in Task 3 and Task 4.
2. A unit with no week-0 price (still far from departure, or sold out in its last week). Expected: it contributes nothing. Test in Task 1.
3. Weeks with n = 2 between visible weeks. Expected: a gap in the path, and touch skips it. Test in Task 4 (`settimaneVisibili`, `percorsi`).
4. A route followed only on the return leg (no `casa→meta` file). Expected: the Andata e ritorno and Andata segments are disabled, and Ritorno opens. Test in Task 5 (prova script) and Task 4 (`segmenti`).
5. A Friday-evening-only outbound on the Saturday night of the same weekend. Expected: that night is excluded from week 0. Test in Task 2.

---

### Task 1: Relative curve per flight in the nightly summary

**Files:**
- Modify: `src/history/summary.js`
- Test: `test/history-summary.test.js`

**Interfaces:**
- Produces, in `src/history/summary.js`:
  - `export function relativeCurve(units)`: `units` is an iterable of `Map<week:number, prices:number[]>`, one per unit. It returns `CurveRow[]` sorted by week, rows for all weeks with n ≥ 1, and week 0 included when n ≥ 1.
  - `export function relativeAdvice(rows)`: returns `{ rise: number|null, motivo: string|null, settimaneUtili: number }`, using `risePoint` / `riseReason` on `[w,1+m,1+a,1+b,n]` with rel `'crescita'`.
  - New per-airline fields in each route file: `relativa: CurveRow[]`, `riseRelativa`, `motivoRelativa`, `settimaneUtili`.

- [ ] **Step 1: Write the failing tests** in `test/history-summary.test.js`:
  - `relativeCurve: ogni volo confrontato con la sua settimana di partenza`. Unit A has week 0 `[100]`, week 2 `[80, 80]`; unit B has week 0 `[50]`, week 2 `[60]`; unit C has week 0 `[200]`, week 2 `[100]`. Assert row 2 deepEquals `[2, -0.2, -0.35, 0, 3]` (variations −0.2, +0.2, −0.5 → median −0.2, p25 −0.35, p75 0) and row 0 deepEquals `[0, 0, 0, 0, 3]`.
  - `relativeCurve: un volo senza settimana 0 non conta`. A unit with only week 3 → no row for week 3, and no row 0.
  - `buildSummary: relativa per compagnia, solo dai voli visti fino alla partenza`. Use 15 consecutive days of rows for 3 Ryanair flights BRI→STN whose dates fall inside the window. The prices on day d before departure are `50 + 10*floor(d/7)` (cheaper further away). Assert:
    - `relativa` exists and has a row for week 1 with `n === 3`;
    - its median < 0;
    - `curve` is unchanged versus a run without the new code (snapshot the old value in the test).
  - `buildSummary: voli oltre 52 settimane non entrano nella relativa`.
  - `relativeAdvice: con meno di 8 settimane utili → motivo poche-settimane e settimaneUtili`.
- [ ] **Step 2:** Run `node --test test/history-summary.test.js`. Expected: FAIL (`relativeCurve` is not exported).
- [ ] **Step 3: Implement.** In the per-night loop, keep for each `rk|airline|date` a `Map<week, number[]>` of prices (state `prezzo`, `r.date >= day`, `week <= 52`). After the loop, call `relativeCurve` per airline. Memory stays bounded by flights seen. Do not change the existing histogram path.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat(storico): curva relativa per volo nel riepilogo notturno`.

### Task 2: Weekend round-trip relative curve

**Files:**
- Modify: `src/history/summary.js`
- Test: `test/history-summary.test.js`

**Interfaces:**
- Consumes: `relativeCurve`, `relativeAdvice` (Task 1); `bestTrip`, `weekendSaturdays` from `web/weekend-trips.js`.
- Produces: in a route file `<FROM>-<TO>` with `FROM ∈ home`, the field `andataRitorno: { relativa: CurveRow[], rise, motivo, settimaneUtili }`. The field is absent otherwise.

- [ ] **Step 1: Write the failing tests:**
  - `buildSummary: andataRitorno solo per le tratte che partono da casa`. With `home ['BRI']`, the file `BRI-STN` has `andataRitorno` and `STN-BRI` does not.
  - `andataRitorno: coppia più economica della stessa notte, compagnie diverse ammesse`. On one night, Ryanair out Sat 40 €, Wizz out Sat 30 €, Ryanair back Sun 25 €, plus the same weekend in week 0 at total 100. Assert week-n variation = (55/100 − 1).
  - `andataRitorno: la notte del sabato non conta per la settimana 0`. A Saturday-night observation with a high price changes nothing.
  - `andataRitorno: venerdì prima delle 18 non è un'andata` (via bestTrip rules).
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.** For each night, for each home-origin route `FROM-TO` with any airline:
  - build `outMap` / `backMap` from the current `state` (state `prezzo`, `date >= day`), shaped as `{date, airline, time, price}` like `src/history/premium.js` does;
  - for each Saturday from `weekendSaturdays(day)` whose `saturday > day` and whose week is ≤ 52, call `bestTrip(…, 'weekend')`;
  - push `total` into that weekend's `Map<week, number[]>`;
  - after the loop, call `relativeCurve` and `relativeAdvice`.

  Read `src/history/premium.js` for the map shape. Do not import from `sito/`.
- [ ] **Step 4:** Run `npm test`. Then time `node src/history/summary.js` on a real `history` checkout if one is available locally, or skip it and say so in the report. Expected: passes. Report the runtime.
- [ ] **Step 5:** Commit: `feat(storico): andata e ritorno dello stesso weekend nel riepilogo notturno`.

### Task 3: Carry the new fields into the site's route files

**Files:**
- Modify: `sito/storico-dati.js` (`trattaStorico`, `tratteUniche`)
- Test: `test/sito/storico-dati.test.js`

**Interfaces:**
- Produces, in `storico/tratte/<O>-<D>.json`:
  - per airline in `compagnie[cia]`: `relativa: CurveRow[]`, `consiglioRelativo: { rise, motivo, settimaneUtili } | null`;
  - top level: `andataRitorno: { relativa, rise, motivo, settimaneUtili } | null`.
  - `null` or `[]` when the summary lacks them.

- [ ] **Step 1: Write the failing tests:**
  - `trattaStorico: porta relativa e consiglioRelativo`.
  - `trattaStorico: senza i campi nuovi → relativa [], consiglioRelativo null, andataRitorno null`.
  - `trattaStorico: righe relativa malformate saltate` (a non-array row, or NaN).
  - `tratteUniche: andataRitorno preso dalla copia che ce l'ha anche se l'altra ha più giorni`. Two branches with the same `FCO-BRI` key: Puglia has 20 days and no `andataRitorno`; Roma has 7 days and has it. The result keeps the Puglia file with the Roma `andataRitorno`.
- [ ] **Step 2:** Run `node --test test/sito/storico-dati.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Validate each row as 5 finite numbers.
- [ ] **Step 4:** Run `npm test`. Expected: pass.
- [ ] **Step 5:** Commit: `feat(sito): i file delle tratte portano le curve relative e andata e ritorno`.

### Task 4: Pure helpers for the new chart

**Files:**
- Modify: `sito/statico/js/storico-logica.js`
- Test: `test/sito/storico-logica.test.js`

**Interfaces** (all exported from `storico-logica.js`):
- `SOGLIA_SETTIMANA = 3`; `SETTIMANE_GRIGIE = 12`.
- `settimaneVisibili(righe)`: returns rows with `n >= 3`, sorted by week ascending.
- `percorsi(righe, sx, sy)`: returns `{ linea: string, fascia: string }`. These are SVG paths over the visible rows only, with `M` restarting after a gap (consecutive weeks differ by more than 1).
- `scalaPercento(righe)`: returns `{ lo, hi, tacche: number[] }`, covering every p25/p75 and 0. Step 10 when `hi − lo <= 60`, else 20. Ticks are multiples of the step.
- `testoQuandoComprareRelativo(consiglio)` (consiglio may be null): returns the exact texts from Global Constraints «Advice», plus `Il grafico arriva con la raccolta di stanotte.` when null.
- `testoSettimana(riga, unita)`: `riga` is a row or null; `unita` is `'voli'` or `'weekend'`. Returns `{ titolo, valore, fascia, visto }` with the exact Global Constraints panel texts. Percentages are `Math.round(x*100)`, using the `−` sign (U+2212) for negatives.
- `testoNessunaSettimana(unita)`: returns the exact empty text.
- `testiInfo(unita)`: returns `string[]`, the info box lines.
- `segmenti({ andata, ritorno })`: the arguments are route files or null. Returns `{ ar: boolean, andata: boolean, ritorno: boolean }`:
  - `ar` = `andata?.andataRitorno?.relativa` has a visible row besides 0, **or** the field exists (so the empty text shows);
  - `andata` = andata file exists;
  - `ritorno` = ritorno file exists.
- `segmentoIniziale(dirRitorno, disponibili)`: returns `'ar' | 'andata' | 'ritorno'`. Use `ritorno` if `dirRitorno`, otherwise `ar`, then fall back to the first available.

- [ ] **Step 1: Write the failing tests** with exact values:
  - `testoSettimana([3, -0.18, -0.25, -0.1, 4], 'voli')` deepEquals `{ titolo: '3 settimane prima', valore: 'di solito il 18% in meno della settimana di partenza', fascia: 'metà dei voli tra −25% e −10%', visto: 'visto su 4 voli' }`.
  - Week 1 gives a `titolo` of `'1 settimana prima'`. Week 0 gives `'Settimana della partenza'`. A median of 0.004 gives `'di solito come nella settimana di partenza'`. For weekend, `visto: 'visto su 4 weekend'`.
  - `percorsi` over weeks [0, 1, 3] makes a `linea` with two `M` commands.
  - `scalaPercento` over the band −0.37..0.12 gives `{ lo: -40, hi: 20, tacche: [-40,-30,-20,-10,0,10,20] }`, because the range is 60, so the step is 10. Over −0.5..0.45 it gives `{ lo: -60, hi: 60, tacche: [-60,-40,-20,0,20,40,60] }`, because the range is above 60, so the step is 20.
  - `testoQuandoComprareRelativo({rise:null, motivo:'poche-settimane', settimaneUtili:5})` gives `'Il consiglio arriva tra circa 3 settimane.'`, and with `settimaneUtili: 7` gives `'… circa 1 settimana.'`.
  - `segmenti({andata:null, ritorno:{…}})` gives `{ar:false, andata:false, ritorno:true}`. `segmentoIniziale(false, that)` gives `'ritorno'`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse `plurale` from `formati.js`. Remove `curvePaths` only if nothing else imports it (grep `web/` too).
- [ ] **Step 4:** Run `npm test`. Expected: pass.
- [ ] **Step 5:** Commit: `feat(sito): logica del grafico relativo di Quando comprare`.

### Task 5: Page, chart, touch, info box, rename

**Files:**
- Modify: `sito/pagine/storico.js`, `sito/statico/js/storico.js`, `sito/statico/css/sito.css`, `sito/DESIGN.md`, `scripts/prova-profilo.mjs`, `test/sito/pagine.test.js`
- Any other file containing «Un volo alla volta»: `grep -rn "Un volo alla volta\|volo alla volta" sito test scripts web docs/superpowers/specs/2026-12-01-storico-e-profilo-premium-design.md` (do not edit old specs or plans; only live code and DESIGN.md).

**Interfaces:**
- Consumes: Task 4 helpers; Task 3 file fields.
- DOM hooks:
  - `[data-comprare-segmenti]`: a `role="radiogroup"` with three `role="radio"` buttons, `data-segmento="ar|andata|ritorno"`;
  - `[data-comprare-info]`: a `<details>` with `<summary>Come leggere il grafico</summary>`;
  - `[data-comprare-grafico]`;
  - `[data-comprare-settimana]` with `aria-live="polite"`;
  - `[data-comprare-consiglio]`.

- [ ] **Step 1: Write the failing tests:**
  - in `test/sito/pagine.test.js`: the Premium storico page has the three segments, the details/summary text `Come leggere il grafico`, `aria-live="polite"` on the week panel, and the h2 `Tracking volo singolo`. No string `Un volo alla volta` remains in the built page.
  - in `scripts/prova-profilo.mjs`, a new check «14. Quando comprare su iPhone» (WebKit, `devices['iPhone 14']`) at `/storico/?da=BRI&a=STN&profilo=premium`:
    - segment `ar` is checked on open;
    - tapping `andata` redraws the chart (the `svg[role=img]` aria-label changes);
    - a touch drag across the chart (`page.touchscreen` / dispatched touch events) changes the `[data-comprare-settimana]` text to a visible week, and the page scrollX stays 0;
    - `ArrowLeft` on the focused chart changes the panel;
    - `?dir=ritorno` opens on `ritorno`;
    - a return-only route has `ar` and `andata` disabled;
    - no horizontal scroll at 375 px.

    Gratis still shows the lock and no segments.
- [ ] **Step 2:** Run `npm test` and `node scripts/prova-profilo.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement.**
  - **Chart** (`graficoRelativo`):
    - same `misure` / margins as today;
    - x = weeks from `max(12, farthest visible)` to 0, with «partenza» at the right;
    - the grey `grafico__da-osservare` rectangle with the text `ancora da osservare` covers from the far left to the farthest visible week;
    - the 0% line is drawn stronger, with the label `partenza` on the y side or `0%` (pick one and document it in DESIGN.md);
    - y ticks from `scalaPercento` as `+20%`, `0%`, `−20%`;
    - line and band from `percorsi`;
    - a cursor group (vertical line + dot) is moved on `pointerdown` / `pointermove` (with pointer capture) and on keys.
  - **Panel:** filled by `testoSettimana`. On open it shows the farthest visible week, or `testoNessunaSettimana`.
  - **Advice:** `testoQuandoComprareRelativo`.
  - **Andata / Ritorno views:** one figure per airline with its own chart, panel and advice.
  - **Andata e ritorno view:** one figure.
  - **Fetching:** fetch the other direction's file on demand, with a Map cache.
- [ ] **Step 4: Rename** «Un volo alla volta» → «Tracking volo singolo». Update `sito/DESIGN.md` (chart, panel, info, segments, 44 px targets).
- [ ] **Step 5:** Run `npm test` and `node scripts/prova-profilo.mjs`. Expected: all pass, with pristine output.
- [ ] **Step 6:** Commit: `feat(sito): Quando comprare con andata e ritorno, grafico da toccare e riquadro info`.

### Task 6: iPhone polish and accessibility pass

**Files:** `sito/statico/css/sito.css`, `sito/statico/js/storico.js`, `sito/pagine/storico.js`, `sito/DESIGN.md`, screenshots in `.superpowers/sdd/2026-12-01-quando-comprare-stesso-weekend/schermate/`.

- [ ] **Step 1:** Take before screenshots: WebKit iPhone 14 and iPhone SE (375 px), Premium and Gratis, light theme; all three segments; panel after a drag; info box open.
- [ ] **Step 2:** Polish with the impeccable skill: hierarchy of segment, chart, panel and advice; spacing; typography; the cursor's look; the grey area's legibility. Keep the Limonaia palette and DESIGN.md rules.
- [ ] **Step 3:** Accessibility pass with the design:accessibility-review skill:
  - AA contrast for every new text, including on the grey area;
  - 44 px targets;
  - focus ring on the chart and segments;
  - VoiceOver order: segments, info, chart, panel, advice;
  - reduced motion.
  - Fix what fails.
- [ ] **Step 4:** Take after screenshots. Run `npm test` and `node scripts/prova-profilo.mjs`. Expected: pass.
- [ ] **Step 5:** Commit: `fix(sito): rifinitura di Quando comprare su iPhone`.
- [ ] **Step 6 (controller only):** push, `gh workflow run sito.yml --ref feat/storico-profilo-premium` → prova.dovai.pages.dev; update the PR 21 description; send Bruno the preview and screenshots.
