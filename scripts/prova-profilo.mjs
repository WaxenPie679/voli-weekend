// Prova nel browser del profilo Gratis / Premium d'esempio (Chromium e WebKit, cioè anche Safari/iPhone).
// Prepara il sito in una cartella temporanea coi dati veri (o con --data <cartella>, come sito/build.js),
// lo serve in locale (scripts/serve.js, porta 5195: mai 5180) e controlla:
// 1. /?profilo=premium: «Weekend lungo» è un segmento attivo e porta biglietti di tipo lungo;
// 2. tornando a Gratis i lucchetti ci sono di nuovo, e il cambio si conta (all'apertura no);
// 3. con localStorage che lancia un'eccezione l'interruttore funziona, senza errori in console;
// 4. premium.json che risponde 500: striscia d'errore e lista Gratis;
// 5. ?volo= di un volo solo Premium in Gratis: il riquadro «Questo volo si vede con Premium», che lo apre;
// 6. senza JavaScript: niente interruttore, lucchetti come oggi;
// 13. telefono 375 px: interruttore nella riga del logo, nessuno scorrimento di lato;
// 11. /storico/?da=BRI&a=STN: in Premium un grafico (svg[role=img]) in «Quando comprare», in Gratis nessuno;
//     «Tracking volo singolo» e «Quando partire» disegnati; il cambio di profilo li rifà sul posto.
// 14. (solo WebKit, iPhone 14) «Quando comprare»: Direzione a tre voci, grafico da toccare e da tastiera, ?dir=ritorno,
//     tratta seguita solo al ritorno, nessuno scorrimento di lato a 375 px; in Gratis lucchetto e niente segmenti.
// Uso: node scripts/prova-profilo.mjs [--data <cartella>] [--schermate <cartella>]. Esce con 1 se qualcosa non va.
// Con --schermate salva quattro schermate di «Quando comprare» su iPhone 14 (andata e ritorno, andata, dopo il
// trascinamento, riquadro info aperto).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, webkit, devices } from 'playwright';
import { prepara } from '../sito/build.js';
import { createServer } from './serve.js';
import { chiaveVolo } from '../sito/statico/js/formati.js';

const PORTA = 5195;
const BASE = `http://127.0.0.1:${PORTA}`;
const argomenti = process.argv.slice(2);
const cartella = argomenti.includes('--data') ? argomenti[argomenti.indexOf('--data') + 1] : undefined;
const schermate = argomenti.includes('--schermate') ? argomenti[argomenti.indexOf('--schermate') + 1] : undefined;

const out = join(mkdtempSync(join(tmpdir(), 'dovai-prova-profilo-')), 'dist');
const preparato = await prepara({ cartella, out, profiloEsempio: true });
console.log(`Sito preparato in ${out}: ${preparato.voli} voli.`);

// Un volo solo Premium (non in voli.json), un weekend lungo che parte tra almeno una settimana.
const gratis = new Set(JSON.parse(readFileSync(join(out, 'voli.json'), 'utf8')).voli.map(v => v.k));
const traUnaSettimana = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
const soloPremium = JSON.parse(readFileSync(join(out, 'premium.json'), 'utf8')).voli
  .map(v => ({ ...v, k: chiaveVolo(v) }))
  .find(v => v.tipo === 'lungo' && v.va[0] > traUnaSettimana && !gratis.has(v.k));

// DATI DI PROVA (solo in questa cartella temporanea, mai nel sito): la raccolta notturna scrive i campi del grafico
// relativo solo dalle prossime notti, quindi qui si aggiungono a BRI-STN e STN-BRI righe inventate, per provare
// grafico, segmenti e tocco. E si toglie dall'indice l'andata di un'altra tratta di Bari, per averne una seguita
// solo al ritorno. Tutto il resto (voli, weekend, linee dei voli) è il dato vero.
const righeProva = (k, unita) => [
  [0, 0, 0, 0, unita], [1, -0.03, -0.08, 0.02, 11], [2, -0.06, -0.12, 0, 10], [3, -0.09, -0.16, -0.02, 9],
  [4, -0.12, -0.2, -0.04, 8], [5, -0.15, -0.24, -0.06, 7], [6, -0.14, -0.25, -0.05, 2], [7, -0.18, -0.28, -0.08, 5],
  [8, -0.2, -0.3, -0.1, 4], [9, -0.21, -0.31, -0.1, 1], [10, -0.22, -0.33, -0.12, 3],
].map(([w, med, p25, p75, n]) => [w, Math.round(med * k * 100) / 100, Math.round(p25 * k * 100) / 100, Math.round(p75 * k * 100) / 100, n]);
function conDatiDiProva(nome, k, andataRitorno) {
  const percorso = join(out, 'storico', 'tratte', `${nome}.json`);
  const f = JSON.parse(readFileSync(percorso, 'utf8'));
  for (const c of Object.values(f.compagnie ?? {})) {
    c.relativa = righeProva(k, 12);
    c.consiglioRelativo = { rise: 4, motivo: null, settimaneUtili: 8 };
  }
  if (andataRitorno) f.andataRitorno = { relativa: righeProva(0.8, 9), rise: null, motivo: null, settimaneUtili: 6 };
  writeFileSync(percorso, JSON.stringify(f));
}
conDatiDiProva('BRI-STN', 1, true);
conDatiDiProva('STN-BRI', 1.4, false);
const indiceProva = JSON.parse(readFileSync(join(out, 'storico', 'indice.json'), 'utf8'));
const tratteBari = indiceProva.bacini.flatMap(b => b.tratte ?? []);
const soloRitorno = tratteBari.find(t => t.o === 'BRI' && t.d !== 'STN' && tratteBari.some(r => r.o === t.d && r.d === 'BRI'))?.d;
for (const b of indiceProva.bacini) b.tratte = (b.tratte ?? []).filter(t => !(t.o === 'BRI' && t.d === soloRitorno));
writeFileSync(join(out, 'storico', 'indice.json'), JSON.stringify(indiceProva));

