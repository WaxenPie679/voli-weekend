// La pagina «Storico prezzi» nel browser: sceglie la tratta, carica il suo file di storico/ e disegna le tre parti.
// - Quando comprare (solo Premium d'esempio): tre segmenti (Andata e ritorno | Andata | Ritorno) e il grafico relativo
//   (storico-grafico.js): quanto costa lo stesso volo / weekend settimana per settimana rispetto alla settimana della
//   partenza. Si tocca o si trascina: il riquadro sotto dice la settimana. Sotto, il consiglio (testoQuandoComprareRelativo).
// - Tracking volo singolo: la linea a gradini del prezzo di un volo da quando lo seguiamo.
// - Quando partire: il prezzo più basso di ogni weekend (voli.json, e in Premium anche premium.json); toccando un
//   weekend si apre il suo biglietto.
// La logica sta in storico-logica.js; qui solo il DOM. Il profilo lo dice data-profilo su <html> (profilo.js).
import { h, grezzo } from './html.js';
import { giornoBreve, MESI, plurale, CITTA_DI_PARTENZA } from './formati.js';
import { biglietto } from './biglietto-html.js';
import { daPartire, fondiVoli } from './logica.js';
import {
  rigaStato, nomeTratta, cittaMeta, destinazioni, haTratta, scegliTratta, giorniSeguiti,
  weekendDaMostrare, piuEconomico, scale, priceDomain, stepPoints, upcomingDepartures,
  settimaneVisibili, testoQuandoComprareRelativo, testoSettimana, testoNessunaSettimana, testiInfo, introQuandoComprare,
  segmenti, segmentoIniziale,
} from './storico-logica.js';
import { M, misure, graficoRelativo, rendiToccabile } from './storico-grafico.js';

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

// Le tre righe orizzontali dei prezzi, con l'etichetta a sinistra.
function righePrezzo(lo, hi, sy, L) {
  const valori = [lo, (lo + hi) / 2, hi];
  return valori.map(v => h`<line class="grafico__riga" x1="${M.sinistra}" x2="${L - M.destra}" y1="${sy(v)}" y2="${sy(v)}"/><text class="grafico__asse" x="${M.sinistra - 8}" y="${sy(v) + 4}" text-anchor="end">${euro(v)}</text>`).join('');
}

