// La pagina «Storico prezzi» nel browser: sceglie la tratta, carica il suo file di storico/ e disegna le tre parti.
// - Quando comprare (solo Premium d'esempio): per compagnia la curva del prezzo tipico prima della partenza, con la
//   fascia dove cade la metà dei prezzi, e sotto la frase del consiglio (testoQuandoComprare).
// - Un volo alla volta: la linea a gradini del prezzo di un volo da quando lo seguiamo.
// - Quando partire: il prezzo più basso di ogni weekend (voli.json, e in Premium anche premium.json); toccando un
//   weekend si apre il suo biglietto.
// La logica sta in storico-logica.js; qui solo il DOM. Il profilo lo dice data-profilo su <html> (profilo.js).
import { h, grezzo } from './html.js';
import { giornoBreve, MESI, plurale, CITTA_DI_PARTENZA } from './formati.js';
import { biglietto } from './biglietto-html.js';
import { daPartire, fondiVoli } from './logica.js';
import {
  rigaStato, testoQuandoComprare, nomeTratta, cittaMeta, destinazioni, haTratta, scegliTratta, giorniSeguiti,
  weekendDaMostrare, piuEconomico, scale, priceDomain, curvePaths, stepPoints, upcomingDepartures,
} from './storico-logica.js';

const radice = document.documentElement;
const pagina = document.querySelector('.storico');
const NOMI = { ryanair: 'Ryanair', wizz: 'Wizz Air' };
const nomeCia = c => NOMI[c] ?? c;
// Sotto questi giorni un volo è «nuovo»: la nota dice che la linea si allunga.
const VOLO_NUOVO = 28;
const euro = n => `${Math.round(n)} €`;