const server = createServer({ root: out, port: PORTA });
await new Promise(ok => server.listen(PORTA, '127.0.0.1', ok));

const fallimenti = [];
function controlla(condizione, cosa) {
  console.log(`  ${condizione ? 'ok ' : 'NO '} ${cosa}`);
  if (!condizione) fallimenti.push(cosa);
}

// Una pagina nuova che raccoglie gli errori e i conteggi mandati a /api/conta (qui risponde sempre 204).
async function apri(browser, { opzioni = {}, prepara: primaDi } = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opzioni });
  const errori = [];
  const conteggi = [];
  await contesto.route('**/api/conta', async route => {
    try {
      conteggi.push(JSON.parse(route.request().postData() ?? '{}').e);
    } catch {
      // Un corpo strano non è un errore della pagina.
    }
    await route.fulfill({ status: 204 });
  });
  if (primaDi) await primaDi(contesto);
  const pagina = await contesto.newPage();
  pagina.on('pageerror', e => errori.push(`pageerror: ${e.message}`));
  pagina.on('console', m => { if (m.type() === 'error') errori.push(`console: ${m.text()}`); });
  return { contesto, pagina, errori, conteggi };
}

const profilo = p => p.evaluate(() => document.documentElement.dataset.profilo);
const visibili = (p, sel) => p.locator(sel).filter({ visible: true }).count();
// I conteggi vanno con sendBeacon: si aspetta un attimo che arrivino.
const aspettaConteggi = p => p.waitForTimeout(400);

const scatta = async (pagina, nome) => {
  if (!schermate) return;
  mkdirSync(schermate, { recursive: true });
  // Il cursore scivola in 120 ms: si aspetta che arrivi. La testata fissa non deve coprire i segmenti.
  await pagina.waitForTimeout(250);
  await pagina.locator('#quando-comprare').screenshot({ path: join(schermate, nome), style: '.intestazione { visibility: hidden !important; }' });
};

