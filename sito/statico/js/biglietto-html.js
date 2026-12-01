// Il biglietto di un volo, chiuso e aperto. Stesso HTML nella preparazione (Node) e nel browser.
// Importa solo moduli puri (formati, html, profilo-logica): niente configurazione, il codice affiliato arriva come argomento.
import { giornoBreve, ora, permanenza, prezzo, linkKiwi } from './formati.js';
import { h, grezzo } from './html.js';
import { consiglio } from './profilo-logica.js';

// Città di partenza per la tratta (i biglietti dicono la città, non l'aeroporto).
const CITTA_PARTENZA = {
  BRI: 'Bari', BDS: 'Brindisi', MXP: 'Milano', BGY: 'Bergamo', FCO: 'Roma', CIA: 'Roma',
};

// «Da sapere»: aeroporti lontani dal centro della città, scritti a mano.
const AEROPORTI_LONTANI = {
  BVA: { nome: 'Beauvais', km: 80 },
  CRL: { nome: 'Charleroi', km: 60 },
  GRO: { nome: 'Girona', km: 100 },
  REU: { nome: 'Reus', km: 110 },
  NYO: { nome: 'Skavsta', km: 100 },
  TRF: { nome: 'Torp', km: 110 },
  HHN: { nome: 'Hahn', km: 120 },
  NRN: { nome: 'Weeze', km: 80 },
  FMM: { nome: 'Memmingen', km: 110 },
  WMI: { nome: 'Modlin', km: 40 },
};

const ESTERNO = { target: '_blank', rel: 'noopener' };

export const tratta = v => `${CITTA_PARTENZA[v.o] ?? v.o} → ${v.citta}`;

// «sab 12 dic 18:40 → lun 14 dic 21:35»: partenza dell'andata → partenza del ritorno.
// Le due metà restano intere: se la riga non basta, si va a capo dopo la freccia.
const quando = v =>
  h`<span class="intero">${giornoBreve(v.va[0])} ${ora(v.va[0])} →</span> <span class="intero">${giornoBreve(v.ri[0])} ${ora(v.ri[0])}</span>`;

function bottoneKiwi(v, affiliato, classe = '') {
  return h`<a class="bottone bottone--kiwi ${classe}" href="${linkKiwi(v, affiliato)}" target="${ESTERNO.target}" rel="${ESTERNO.rel}" data-conta="kiwi">Vedi su Kiwi</a>`;
}

// Finché non c'è il codice affiliato, DoVai non guadagna da Kiwi: niente nota.
function notaKiwi(affiliato) {
  if (!affiliato) return '';
  return h`<p class="nota-kiwi">Con Kiwi sostieni DoVai · link affiliato</p>`;
}

// Nel profilo Premium d'esempio il consiglio per la tratta (profilo-logica.js). Si scrive solo un consiglio vero:
// senza dati, o se il consiglio deve ancora arrivare («attesa»), il biglietto non dice niente (audit UX 02/12/2026).
function rigaConsiglio(v, consigli, adesso) {
  const c = consiglio(v, consigli, adesso);
  if (!c || c.tipo === 'attesa') return '';
  return h`<p class="consiglio consiglio--${c.tipo}"><span class="etichetta-premium">Premium</span> ${c.testo}</p>`;
}

function tappa(etichetta, [partenza, arrivo], cia) {
  return h`<div class="tappa">
    <dt>${etichetta}</dt>
    <dd><span class="dato">${giornoBreve(partenza)}</span> <span class="dato">${ora(partenza)} → ${ora(arrivo)}</span> <span class="tappa__cia">${cia}</span></dd>
  </div>`;
}

function daSapere(v) {
  const lontano = AEROPORTI_LONTANI[v.d];
  if (!lontano) return '';
  return h`<div class="da-sapere">
    <h4>Da sapere</h4>
    <p>${v.cia} atterra a ${lontano.nome}, a circa ${lontano.km} km dal centro.</p>
  </div>`;
}

// Senza codice affiliato si tolgono le parti sulla commissione: oggi non sarebbero vere.
function perche(v, affiliato) {
  const quale = 'quello della compagnia';
  const testo = affiliato
    ? `Il prezzo che vedi qui è ${quale}. Su Kiwi può essere di qualche euro diverso: lì paghi il prezzo che vedi su Kiwi, e DoVai riceve una piccola commissione che lo tiene gratis. Su ${v.cia} prenoti direttamente, e a noi va bene lo stesso. Scegli tu.`
    : `Il prezzo che vedi qui è ${quale}. Su Kiwi può essere di qualche euro diverso: lì paghi il prezzo che vedi su Kiwi. Su ${v.cia} prenoti direttamente. Scegli tu.`;
  return h`<details class="perche">
    <summary>Perché due bottoni?</summary>
    <p>${testo}</p>
  </details>`;
}

function altreDate(v, altre) {
  if (!altre.length) return '';
  const voci = altre.slice(0, 3).map(a => grezzo(h`<li><a href="?volo=${a.k}"><span class="dato">${giornoBreve(a.va[0])} → ${giornoBreve(a.ri[0])}</span> <span class="altre__prezzo">${prezzo(a.p)}</span></a></li>`));
  return h`<div class="altre">
    <h4>Altre date per ${v.citta}</h4>
    <ul>${voci}</ul>
  </div>`;
}

// In fondo al biglietto aperto: altre date e i due link. Nello storico i link non servono e, senza altre date, nemmeno il blocco.
function matriceAltro(v, altre, nelloStorico) {
  const date = altreDate(v, altre);
  if (nelloStorico && !date) return '';
  const link = nelloStorico ? '' : h`<a class="ricevilo" href="/storico/?da=${v.o}&amp;a=${v.d}">Storico prezzi di questa tratta</a>`;
  return h`<div class="matrice__altro">
          ${grezzo(date)}
          ${grezzo(link)}
        </div>`;
}