// Tracking volo singolo: la linea a gradini giorno per giorno; dove il volo non era in vendita la linea si interrompe.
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
  // I file già arrivati (per sapere subito quali segmenti di «Quando comprare» ci sono) e quelli che non si caricano.
  const letti = new Map();
  const mancanti = new Set();
  const trattaFile = (o, d) => {
    const k = `${o}-${d}`;
    if (!tratte.has(k)) {
      tratte.set(k, leggi(`/storico/tratte/${k}.json`)
        .then(f => { letti.set(k, f); return f; })
        .catch(e => { tratte.delete(k); throw e; }));
    }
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
  // Andata e ritorno e Andata usano il file casa→meta, Ritorno quello meta→casa: l'altro file si chiede quando serve
  // (trattaFile lo tiene in cache). Un segmento senza file, o Andata e ritorno senza il campo, è spento.
  const segGruppo = comprare?.querySelector('[data-comprare-segmenti]');
  const segBottoni = segGruppo ? [...segGruppo.querySelectorAll('[data-segmento]')] : [];
  const intro = comprare?.querySelector('[data-comprare-intro]');
  const infoTesto = comprare?.querySelector('[data-comprare-info-testo]');
  const figure = comprare?.querySelector('[data-comprare-figure]');
  let segmento = 'ar';
  let turnoComprare = 0;
  const chiaveDi = dir => (dir === 'ritorno' ? `${scelta.meta}-${scelta.casa}` : `${scelta.casa}-${scelta.meta}`);
  const esiste = dir => {
    const [o, d] = chiaveDi(dir).split('-');
    return haTratta(indice, o, d);
  };
  const dirDi = s => (s === 'ritorno' ? 'ritorno' : 'andata');

  // I segmenti accesi: spento solo quello che sappiamo senza dati (nessuna tratta, o Andata e ritorno senza il campo).
  // Un file che non si è caricato (rete del telefono) non spegne niente: il prossimo tocco lo richiede.
  function disponibili() {
    const andata = letti.get(chiaveDi('andata'));
    // Finché il file dell'andata non c'è (si è aperto il Ritorno) Andata e ritorno vale quanto l'andata.
    const ar = esiste('andata') && (andata ? segmenti({ andata, ritorno: null }).ar : true);
    return { ar, andata: esiste('andata'), ritorno: esiste('ritorno') };
  }
  // Quelli da cui si può disegnare adesso: senza i file falliti in questo giro (così il ripiego non riprova all'infinito).
  function disegnabili() {
    const d = disponibili();
    for (const s of Object.keys(d)) if (mancanti.has(chiaveDi(dirDi(s)))) d[s] = false;
    return d;
  }

  function aggiornaSegmenti(disp) {
    for (const b of segBottoni) {
      const s = b.dataset.segmento;
      const scelto = s === segmento;
      b.setAttribute('aria-checked', String(scelto));
      b.tabIndex = scelto ? 0 : -1;
      b.disabled = !disp[s];
      b.setAttribute('aria-disabled', String(!disp[s]));
    }
  }

  const testoPannello = (riga, unita) => {
    const t = testoSettimana(riga, unita);
    if (!t) return h`<p class="storico-settimana__vuoto">${testoNessunaSettimana(unita)}</p>`;
    const fascia = t.fascia ? h`<p class="storico-settimana__piccolo">${t.fascia}</p>` : '';
    return h`<p class="storico-settimana__titolo">${t.titolo}</p><p class="storico-settimana__valore">${t.valore}</p>${grezzo(fascia)}<p class="storico-settimana__piccolo">${t.visto}</p>`;
  };

  // Una figura: titolo (la compagnia, se c'è), grafico, riquadro della settimana, consiglio.
  // Senza il campo `relativa` (file di prima della raccolta nuova) niente grafico: lo dice la nota.
  function figura({ titolo, righe, consiglio, unita, chi, posto }) {
    const testa = titolo ? h`<figcaption class="storico-figura__titolo">${titolo}</figcaption>` : '';
    if (!Array.isArray(righe)) {
      return { html: h`<figure class="storico-figura" data-figura>${grezzo(testa)}<p class="storico-nota">Il grafico arriva con la raccolta di stanotte.</p></figure>` };
    }
    const lontana = settimaneVisibili(righe).filter(r => r[0] > 0).at(-1) ?? null;
    const t = testoSettimana(lontana, unita);
    const etichetta = `${chi}: ${t ? `${t.titolo}, ${t.valore}, ${t.fascia}.` : testoNessunaSettimana(unita)}`;
    const { svg, punti } = graficoRelativo(righe, { etichetta, larghezza: posto });
    const html = h`<figure class="storico-figura" data-figura>
  ${grezzo(testa)}
  <div class="storico-figura__grafico" data-comprare-grafico>${grezzo(svg)}</div>
  <div class="storico-settimana" data-comprare-settimana aria-live="polite">${grezzo(testoPannello(lontana, unita))}</div>
  <p class="storico-consiglio" data-comprare-consiglio>${testoQuandoComprareRelativo(consiglio)}</p>
</figure>`;
    return { html, punti, iniziale: punti.find(p => p.w === lontana?.[0]) ?? null, unita };
  }

  async function disegnaComprare() {
    if (!comprare || !figure) return;
    const mio = ++turnoComprare;
    if (!inPremium() || !file) { figure.innerHTML = ''; return; }
    let disp = disegnabili();
    if (!disp[segmento]) segmento = segmentoIniziale(scelta.ritorno, disp);
    aggiornaSegmenti(disponibili());
    const dir = dirDi(segmento);
    let f = null;
    if (disp[segmento]) {
      figure.setAttribute('aria-busy', 'true');
      try {
        f = await trattaFile(...chiaveDi(dir).split('-'));
      } catch (e) {
        console.warn('DoVai storico:', e);
        mancanti.add(chiaveDi(dir));
      }
      if (mio !== turnoComprare) return;
      figure.removeAttribute('aria-busy');
      // Il file è arrivato: ora si sa se Andata e ritorno c'è davvero (o se il file non si carica: si ripiega).
      disp = disegnabili();
      if (!disp[segmento]) return disegnaComprare();
      aggiornaSegmenti(disponibili());
    }
    const unita = segmento === 'ar' ? 'weekend' : 'voli';
    intro.textContent = introQuandoComprare(unita);
    infoTesto.innerHTML = testiInfo(unita).map(t => h`<p>${t}</p>`).join('');
    const tratta = nomeTratta(scelta.casa, cittaMeta(scelta.meta, f?.citta ?? file.citta), segmento === 'ritorno');
    let parti = [];
    if (!f) {
      parti = [{ html: h`<p class="storico-nota">Per questa tratta non abbiamo ancora questi prezzi.</p>` }];
    } else if (segmento === 'ar') {
      parti = [figura({ righe: f.andataRitorno?.relativa, consiglio: f.andataRitorno, unita, chi: `Andata e ritorno, ${tratta}`, posto: figure.clientWidth })];
    } else {
      const compagnie = Object.entries(f.compagnie ?? {});
      const conCampo = compagnie.filter(([, c]) => Array.isArray(c.relativa));
      // Due compagnie stanno affiancate da computer (CSS, da 900 px): ognuna ha metà del posto.
      const affiancate = compagnie.length > 1 && matchMedia('(min-width: 900px)').matches;
      const posto = affiancate ? (figure.clientWidth - 28) / 2 : figure.clientWidth;
      parti = conCampo.length
        ? compagnie.map(([cia, c]) => figura({ titolo: nomeCia(cia), righe: c.relativa, consiglio: c.consiglioRelativo, unita, chi: `${nomeCia(cia)}, ${tratta}, sola andata`, posto }))
        : [{ html: h`<p class="storico-nota">Il grafico arriva con la raccolta di stanotte.</p>` }];
    }
    figure.classList.toggle('storico-figure--due', parti.length > 1);
    figure.innerHTML = parti.map(x => x.html).join('');
    const elementi = figure.querySelectorAll('[data-figura]');
    parti.forEach((x, n) => {
      const el = elementi[n];
      const svg = el?.querySelector('svg.grafico--relativo');
      if (!svg) return;
      const pannello = el.querySelector('[data-comprare-settimana]');
      rendiToccabile(svg, x.punti, p => { pannello.innerHTML = testoPannello(p.riga, x.unita); }, x.iniziale);
    });
    // Aperto il Ritorno, il file dell'andata si chiede dopo il disegno: dice se Andata e ritorno ha i dati.
    if (esiste('andata') && !letti.has(chiaveDi('andata'))) {
      trattaFile(...chiaveDi('andata').split('-'))
        .catch(() => mancanti.add(chiaveDi('andata')))
        .then(() => { if (mio === turnoComprare) aggiornaSegmenti(disponibili()); });
    }
  }

  function scegliSegmento(s, conFuoco = false) {
    if (s === segmento) return;
    // Un tocco è un nuovo tentativo: se il file di quel segmento non si era caricato, si richiede.
    mancanti.delete(chiaveDi(dirDi(s)));
    segmento = s;
    aggiornaSegmenti(disponibili());
    if (conFuoco) segBottoni.find(b => b.dataset.segmento === s)?.focus();
    disegnaComprare().catch(e => console.warn('DoVai storico:', e));
  }
  segGruppo?.addEventListener('click', ev => {
    const b = ev.target.closest?.('[data-segmento]');
    if (b && !b.disabled) scegliSegmento(b.dataset.segmento);
  });
  // Come un radiogroup: le frecce passano al segmento acceso vicino e lo scelgono.
  segGruppo?.addEventListener('keydown', ev => {
    const avanti = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!avanti) return;
    ev.preventDefault();
    const accesi = segBottoni.filter(b => !b.disabled);
    const i = accesi.findIndex(b => b.dataset.segmento === segmento);
    const prossimo = accesi[(i + avanti + accesi.length) % accesi.length];
    if (prossimo) scegliSegmento(prossimo.dataset.segmento, true);
  });

  // ---------- 2 · Tracking volo singolo ----------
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
    // «Quando comprare» si apre seguendo la Direzione in alto: Andata → Andata e ritorno, Ritorno → Ritorno.
    // Una tratta (ri)aperta è un nuovo giro: i file che prima non si caricavano si possono richiedere.
    mancanti.clear();
    segmento = segmentoIniziale(scelta.ritorno, disponibili());
    disegnaComprare().catch(e => console.warn('DoVai storico:', e));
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
    await disegnaComprare();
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
      disegnaComprare().catch(e => console.warn('DoVai storico:', e));
      disegnaVolo();
    }, 150);
  });

  scriviIndirizzo();
  await mostraTratta();
  // Profilo cambiato mentre arrivavano i dati: si ridisegna, così nessun cambio va perso.
  if (inPremium() && !premiumDati) await ridisegna();
}

if (pagina) avvia().catch(e => console.warn('DoVai storico:', e));