async function provaIphone(browser) {
  const { defaultBrowserType, ...iphone } = devices['iPhone 14'];
  const grafico = '#quando-comprare svg[role="img"]';
  // Un solo selettore, la Direzione in alto: si tocca l'etichetta, lo stato è nell'input radio.
  const segmento = (p, s) => p.locator(`label.segmento:has(input[name="dir"][value="${s}"])`);
  const scelto = (p, s) => p.locator(`input[name="dir"][value="${s}"]`).isChecked({ timeout: 5000 }).catch(() => false);
  const spento = (p, s) => p.locator(`input[name="dir"][value="${s}"]`).isDisabled({ timeout: 5000 }).catch(() => false);
  const pannello = p => p.locator('#quando-comprare [data-comprare-settimana]').first();
  const attributo = (l, a) => l.getAttribute(a, { timeout: 5000 }).catch(() => null);
  const testo = l => l.textContent({ timeout: 5000 }).catch(() => '');
  const lato = p => p.evaluate(() => ({ x: scrollX, lato: document.documentElement.scrollWidth - innerWidth }));
  {
    const { contesto, pagina, errori } = await apri(browser, { opzioni: iphone });
    await pagina.goto(`${BASE}/storico/?da=BRI&a=STN&profilo=premium`);
    await pagina.waitForSelector(grafico, { timeout: 15000 }).catch(() => {});
    controlla(await scelto(pagina, 'ar'), 'iPhone: la Direzione si apre su Andata e ritorno');
    controlla(await visibili(pagina, '#quando-comprare [data-segmento], #quando-comprare [role="radiogroup"]') === 0, 'iPhone: in «Quando comprare» nessun secondo selettore');
    controlla(/Settimana della partenza|settimane? prima/.test(await testo(pannello(pagina))), `iPhone: il riquadro dice la settimana più lontana (${await testo(pannello(pagina))})`);
    await pagina.locator(grafico).first().scrollIntoViewIfNeeded();
    await scatta(pagina, '1-andata-e-ritorno.png');
    const prima = await attributo(pagina.locator(grafico).first(), 'aria-label');
    await segmento(pagina, 'andata').tap();
    await pagina.waitForFunction(([sel, p]) => document.querySelector(sel)?.getAttribute('aria-label') !== p, [grafico, prima], { timeout: 5000 }).catch(() => {});
    const dopo = await attributo(pagina.locator(grafico).first(), 'aria-label');
    controlla(Boolean(dopo) && dopo !== prima && await scelto(pagina, 'andata'), `iPhone: «Andata» ridisegna il grafico (${dopo})`);
    controlla(pagina.url().includes('dir=andata'), `iPhone: Andata va nell'indirizzo (${pagina.url()})`);
    await pagina.locator(grafico).first().scrollIntoViewIfNeeded();
    await scatta(pagina, '2-andata.png');

    // Trascinare il dito sul grafico (eventi pointer di tipo touch): il riquadro segue la settimana.
    const testoPrima = await testo(pannello(pagina));
    const box = await pagina.locator(grafico).first().boundingBox();
    await pagina.evaluate(({ sel, box }) => {
      const svg = document.querySelector(sel);
      const y = box.y + box.height / 2;
      const manda = (tipo, x) => svg.dispatchEvent(new PointerEvent(tipo, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      manda('pointerdown', box.x + box.width * 0.5);
      for (let i = 1; i <= 10; i++) manda('pointermove', box.x + box.width * (0.5 + i * 0.046));
      manda('pointerup', box.x + box.width * 0.96);
    }, { sel: grafico, box });
    const testoDopo = await testo(pannello(pagina));
    controlla(testoDopo !== testoPrima && /Settimana della partenza|1 settimana prima/.test(testoDopo), `iPhone: trascinando a destra il riquadro arriva alla partenza (${testoDopo})`);
    controlla((await lato(pagina)).x === 0, 'iPhone: trascinando la pagina non scorre di lato');
    await scatta(pagina, '3-dopo-il-trascinamento.png');
    // Un tocco vero (touchscreen) a sinistra porta a una settimana lontana.
    await pagina.touchscreen.tap(box.x + box.width * 0.35, box.y + box.height / 2);
    const testoTocco = await testo(pannello(pagina));
    controlla(testoTocco !== testoDopo && /settimane prima/.test(testoTocco), `iPhone: un tocco a sinistra sceglie una settimana lontana (${testoTocco})`);
    // Tastiera: ← va a una settimana più lontana.
    await pagina.locator(grafico).first().focus();
    await pagina.keyboard.press('End');
    const testoFine = await testo(pannello(pagina));
    await pagina.keyboard.press('ArrowLeft');
    const testoFreccia = await testo(pannello(pagina));
    controlla(/Settimana della partenza/.test(testoFine) && testoFreccia !== testoFine && /1 settimana prima/.test(testoFreccia), `iPhone: End e poi ← cambiano settimana (${testoFreccia})`);
    // Il riquadro info si apre col tocco.
    await pagina.locator('#quando-comprare summary', { hasText: 'Come leggere il grafico' }).tap();
    controlla(await pagina.locator('#quando-comprare details[data-comprare-info]').evaluate(d => d.open), 'iPhone: «Come leggere il grafico» si apre');
    controlla((await testo(pagina.locator('#quando-comprare details[data-comprare-info]'))).includes('su almeno 3 voli'), 'iPhone: in Andata il riquadro info parla di voli');
    await scatta(pagina, '4-info-aperto.png');
    controlla(errori.length === 0, `iPhone: nessun errore in console ${errori.join(' | ')}`);

    // ?dir=ritorno si apre su Ritorno.
    await pagina.goto(`${BASE}/storico/?da=BRI&a=STN&dir=ritorno&profilo=premium`);
    await pagina.waitForSelector(grafico, { timeout: 15000 }).catch(() => {});
    controlla(await scelto(pagina, 'ritorno'), 'iPhone: con ?dir=ritorno si apre su Ritorno');
    // Dal Ritorno, Andata e ritorno carica l'altro file (una volta sola).
    await segmento(pagina, 'ar').tap();
    await pagina.waitForFunction(() => document.querySelector('input[name="dir"][value="ar"]')?.checked, null, { timeout: 5000 }).catch(() => {});
    await pagina.waitForSelector(grafico, { timeout: 15000 }).catch(() => {});
    await pagina.waitForTimeout(300);
    controlla(/^Andata e ritorno/.test(await attributo(pagina.locator(grafico).first(), 'aria-label')), 'iPhone: dal Ritorno «Andata e ritorno» carica il file dell\'andata');
    // Una tratta seguita solo al ritorno: Andata e ritorno e Andata spenti.
    if (soloRitorno) {
      await pagina.goto(`${BASE}/storico/?da=BRI&a=${soloRitorno}&profilo=premium`);
      await pagina.waitForFunction(() => document.querySelector('input[name="dir"][value="ritorno"]')?.checked, null, { timeout: 15000 }).catch(() => {});
      controlla(await spento(pagina, 'ar') && await spento(pagina, 'andata') && !(await spento(pagina, 'ritorno')), `iPhone: tratta solo al ritorno (${soloRitorno}): Andata e ritorno e Andata spenti`);
    } else {
      controlla(false, 'trovata una tratta di Bari da seguire solo al ritorno');
    }
    controlla(errori.length === 0, `iPhone: nessun errore in console ${errori.join(' | ')}`);
    await contesto.close();
  }
  // 375 px: nessuno scorrimento di lato, anche toccando i segmenti.
  {
    const { contesto, pagina, errori } = await apri(browser, { opzioni: { ...iphone, viewport: { width: 375, height: 812 } } });
    await pagina.goto(`${BASE}/storico/?da=BRI&a=STN&profilo=premium`);
    await pagina.waitForSelector(grafico, { timeout: 15000 }).catch(() => {});
    const a = await lato(pagina);
    await segmento(pagina, 'ritorno').tap();
    await pagina.waitForTimeout(300);
    const b = await lato(pagina);
    controlla(a.lato <= 0 && b.lato <= 0, `iPhone 375 px: nessuno scorrimento di lato (${a.lato}, ${b.lato})`);
    const piccoli = await pagina.evaluate(() => [...document.querySelectorAll('label.segmento:has(input[name="dir"]), #quando-comprare summary')]
      .map(el => el.getBoundingClientRect()).filter(r => r.height < 44 || r.width < 44).length);
    controlla(piccoli === 0, `iPhone 375 px: Direzione e «Come leggere il grafico» alti almeno 44 px (${piccoli} più piccoli)`);
    // In Gratis: lucchetto, nessun segmento.
    await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').tap();
    await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'gratis');
    await pagina.waitForTimeout(300);
    controlla(await visibili(pagina, '#quando-comprare a[data-conta="premium-passa"]') === 1
      && await pagina.locator(grafico).count() === 0, 'iPhone in Gratis: lucchetto, nessun grafico');
    controlla(errori.length === 0, `iPhone 375 px: nessun errore in console ${errori.join(' | ')}`);
    await contesto.close();
  }
}

async function prova(tipo) {
  console.log(`\n${tipo.name()}`);
  const browser = await tipo.launch();
  try {
    // 1 · Premium dall'indirizzo: Weekend lungo attivo, biglietti lunghi.
    {
      const { contesto, pagina, errori, conteggi } = await apri(browser);
      await pagina.goto(`${BASE}/?profilo=premium`);
      await pagina.waitForSelector('input[name="tipo"][value="lungo"]:not([disabled])', { timeout: 15000 });
      controlla(await profilo(pagina) === 'premium', 'aperta in Premium');
      controlla(await pagina.getByText("Stai guardando Premium d'esempio, con i dati veri. Premium non è ancora in vendita.").isVisible(), 'striscia Premium visibile');
      controlla(await visibili(pagina, 'a[data-conta="premium-lucchetto"]') === 0, 'in Premium nessun lucchetto visibile');
      controlla(await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').getAttribute('aria-checked') === 'true', 'interruttore su Premium');
      await pagina.locator('label.segmento', { hasText: 'Weekend lungo' }).click();
      await pagina.waitForSelector('article[data-tipo="lungo"]', { timeout: 5000 }).catch(() => {});
      const lunghi = await pagina.locator('.biglietti article[data-tipo="lungo"]').count();
      const tutti = await pagina.locator('.biglietti article[data-k]').count();
      controlla(lunghi > 0 && lunghi === tutti, `«Weekend lungo» mostra solo weekend lunghi (${lunghi} su ${tutti})`);
      controlla((await pagina.locator('.filtri__riepilogo').textContent()).includes('Weekend lungo'), 'il riepilogo dice Weekend lungo');
      controlla((await pagina.locator('#f-tipo-spiega').textContent()) === 'Parti da giovedì, torni entro lunedì.', 'con Weekend lungo la spiegazione è quella del weekend lungo');
      // L'indirizzo si aggiorna quando ci si ferma un attimo (esplora.js, 250 ms).
      await pagina.waitForURL(/tipo=lungo/, { timeout: 3000 }).catch(() => {});
      controlla(pagina.url().includes('tipo=lungo') && pagina.url().includes('profilo=premium'), `indirizzo con tipo=lungo e profilo=premium (${pagina.url()})`);
      const mesi = await pagina.locator('#f-mese option').count();
      controlla(mesi > 4 && mesi <= 13, `mesi fino a 12 (${mesi - 1} mesi)`);
      const testiMesi = await pagina.locator('#f-mese option').allTextContents();
      const conMarca = testiMesi.filter(t => t.endsWith(' · Premium')).length;
      controlla(conMarca > 0 && conMarca === await pagina.locator('#f-mese option[data-premium]').count(), `i mesi aggiunti da Premium hanno l'etichetta (${conMarca})`);
      controlla(testiMesi.slice(1, 4).every(t => !t.includes('Premium')), 'i primi tre mesi, gratis, non l\'hanno');
      controlla(await pagina.locator('.biglietti .biglietto__visto', { hasText: /visto (stanotte|il )/ }).count() > 0, 'i voli notturni dicono «visto stanotte» o «visto il …»');

      // 2 · Di nuovo Gratis: lucchetti, niente weekend lunghi, il cambio si conta una volta; l'apertura no.
      await aspettaConteggi(pagina);
      controlla(!conteggi.includes('profilo-premium'), 'aprire in Premium dall\'indirizzo non si conta');
      await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').click();
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'gratis');
      await pagina.waitForTimeout(500);
      controlla(await visibili(pagina, 'a[data-conta="premium-lucchetto"]') > 0, 'in Gratis i lucchetti ci sono');
      controlla(await pagina.locator('.biglietti article[data-tipo="lungo"]').count() === 0, 'in Gratis niente weekend lunghi');
      controlla(await pagina.locator('input[name="tipo"]:not([disabled])').count() === 0, 'in Gratis le voci Premium sono spente');
      controlla(!pagina.url().includes('profilo='), `in Gratis l'indirizzo non ha profilo (${pagina.url()})`);
      controlla(await pagina.locator('.biglietti article[data-k]').count() > 0, 'in Gratis la lista ha biglietti');
      await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').click();
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'premium');
      await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').press('ArrowRight');
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'premium');
      await aspettaConteggi(pagina);
      controlla(conteggi.filter(e => e === 'profilo-gratis').length === 1 && conteggi.filter(e => e === 'profilo-premium').length === 1,
        `cambi contati una volta per pagina (${conteggi.filter(e => e.startsWith('profilo')).join(', ')})`);
      controlla(await pagina.evaluate(() => localStorage.getItem('dovai-profilo')) === 'premium', 'la scelta è salvata');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 3 · localStorage che lancia un'eccezione (Safari privato, dati bloccati).
    {
      const { contesto, pagina, errori } = await apri(browser, {
        prepara: c => c.addInitScript(() => {
          Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('bloccato', 'SecurityError'); } });
        }),
      });
      await pagina.goto(`${BASE}/`);
      await pagina.waitForSelector('.filtri--vivo');
      controlla(await profilo(pagina) === 'gratis', 'senza memoria si apre in Gratis');
      await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').click();
      await pagina.waitForSelector('input[name="tipo"][value="lungo"]:not([disabled])', { timeout: 15000 });
      controlla(await profilo(pagina) === 'premium', 'l\'interruttore passa a Premium anche senza localStorage');
      await pagina.locator('.profilo-striscia a', { hasText: 'Torna a Gratis' }).click();
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'gratis');
      controlla(await pagina.evaluate(() => document.activeElement?.dataset?.profiloScegli) === 'gratis', '«Torna a Gratis» lascia il fuoco sulla voce Gratis');
      controlla(errori.length === 0, `nessun errore in console senza localStorage ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 4 · premium.json che non arriva: si resta in Gratis e la striscia lo dice.
    {
      const { contesto, pagina, errori } = await apri(browser, { prepara: c => c.route('**/premium.json', r => r.fulfill({ status: 500, body: 'no' })) });
      await pagina.goto(`${BASE}/puglia/?profilo=premium`);
      await pagina.waitForSelector('.profilo-striscia__errore:not(:empty)', { timeout: 15000 });
      controlla(await pagina.getByText('I dati Premium adesso non si caricano.').isVisible(), 'striscia d\'errore visibile');
      controlla(await profilo(pagina) === 'gratis', 'il profilo torna Gratis');
      await pagina.waitForSelector('.filtri--vivo');
      controlla(await pagina.locator('.biglietti article[data-k]').count() > 0, 'la lista Gratis c\'è');
      controlla(await visibili(pagina, 'a[data-conta="premium-lucchetto"]') > 0, 'i lucchetti ci sono');
      controlla(await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').getAttribute('aria-checked') === 'true', 'interruttore su Gratis');
      const altri = errori.filter(e => !/500|Internal Server Error|Failed to load resource/i.test(e));
      controlla(altri.length === 0, `nessun altro errore ${altri.join(' | ')}`);
      await contesto.close();
    }

    // 4b · La riga d'errore (role="status") è già nella pagina prima dell'errore, così i lettori di schermo la annunciano.
    {
      const { contesto, pagina } = await apri(browser, { prepara: c => c.route('**/premium.json', r => r.fulfill({ status: 500, body: 'no' })) });
      await pagina.goto(`${BASE}/puglia/`);
      await pagina.waitForSelector('.filtri--vivo');
      const resa = () => pagina.evaluate(() => {
        for (let el = document.querySelector('.profilo-striscia__errore'); el; el = el.parentElement) if (getComputedStyle(el).display === 'none') return false;
        return true;
      });
      controlla(await resa(), 'la riga d\'errore c\'è già (non display:none) prima dell\'errore');
      await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').click();
      await pagina.waitForSelector('.profilo-striscia__errore:not(:empty)', { timeout: 15000 });
      controlla(await resa() && await pagina.getByText('I dati Premium adesso non si caricano.').isVisible(), 'dopo il clic l\'errore si vede nella stessa riga');
      await contesto.close();
    }

    // 5 · ?volo= di un volo solo Premium aperto in Gratis.
    if (soloPremium) {
      const { contesto, pagina, errori } = await apri(browser);
      await pagina.goto(`${BASE}/?volo=${encodeURIComponent(soloPremium.k)}`);
      await pagina.waitForSelector('.volo-premium', { timeout: 15000 });
      controlla(await pagina.getByText('Questo volo si vede con Premium').isVisible(), 'riquadro «Questo volo si vede con Premium»');
      await pagina.locator('.volo-premium a').click();
      await pagina.waitForSelector(`article[data-k="${soloPremium.k}"] details[open]`, { timeout: 15000 }).catch(() => {});
      controlla(await pagina.locator(`article[data-k="${soloPremium.k}"] details[open]`).count() === 1, 'col link il volo si apre in Premium');
      controlla(await pagina.locator('.volo-premium').count() === 0, 'il riquadro sparisce');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    } else {
      controlla(false, 'trovato un volo solo Premium per provare ?volo=');
    }

    // 7 · Mentre premium.json arriva (lento): niente lucchetti sui biglietti, «Weekend lungo» spento non si vede.
    {
      const { contesto, pagina, errori } = await apri(browser, {
        prepara: c => c.route('**/premium.json', async r => { await new Promise(ok => setTimeout(ok, 2500)); await r.continue(); }),
      });
      await pagina.goto(`${BASE}/?profilo=premium`);
      await pagina.waitForTimeout(800);
      const pronto = await pagina.locator('input[name="tipo"][value="lungo"]:not([disabled])').count();
      if (pronto === 0) {
        controlla(await visibili(pagina, '.premium-chiuso') === 0, 'in attesa dei dati nessun lucchetto sui biglietti');
        controlla(!(await pagina.locator('label.segmento', { hasText: 'Weekend lungo' }).isVisible()), 'in attesa dei dati «Weekend lungo» spento non si vede');
      } else {
        controlla(false, 'i dati Premium dovevano essere ancora in arrivo');
      }
      await pagina.waitForSelector('input[name="tipo"][value="lungo"]:not([disabled])', { timeout: 15000 });
      controlla(await pagina.locator('label.segmento', { hasText: 'Weekend lungo' }).isVisible(), 'arrivati i dati «Weekend lungo» si vede');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 8 · Cambio a Premium mentre voli.json arriva ancora: la lista lo recupera.
    {
      const { contesto, pagina, errori } = await apri(browser, {
        prepara: c => c.route('**/voli.json', async r => { await new Promise(ok => setTimeout(ok, 2000)); await r.continue(); }),
      });
      await pagina.goto(`${BASE}/`);
      await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').click();
      await pagina.waitForSelector('input[name="tipo"][value="lungo"]:not([disabled])', { timeout: 15000 }).catch(() => {});
      controlla(await pagina.locator('input[name="tipo"][value="lungo"]:not([disabled])').count() === 1, 'il cambio fatto durante il caricamento non si perde');
      controlla(await pagina.locator('#f-mese option').count() > 4, 'e i mesi arrivano a 12');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 9 · Il link del riquadro Premium in home cambia profilo senza ricaricare.
    {
      const { contesto, pagina, errori } = await apri(browser);
      await pagina.goto(`${BASE}/`);
      await pagina.waitForSelector('.filtri--vivo');
      await pagina.evaluate(() => { window.__stessaPagina = true; });
      await pagina.locator('.riquadro--premium a', { hasText: "Guarda com'è Premium" }).click();
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'premium', null, { timeout: 15000 }).catch(() => {});
      controlla(await profilo(pagina) === 'premium' && await pagina.evaluate(() => window.__stessaPagina === true), 'il link del riquadro accende Premium sul posto');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 10 · Pagine senza esploratore: il profilo vale dallo stato, premium.json non si scarica.
    {
      let richieste = 0;
      const { contesto, pagina, errori } = await apri(browser, {
        prepara: c => c.route('**/premium.json', r => { richieste++; return r.fulfill({ status: 500, body: 'no' }); }),
      });
      await pagina.goto(`${BASE}/come-funziona/?profilo=premium`);
      await pagina.waitForTimeout(600);
      controlla(await profilo(pagina) === 'premium', 'come funziona si apre in Premium');
      await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').click();
      await pagina.locator('[role="radio"][data-profilo-scegli="premium"]').click();
      await pagina.waitForTimeout(400);
      controlla(await profilo(pagina) === 'premium', 'il cambio funziona senza dati');
      controlla(richieste === 0, `nessuna richiesta di premium.json (${richieste})`);
      controlla(!(await pagina.getByText('I dati Premium adesso non si caricano.').isVisible()), 'nessun errore mostrato');
      controlla(errori.length === 0, `nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 11 · Storico prezzi: il grafico di «Quando comprare» solo in Premium; le altre due parti in tutti e due.
    {
      const { contesto, pagina, errori } = await apri(browser);
      const grafici = '#quando-comprare svg[role="img"]';
      await pagina.goto(`${BASE}/storico/?da=BRI&a=STN&profilo=premium`);
      await pagina.waitForSelector(grafici, { timeout: 15000 }).catch(() => {});
      controlla(await visibili(pagina, grafici) > 0, 'storico in Premium: grafico vero in «Quando comprare»');
      const etichetta = await pagina.locator(grafici).first().getAttribute('aria-label').catch(() => '');
      controlla(/settimane? prima, di solito |Settimana della partenza|nessuna settimana vista/.test(etichetta ?? ''), `il grafico dice il dato chiave (${etichetta})`);
      controlla((await pagina.locator('#quando-comprare .storico-consiglio').first().textContent().catch(() => '')).length > 0, 'sotto il grafico la frase su quando comprare');
      controlla(await visibili(pagina, '#un-volo svg[role="img"]') === 1, 'storico: la linea di «Tracking volo singolo»');
      const colonnePremium = await pagina.locator('[data-colonne] .colonna').count();
      controlla(colonnePremium > 40, `storico in Premium: 12 mesi di weekend (${colonnePremium})`);
      controlla((await pagina.locator('[data-evidenza]').textContent()).startsWith('Il weekend più economico nei prossimi 12 mesi'), 'in evidenza il più economico dei 12 mesi');
      controlla(await visibili(pagina, '[data-dettaglio] article.biglietto') === 1, 'il biglietto del weekend scelto');
      // Weekend lungo: le colonne si rifanno coi soli weekend lunghi.
      await pagina.locator('#quando-partire label.segmento', { hasText: 'Weekend lungo' }).click();
      await pagina.waitForTimeout(300);
      const tipiDettaglio = await pagina.locator('[data-dettaglio] article.biglietto').getAttribute('data-tipo').catch(() => null);
      controlla(tipiDettaglio === 'lungo' || await pagina.locator('[data-dettaglio] article').count() === 0, `con Weekend lungo il biglietto è un weekend lungo (${tipiDettaglio})`);
      controlla(!pagina.url().includes('profilo=gratis') && pagina.url().includes('da=BRI') && pagina.url().includes('a=STN'), `indirizzo con la tratta (${pagina.url()})`);

      // A Gratis sul posto: niente grafico, lucchetto e Passa a Premium, 3 mesi.
      await pagina.locator('[role="radio"][data-profilo-scegli="gratis"]').click();
      await pagina.waitForFunction(() => document.documentElement.dataset.profilo === 'gratis');
      await pagina.waitForTimeout(400);
      controlla(await pagina.locator(grafici).count() === 0, 'storico in Gratis: nessun grafico in «Quando comprare»');
      controlla(await visibili(pagina, '#quando-comprare a[data-conta="premium-passa"]') === 1, 'storico in Gratis: «Passa a Premium»');
      const colonneGratis = await pagina.locator('[data-colonne] .colonna').count();
      controlla(colonneGratis >= 12 && colonneGratis <= 14, `storico in Gratis: 3 mesi di weekend (${colonneGratis})`);
      controlla(await visibili(pagina, '.storico-oltre') === 1, 'storico in Gratis: le colonne grigie col lucchetto');
      controlla(await visibili(pagina, '#un-volo svg[role="img"]') === 1, 'storico in Gratis: «Tracking volo singolo» resta');

      // «Guarda com'è Premium» riaccende Premium sul posto.
      await pagina.locator('#quando-comprare a', { hasText: "Guarda com'è Premium" }).click();
      await pagina.waitForSelector(grafici, { timeout: 15000 }).catch(() => {});
      controlla(await visibili(pagina, grafici) > 0, '«Guarda com\'è Premium» mostra il grafico sul posto');

      // Ritorno e un'altra data: la linea cambia senza errori.
      await pagina.locator('label.segmento:has(input[name="dir"][value="ritorno"])').click();
      await pagina.waitForFunction(() => document.querySelector('[data-titolo]')?.textContent.startsWith('Londra'), null, { timeout: 5000 }).catch(() => {});
      controlla(pagina.url().includes('dir=ritorno'), `l'indirizzo dice il ritorno (${pagina.url()})`);
      controlla((await pagina.locator('[data-titolo]').textContent()).startsWith('Londra → Bari'), 'col Ritorno la tratta è Londra → Bari');
      const date = await pagina.locator('#s-data option').count();
      if (date > 1) await pagina.locator('#s-data').selectOption({ index: date - 1 });
      controlla(await visibili(pagina, '#un-volo svg[role="img"]') === 1, 'un\'altra data ridisegna la linea');
      controlla(errori.length === 0, `storico: nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 12 · Storico aperto in Gratis: nessun grafico in «Quando comprare» fin dall'apertura.
    {
      const { contesto, pagina, errori } = await apri(browser);
      await pagina.goto(`${BASE}/storico/?da=BRI&a=STN`);
      await pagina.waitForSelector('[data-colonne] .colonna', { timeout: 15000 });
      controlla(await pagina.locator('#quando-comprare svg[role="img"]').count() === 0, 'storico aperto in Gratis: nessun svg[role=img] in «Quando comprare»');
      controlla(await pagina.locator('[data-titolo]').textContent().then(t => t.startsWith('Bari → Londra')), 'la tratta dall\'indirizzo');
      // Il biglietto aperto qui non rimanda a sé stesso né all'ancora #te-lo-scriviamo, che qui non c'è.
      controlla(await pagina.locator('[data-dettaglio] a[href="#te-lo-scriviamo"], [data-dettaglio] a[href^="/storico/"]').count() === 0, 'nel biglietto dello storico niente «Ricevilo prima» né «Storico prezzi»');
      // Una tratta che non seguiamo: lo si dice, poi la prima che seguiamo da lì.
      await pagina.goto(`${BASE}/storico/?da=BRI&a=XXX`);
      await pagina.waitForSelector('[data-avviso]:not([hidden])', { timeout: 15000 }).catch(() => {});
      controlla((await pagina.locator('[data-avviso]').textContent()).startsWith('Questa tratta non la seguiamo ancora'), 'tratta non seguita: la riga che lo dice');
      controlla(errori.length === 0, `storico Gratis: nessun errore in console ${errori.join(' | ')}`);
      await contesto.close();
    }

    // 13 · Telefono: l'interruttore sta nella riga del logo, la testata non cresce; niente scorrimento di lato.
    {
      const { contesto, pagina } = await apri(browser, { opzioni: { viewport: { width: 375, height: 812 } } });
      for (const indirizzo of ['/', '/?profilo=premium', '/storico/?da=BRI&a=STN', '/storico/?da=BRI&a=STN&profilo=premium']) {
        await pagina.goto(`${BASE}${indirizzo}`);
        await pagina.waitForTimeout(800);
        const m = await pagina.evaluate(() => {
          const logo = document.querySelector('.intestazione__logo').getBoundingClientRect();
          const voce = document.querySelector('.profilo').getBoundingClientRect();
          return { testa: document.querySelector('.intestazione').offsetHeight, stessaRiga: Math.abs((logo.top + logo.bottom) / 2 - (voce.top + voce.bottom) / 2) < 6, lato: document.documentElement.scrollWidth - innerWidth };
        });
        controlla(m.stessaRiga && m.testa <= 112 && m.lato <= 0, `telefono ${indirizzo}: interruttore accanto al logo, testata ${m.testa} px, scorrimento di lato ${m.lato}`);
      }
      await contesto.close();
    }

    // 14 · «Quando comprare» su iPhone (WebKit): segmenti, grafico da toccare, tastiera, niente scorrimento di lato.
    if (tipo === webkit) await provaIphone(browser);

    // 6 · Senza JavaScript il sito è quello Gratis di oggi.
    {
      const { contesto, pagina } = await apri(browser, { opzioni: { javaScriptEnabled: false } });
      await pagina.goto(`${BASE}/?profilo=premium`);
      controlla(await visibili(pagina, '[role="radiogroup"]') === 0, 'senza JavaScript l\'interruttore non si vede');
      controlla(await visibili(pagina, 'a[data-conta="premium-lucchetto"]') > 0, 'senza JavaScript i lucchetti ci sono');
      controlla(await visibili(pagina, '.profilo-striscia') === 0, 'senza JavaScript niente striscia');
      await contesto.close();
    }
  } finally {
    await browser.close();
  }
}

try {
  for (const tipo of [chromium, webkit]) await prova(tipo);
} finally {
  server.close();
  rmSync(join(out, '..'), { recursive: true, force: true });
}

if (fallimenti.length) {
  console.error(`\n${fallimenti.length} controlli non passati:\n- ${fallimenti.join('\n- ')}`);
  process.exit(1);
}
console.log('\nTutto ok.');