// Il prezzo come un tabellone delle partenze: ogni cifra è un rullo 0–9 (due giri) che si ferma sulla sua.
// Il testo vero sta in .nascosto per i lettori di schermo; i rulli sono solo per gli occhi. Fermi (senza
// animazione, col movimento ridotto o senza CSS) mostrano già la cifra giusta. Lo fa girare il CSS.
const RULLO = '0123456789'.repeat(2).split('').map(c => `<span>${c}</span>`).join('');
export function tabellone(euro) {
  const cifre = String(euro).split('');
  const colonne = cifre.map((c, i) => /\d/.test(c)
    ? `<span class="cifra" style="--c:${c};--n:${cifre.length - 1 - i}"><span class="cifra__fine">${c}</span><span class="cifra__rullo">${RULLO}</span></span>`
    : `<span>${c}</span>`).join('');
  return `<span class="nascosto">${prezzo(euro)}</span><span class="tabellone" aria-hidden="true">${colonne}&nbsp;€ a/r</span>`;
}

// Il link della compagnia viene dai dati: solo https, mai javascript: o data:.
const SICURO = /^https:\/\//;

function compagnia(v, classe, testo) {
  if (!SICURO.test(v.url ?? '')) return '';
  return h`<a class="${classe}" href="${v.url}" target="${ESTERNO.target}" rel="${ESTERNO.rel}" data-conta="compagnia">${testo}</a>`;
}

// volo: { k, o, d, citta, va, ri, cia, p, url, visto, resta }
// opzioni: adesso (Date), aperto (biglietto già aperto), affiliato (codice Kiwi), altre (altri voli per la stessa città),
// tabellone (il prezzo a rulli: solo il primo biglietto, al primo disegno nel browser),
// consigli (solo nel profilo Premium d'esempio: i consigli di premium.json; in Gratis il biglietto non ne parla),
// nelloStorico (aperto dentro /storico/: niente «Storico prezzi di questa tratta», che è la stessa pagina)
export function biglietto(volo, { adesso, aperto = false, affiliato = '', altre = [], tabellone: rulli = false, consigli, nelloStorico = false } = {}) {
  const v = volo;
  const oggi = adesso ?? new Date();
  // Gratis: nessun invito a Premium sul biglietto (uno solo, nel riquadro dopo la lista). Premium: il consiglio vero.
  const premium = consigli ? rigaConsiglio(v, consigli, oggi) : '';
  const idTitolo = `t-${v.k}`;
  return h`<article class="biglietto" data-k="${v.k}"${grezzo(v.tipo ? h` data-tipo="${v.tipo}"` : '')} aria-labelledby="${idTitolo}">
  <details class="biglietto__dettagli"${grezzo(aperto ? ' open' : '')}>
    <summary class="biglietto__corpo">
      <h3 class="tratta" id="${idTitolo}">${tratta(v)}</h3>
      <span class="bollino">${grezzo(rulli ? tabellone(v.p) : h`${prezzo(v.p)}`)}</span>
      <span class="biglietto__quando dato">${grezzo(quando(v))}</span>
      <span class="biglietto__resta">${permanenza(v.resta, v.citta)}</span>
      <span class="biglietto__note"><span>solo zaino</span><span>${v.cia}</span></span>
      <span class="biglietto__apri" aria-hidden="true"><span class="biglietto__apri-testo">Dettagli</span><svg viewBox="0 0 16 16" width="16" height="16" focusable="false"><path d="M4 6l4 4 4-4"/></svg></span>
    </summary>
    <div class="biglietto__aperto">
      <dl class="tappe">
        ${grezzo(tappa('Andata', v.va, v.cia))}
        ${grezzo(tappa('Ritorno', v.ri, v.cia))}
      </dl>
      ${grezzo(daSapere(v))}
      <div class="matrice matrice--aperta">
        <span class="perforazione" aria-hidden="true"></span>
        <div class="matrice__bottoni">
          ${grezzo(bottoneKiwi(v, affiliato, 'bottone--grande'))}
          ${grezzo(compagnia(v, 'bottone bottone--contorno', `Vedi su ${v.cia}`))}
        </div>
        ${grezzo(notaKiwi(affiliato))}
        ${grezzo(perche(v, affiliato))}
        ${grezzo(premium)}
        ${grezzo(matriceAltro(v, altre, nelloStorico))}
      </div>
    </div>
  </details>
  <div class="matrice matrice--chiusa">
    <span class="perforazione" aria-hidden="true"></span>
    <div class="matrice__bottoni">
      ${grezzo(bottoneKiwi(v, affiliato))}
      ${grezzo(compagnia(v, 'o-su', `o su ${v.cia}`))}
    </div>
    ${grezzo(notaKiwi(affiliato))}
    ${grezzo(premium)}
  </div>
</article>`;
}

// Nessun volo con questi filtri. `pagina` è dove si torna togliendo i filtri ('/' o '/puglia/').
// Sta qui perché lo scrivono sia la preparazione sia il browser.
export function nessunVolo(pagina = '/') {
  return h`<div class="vuoto">
  <p><strong>Con questi filtri non c'è niente.</strong> Prova ad alzare il prezzo o a scegliere Weekend lungo.</p>
  <p><a class="bottone bottone--contorno" href="${pagina}" data-conta="filtro">Togli i filtri</a></p>
</div>`;
}