async function leggi(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

// ---------- Grafici SVG ----------

// Il disegno (viewBox) è largo quanto il suo posto sulla pagina, così le scritte restano a 12 px anche sul telefono.
const M = { su: 14, destra: 14, giu: 30, sinistra: 48 };
const misure = larghezza => {
  const L = Math.round(Math.min(760, Math.max(280, larghezza || 600)));
  return { L, A: L < 480 ? 200 : 240 };
};

// Le tre righe orizzontali dei prezzi, con l'etichetta a sinistra.
function righePrezzo(lo, hi, sy, L) {
  const valori = [lo, (lo + hi) / 2, hi];
  return valori.map(v => h`<line class="grafico__riga" x1="${M.sinistra}" x2="${L - M.destra}" y1="${sy(v)}" y2="${sy(v)}"/><text class="grafico__asse" x="${M.sinistra - 8}" y="${sy(v) + 4}" text-anchor="end">${euro(v)}</text>`).join('');
}

// Quando comprare: x = settimane prima della partenza (a sinistra le più lontane, a destra la partenza).
// Le tacche dell'asse orizzontale stanno a 80 px l'una dall'altra almeno: «partenza» a destra, le settimane verso sinistra.
function graficoCurva(curva, etichetta, larghezza) {
  const { L, A } = misure(larghezza);
  const righe = [...curva].sort((a, b) => b[0] - a[0]);
  const lontana = righe[0][0];
  const [lo, hi] = priceDomain(righe.flatMap(r => [r[2], r[3]]));
  const sx = scale(lontana, 0, M.sinistra, L - M.destra);
  const sy = scale(lo, hi, A - M.giu, M.su);
  const { line, band } = curvePaths(righe, sx, sy);
  const quante = Math.max(2, Math.floor((L - M.sinistra - M.destra) / 80));
  const passo = Math.max(1, Math.ceil(lontana / (quante - 1)));
  const tacche = [];
  for (let w = 0; w <= lontana; w += passo) tacche.push(w);
  const ancora = w => (w === 0 ? 'end' : sx(w) - M.sinistra < 30 ? 'start' : 'middle');
  const asseX = tacche.map(w => h`<text class="grafico__asse" x="${sx(w)}" y="${A - 8}" text-anchor="${ancora(w)}">${w === 0 ? 'partenza' : `${w} sett.`}</text>`).join('');
  return h`<svg class="grafico" viewBox="0 0 ${L} ${A}" role="img" aria-label="${etichetta}" preserveAspectRatio="xMidYMid meet">
  ${grezzo(righePrezzo(lo, hi, sy, L))}
  <path class="grafico__fascia" d="${band}"/>
  <path class="grafico__linea" d="${line}"/>
  ${grezzo(asseX)}
</svg>`;
}

// Un volo alla volta: la linea a gradini giorno per giorno; dove il volo non era in vendita la linea si interrompe.
function graficoVolo(punti, etichetta, larghezza) {
  const { L, A } = misure(larghezza);
  const prezzi = punti.map(p => p[1]).filter(p => p != null);
  const [lo, hi] = priceDomain(prezzi);
  const sx = scale(0, Math.max(1, punti.length - 1), M.sinistra, L - M.destra);
  const sy = scale(lo, hi, A - M.giu, M.su);
  let d = '';
  let prima = null;
  punti.forEach(([, p], i) => {
    if (p == null) { prima = null; return; }
    const x = sx(i);
    const y = sy(p);
    d += prima == null ? `M${x},${y}` : `H${x}V${y}`;
    if (i === punti.length - 1 || punti[i + 1][1] == null) d += `H${Math.min(L - M.destra, x + (punti.length > 1 ? sx(1) - sx(0) : 0))}`;
    prima = p;
  });
  const ultimo = punti.length - 1;
  const fine = punti[ultimo][1];
  const tacche = [0, Math.floor(ultimo / 2), ultimo].filter((v, i, a) => a.indexOf(v) === i);
  const asseX = tacche.map(i => h`<text class="grafico__asse" x="${sx(i)}" y="${A - 8}" text-anchor="${i === 0 ? 'start' : i === ultimo ? 'end' : 'middle'}">${giornoBreve(punti[i][0])}</text>`).join('');
  const punto = fine == null ? '' : h`<circle class="grafico__punto" cx="${sx(ultimo)}" cy="${sy(fine)}" r="5"/>`;
  return h`<svg class="grafico" viewBox="0 0 ${L} ${A}" role="img" aria-label="${etichetta}" preserveAspectRatio="xMidYMid meet">
  ${grezzo(righePrezzo(lo, hi, sy, L))}
  <path class="grafico__linea grafico__linea--gradini" d="${d}"/>
  ${grezzo(punto)}
  ${grezzo(asseX)}
</svg>`;
}

// ---------- La pagina ----------

async function avvia() {
  const stati = Object.fromEntries([...pagina.querySelectorAll('[data-stato]')].map(el => [el.dataset.stato, el]));
  const blocco = pagina.querySelector('[data-tratta]');
  const titolo = pagina.querySelector('[data-titolo]');
  const avviso = pagina.querySelector('[data-avviso]');
  const riga = document.querySelector('[data-riga]');
  const sceltaDa = pagina.querySelector('#s-da');
  const sceltaA = pagina.querySelector('#s-a');
  const direzioni = [...pagina.querySelectorAll('input[name="dir"]')];
  const sceltaData = pagina.querySelector('#s-data');
  const comprare = pagina.querySelector('[data-comprare]');
  const volo = pagina.querySelector('[data-volo]');
  const notaVolo = pagina.querySelector('[data-volo-nota]');
  const evidenza = pagina.querySelector('[data-evidenza]');
  const colonne = pagina.querySelector('[data-colonne]');
  const dettaglio = pagina.querySelector('[data-dettaglio]');
  const tipi = [...pagina.querySelectorAll('input[name="tipo"]')];
  const spiegaTipo = pagina.querySelector('#s-tipo-spiega');
  const affiliato = pagina.dataset.affiliato ?? '';
  const adesso = new Date();

  function mostraStato(quale) {
    for (const [nome, el] of Object.entries(stati)) el.hidden = nome !== quale;
    blocco.hidden = quale !== null;
  }

  // Aperta già in Premium: i dati Premium si chiedono subito, ma lo storico non li aspetta (sono il file più grosso):
  // arrivano dopo, quando «Quando comprare» e «Quando partire» si rifanno (vedi il fondo di avvia).
  const inPremium = () => radice.dataset.profilo === 'premium';
  let premiumDati = null;
  if (inPremium()) window.dovaiPremium?.()?.catch(() => {});

  let indice;
  let gratis;
  try {
    [indice, gratis] = await Promise.all([leggi('/storico/indice.json'), leggi('/voli.json')]);
  } catch (e) {
    mostraStato('errore');
    throw e;
  }
  const aeroporti = Object.fromEntries((gratis.bacini ?? []).map(b => [b.slug, b.aeroporti]));
  const futuri = daPartire(gratis.voli ?? [], adesso);
  let scelta = scegliTratta(indice, aeroporti, location.search);
  let file = null;
  let turno = 0;
  const tratte = new Map();
  const trattaFile = (o, d) => {
    const k = `${o}-${d}`;
    if (!tratte.has(k)) tratte.set(k, leggi(`/storico/tratte/${k}.json`).catch(e => { tratte.delete(k); throw e; }));
    return tratte.get(k);
  };

  // L'indirizzo dice la tratta (si può mandare a qualcuno); ?profilo= lo tiene profilo.js.
  function scriviIndirizzo() {
    try {
      const u = new URL(location.href);
      u.searchParams.set('da', scelta.casa ?? '');
      if (scelta.meta) u.searchParams.set('a', scelta.meta); else u.searchParams.delete('a');
      if (scelta.ritorno) u.searchParams.set('dir', 'ritorno'); else u.searchParams.delete('dir');
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch {
      // Alcuni browser limitano replaceState: l'indirizzo resta com'è.
    }
  }

  function riempiScelta() {
    sceltaDa.value = scelta.casa ?? '';
    const mete = scelta.meta ? destinazioni(indice, scelta.casa) : [];
    const doppie = new Set(mete.map(m => m.citta).filter((c, i, a) => a.indexOf(c) !== i));
    sceltaA.innerHTML = mete.map(m => h`<option value="${m.d}">${doppie.has(m.citta) ? `${m.citta} (${m.d})` : m.citta}</option>`).join('');
    sceltaA.disabled = !mete.length;
    sceltaA.value = scelta.meta ?? '';
    // Una direzione si sceglie solo se ne seguiamo la tratta (alcune le seguiamo solo al ritorno).
    const c = { andata: scelta.meta && haTratta(indice, scelta.casa, scelta.meta), ritorno: scelta.meta && haTratta(indice, scelta.meta, scelta.casa) };
    for (const r of direzioni) {
      r.checked = (r.value === 'ritorno') === scelta.ritorno;
      r.disabled = !c[r.value];
    }
  }

  // ---------- 1 · Quando comprare (Premium) ----------
  function disegnaComprare() {
    if (!comprare) return;
    if (!inPremium() || !file) { comprare.innerHTML = ''; return; }
    const tratta = nomeTratta(scelta.casa, cittaMeta(scelta.meta, file.citta), scelta.ritorno);
    const conCurva = Object.entries(file.compagnie ?? {}).filter(([, c]) => c.curva?.length);
    // Due compagnie stanno affiancate da computer (CSS, da 900 px): ognuna ha metà del posto.
    const affiancate = conCurva.length > 1 && matchMedia('(min-width: 900px)').matches;
    const posto = affiancate ? (comprare.clientWidth - 28) / 2 : comprare.clientWidth;
    comprare.classList.toggle('storico-comprare--due', conCurva.length > 1);
    const parti = conCurva.map(([cia, c]) => {
      const righe = [...c.curva].sort((a, b) => b[0] - a[0]);
      const lontana = righe[0];
      const vicina = righe.at(-1);
      const etichetta = `${nomeCia(cia)}, ${tratta}, sola andata: a ${lontana[0]} settimane dalla partenza di solito ${euro(lontana[1])}, ${vicina[0] === 0 ? 'nella settimana della partenza' : `a ${vicina[0]} settimane`} ${euro(vicina[1])}.`;
      return h`<figure class="storico-figura">
  <figcaption class="storico-figura__titolo">${nomeCia(cia)}</figcaption>
  ${grezzo(graficoCurva(c.curva, etichetta, posto))}
  <p class="storico-consiglio">${testoQuandoComprare(c, file.giorni)}</p>
</figure>`;
    });
    comprare.innerHTML = parti.length
      ? h`<p class="storico-parte__spiega">Prezzo di sola andata, settimana per settimana prima della partenza: la linea è il prezzo di solito, la fascia è dove cade la metà dei prezzi.</p>${grezzo(parti.join(''))}`
      : h`<p class="storico-nota">${testoQuandoComprare({}, file.giorni)}</p>`;
  }

  // ---------- 2 · Un volo alla volta ----------
  function opzioniDate() {
    const voci = [];
    const piuCompagnie = Object.keys(file.compagnie ?? {}).length > 1;
    for (const [cia, c] of Object.entries(file.compagnie ?? {})) {
      for (const data of upcomingDepartures(c.voli ?? [], file.ultimoGiorno)) voci.push({ valore: `${cia}|${data}`, data, cia, piuCompagnie });
    }
    return voci.sort((a, b) => a.data.localeCompare(b.data) || a.cia.localeCompare(b.cia));
  }

  function riempiDate() {
    const voci = opzioniDate();
    const prima = sceltaData.value;
    sceltaData.innerHTML = voci.map(v => h`<option value="${v.valore}">${giornoBreve(v.data)}${v.piuCompagnie ? ` · ${nomeCia(v.cia)}` : ''}</option>`).join('');
    sceltaData.disabled = !voci.length;
    if (voci.some(v => v.valore === prima)) sceltaData.value = prima;
  }

  function disegnaVolo() {
    const [cia, data] = String(sceltaData.value).split('|');
    const voce = file.compagnie?.[cia]?.voli?.find(v => v[0] === data);
    if (!voce) {
      volo.innerHTML = '';
      notaVolo.textContent = 'Per questa tratta adesso non ci sono voli in vendita da seguire.';
      return;
    }
    const punti = stepPoints(voce[1], file.ultimoGiorno);
    const prezzi = punti.map(p => p[1]).filter(p => p != null);
    const n = giorniSeguiti(voce[1], file.ultimoGiorno);
    const oggi = punti.at(-1)[1];
    const tratta = nomeTratta(scelta.casa, cittaMeta(scelta.meta, file.citta), scelta.ritorno);
    const etichetta = `${tratta}, volo ${nomeCia(cia)} del ${giornoBreve(data)}, sola andata: seguito da ${plurale(n, 'giorno', 'giorni')}, ` +
      `primo prezzo ${euro(prezzi[0])}, ${oggi == null ? 'oggi non in vendita' : `oggi ${euro(oggi)}`}, il più basso ${euro(Math.min(...prezzi))}.`;
    volo.innerHTML = graficoVolo(punti, etichetta, volo.clientWidth);
    const giorni = plurale(n, 'giorno', 'giorni');
    notaVolo.textContent = n < VOLO_NUOVO ? `Lo seguiamo da ${giorni}: la linea si allunga ogni giorno.` : `Lo seguiamo da ${giorni}.`;
  }

  // ---------- 3 · Quando partire ----------
  let weekendScelto = null;
  const tipoScelto = () => tipi.find(t => t.checked)?.value ?? 'weekend';

  function voliDellaTratta() {
    const conPremium = inPremium() && premiumDati ? fondiVoli(futuri, daPartire(premiumDati.voli ?? [], adesso)) : futuri;
    return conPremium.filter(v => v.o === scelta.casa && v.d === scelta.meta);
  }

  function disegnaPartire() {
    const premium = inPremium() && Boolean(premiumDati);
    const tipo = premium ? tipoScelto() : 'weekend';
    if (spiegaTipo) spiegaTipo.textContent = tipo === 'lungo' ? spiegaTipo.dataset.lungo : spiegaTipo.dataset.weekend;
    const weekend = weekendDaMostrare(voliDellaTratta(), { profilo: premium ? 'premium' : 'gratis', tipo, adesso });
    const migliore = piuEconomico(weekend);
    const mesi = premium ? 12 : 3;
    const massimo = Math.max(1, ...weekend.map(s => s.piuBasso ?? 0));
    if (migliore) {
      const v = weekend.find(s => s.w === migliore.w).voli[0];
      evidenza.innerHTML = h`Il weekend più economico nei prossimi ${mesi} mesi: <span class="dato">${giornoBreve(v.va[0])} → ${giornoBreve(v.ri[0])}</span> · <strong>${migliore.p} € a/r</strong>`;
    } else {
      evidenza.textContent = `Nei prossimi ${mesi} mesi non abbiamo voli del weekend per questa tratta.`;
    }
    if (!weekend.some(s => s.w === weekendScelto && s.voli.length)) weekendScelto = migliore?.w ?? null;
    let meseVisto = '';
    const pezzi = weekend.map(s => {
      const mese = s.w.slice(0, 7);
      const etichettaMese = mese !== meseVisto ? MESI[+mese.slice(5, 7) - 1] : '';
      meseVisto = mese;
      const giorno = giornoBreve(s.w).replace(/^\S+ /, '');
      if (!s.voli.length) {
        return h`<span class="colonna colonna--vuota" title="${`ven ${giorno}: nessun volo`}"><span class="colonna__barra"></span><span class="colonna__mese">${etichettaMese}</span></span>`;
      }
      const altezza = Math.max(8, Math.round((s.piuBasso / massimo) * 100));
      const classi = `colonna${s.w === migliore?.w ? ' colonna--migliore' : ''}`;
      return h`<button class="${classi}" type="button" data-w="${s.w}" aria-pressed="${String(s.w === weekendScelto)}" aria-label="${`Weekend di ven ${giorno}: da ${s.piuBasso} € a/r`}" style="--h:${altezza}%"><span class="colonna__barra"></span><span class="colonna__mese">${etichettaMese}</span></button>`;
    });
    colonne.setAttribute('role', 'group');
    colonne.setAttribute('aria-label', migliore ? `Prezzo più basso di ogni weekend; il più economico è ${migliore.p} € a/r` : 'Prezzo più basso di ogni weekend: nessun volo');
    colonne.innerHTML = pezzi.join('');
    disegnaDettaglio(weekend);
  }

  function disegnaDettaglio(weekend) {
    const s = weekend.find(x => x.w === weekendScelto);
    if (!s?.voli.length) { dettaglio.innerHTML = ''; return; }
    const consigli = inPremium() && premiumDati ? premiumDati.consigli : undefined;
    dettaglio.innerHTML = h`<div class="biglietti biglietti--uno">${grezzo(biglietto(s.voli[0], { adesso, aperto: true, affiliato, consigli, nelloStorico: true }))}</div>`;
  }

  colonne.addEventListener('click', ev => {
    const b = ev.target.closest?.('button[data-w]');
    if (!b) return;
    weekendScelto = b.dataset.w;
    for (const altro of colonne.querySelectorAll('button[data-w]')) altro.setAttribute('aria-pressed', String(altro === b));
    disegnaPartire();
    colonne.querySelector(`button[data-w="${weekendScelto}"]`)?.focus();
  });
  for (const t of tipi) t.addEventListener('change', disegnaPartire);

  // ---------- Tratta ----------
  async function mostraTratta() {
    const mio = ++turno;
    riempiScelta();
    const bacino = indice.bacini?.find(b => b.slug === scelta.bacino);
    riga.textContent = bacino?.pronto ? rigaStato({ ...bacino, generato: indice.generato }, adesso) : '';
    if (!bacino?.pronto) return mostraStato('non-pronto');
    if (!scelta.meta) return mostraStato('senza-tratte');
    mostraStato('carico');
    const [o, d] = scelta.ritorno ? [scelta.meta, scelta.casa] : [scelta.casa, scelta.meta];
    let letto;
    try {
      letto = await trattaFile(o, d);
    } catch (e) {
      if (mio === turno) mostraStato('errore');
      throw e;
    }
    if (mio !== turno) return;
    file = letto;
    // L'indirizzo chiedeva una tratta che non seguiamo: lo si dice, poi la prima che seguiamo da lì.
    avviso.hidden = !scelta.nonSeguita;
    avviso.textContent = scelta.nonSeguita ? `Questa tratta non la seguiamo ancora: ecco la prima che seguiamo da ${CITTA_DI_PARTENZA[scelta.casa] ?? scelta.casa}.` : '';
    titolo.innerHTML = h`<span class="dato">${nomeTratta(scelta.casa, cittaMeta(scelta.meta, file.citta), scelta.ritorno)}</span> · seguita da ${plurale(file.giorni, 'giorno', 'giorni')}`;
    mostraStato(null);
    disegnaComprare();
    riempiDate();
    disegnaVolo();
    disegnaPartire();
  }

  function cambiaTratta(search) {
    scelta = scegliTratta(indice, aeroporti, search);
    weekendScelto = null;
    scriviIndirizzo();
    mostraTratta().catch(e => console.warn('DoVai storico:', e));
  }

  sceltaDa.addEventListener('change', () => cambiaTratta(`?da=${sceltaDa.value}`));
  sceltaA.addEventListener('change', () => cambiaTratta(`?da=${scelta.casa}&a=${sceltaA.value}`));
  for (const r of direzioni) {
    r.addEventListener('change', () => cambiaTratta(`?da=${scelta.casa}&a=${scelta.meta}${r.value === 'ritorno' ? '&dir=ritorno' : ''}`));
  }
  sceltaData.addEventListener('change', disegnaVolo);
  pagina.querySelector('.storico-scelta').addEventListener('submit', ev => ev.preventDefault());

  // Cambio di profilo (profilo.js): «Quando comprare» e «Quando partire» si rifanno dentro la sua View Transition.
  async function ridisegna() {
    if (inPremium() && !premiumDati) premiumDati = (await window.dovaiPremium?.()) ?? null;
    if (!file) return;
    disegnaComprare();
    disegnaPartire();
  }
  document.addEventListener('dovai:profilo', ev => ev.detail?.attese?.push(ridisegna()));

  // Se cambia la larghezza (telefono girato, finestra) i grafici si rifanno alla misura nuova.
  let largo = volo.clientWidth;
  let attesa = 0;
  addEventListener('resize', () => {
    clearTimeout(attesa);
    attesa = setTimeout(() => {
      if (!file || volo.clientWidth === largo) return;
      largo = volo.clientWidth;
      disegnaComprare();
      disegnaVolo();
    }, 150);
  });

  scriviIndirizzo();
  await mostraTratta();
  // Profilo cambiato mentre arrivavano i dati: si ridisegna, così nessun cambio va perso.
  if (inPremium() && !premiumDati) await ridisegna();
}

if (pagina) avvia().catch(e => console.warn('DoVai storico:', e));
