// La pagina «Storico prezzi» (/storico/, testi di STORICO.md e progetto del 01/12/2026 §3).
// Qui c'è solo la struttura: tratte, grafici e weekend li disegna js/storico.js coi file di storico/ e voli.json.
// In Gratis «Quando comprare» non ha nessun grafico, né vero né d'esempio: solo il lucchetto e «Passa a Premium».
import { h, grezzo, lucchetto } from '../statico/js/html.js';
import { BACINI, AEROPORTI_NOMI, KIWI_AFFILIATO, PROFILO_ESEMPIO } from '../config.js';
import { linkGuardaPremium } from '../parti/riquadri.js';
import { versione } from '../parti/versione.js';
import { testiInfo, introQuandoComprare } from '../statico/js/storico-logica.js';
import { documento, apertura } from './comune.js';

export const SCRIPT_STORICO = `<script type="module" src="/js/storico.js?v=${versione('js/storico.js')}" defer></script>`;

// La stessa spiegazione dei filtri della home, per Weekend e Weekend lungo.
const SPIEGA_WEEKEND = 'Parti venerdì dopo le 18:00 o sabato, torni domenica. Niente ferie.';
const SPIEGA_LUNGO = 'Parti da giovedì, torni entro lunedì.';

function partenze() {
  return BACINI.map(b => grezzo(h`<optgroup label="${b.nome}">
        ${b.aeroporti.map(a => grezzo(h`<option value="${a}">${AEROPORTI_NOMI[a]}</option>`))}
      </optgroup>`));
}

// La scelta della tratta: un modulo GET (l'indirizzo si può mandare), che storico.js fa cambiare dal vivo.
function scelta() {
  return h`<form class="filtri storico-scelta" method="get" action="/storico/" aria-label="Scegli la tratta">
  <div class="filtri__campo">
    <label for="s-da">Da dove parti</label>
    <select id="s-da" name="da">
      ${partenze()}
    </select>
  </div>
  <div class="filtri__campo">
    <label for="s-a">Dove vuoi andare</label>
    <select id="s-a" name="a"></select>
  </div>
  <div class="filtri__campo">
    <span class="filtri__etichetta" id="s-dir">Direzione</span>
    <div class="segmenti" role="group" aria-labelledby="s-dir">
      <label class="segmento"><input class="segmento__scelta" type="radio" name="dir" value="andata" checked>Andata</label>
      <label class="segmento"><input class="segmento__scelta" type="radio" name="dir" value="ritorno">Ritorno</label>
    </div>
  </div>
  <noscript><button class="bottone bottone--scuro" type="submit">Mostra</button></noscript>
</form>`;
}

// Il pezzo Premium di «Quando comprare»: i tre segmenti, la frase, il riquadro «Come leggere il grafico» e una figura
// vuota (grafico, riquadro della settimana, consiglio) che storico.js riempie e, in Andata/Ritorno, ripete per compagnia.
// Si apre su Andata e ritorno (storico.js lo cambia se la tratta o ?dir= lo chiedono). Nessun grafico preparato qui.
function comprarePremium() {
  const segmento = (valore, testo, scelto) =>
    h`<button class="segmento" type="button" role="radio" data-segmento="${valore}" aria-checked="${String(scelto)}" tabindex="${scelto ? '0' : '-1'}">${testo}</button>`;
  return h`<div class="storico-comprare se-premium" data-comprare>
    <div class="segmenti segmenti--tre storico-segmenti" role="radiogroup" aria-label="Quale prezzo" data-comprare-segmenti>
      ${grezzo(segmento('ar', 'Andata e ritorno', true))}${grezzo(segmento('andata', 'Andata', false))}${grezzo(segmento('ritorno', 'Ritorno', false))}
    </div>
    <p class="storico-parte__spiega" data-comprare-intro>${introQuandoComprare('weekend')}</p>
    <details class="storico-info" data-comprare-info>
      <summary>Come leggere il grafico</summary>
      <div class="storico-info__testo" data-comprare-info-testo>${grezzo(testiInfo('weekend').map(t => h`<p>${t}</p>`).join(''))}</div>
    </details>
    <div class="storico-figure" data-comprare-figure>
      <figure class="storico-figura" data-figura>
        <div class="storico-figura__grafico" data-comprare-grafico></div>
        <div class="storico-settimana" data-comprare-settimana aria-live="polite"></div>
        <p class="storico-consiglio" data-comprare-consiglio></p>
      </figure>
    </div>
  </div>`;
}

// 1 · Quando comprare. In Gratis il riquadro col lucchetto; in Premium storico.js disegna nel pezzo [data-comprare].
function quandoComprare(profilo) {
  return h`<section class="storico-parte" id="quando-comprare" aria-labelledby="t-comprare">
  <h2 id="t-comprare">Quando comprare <span class="se-gratis">${grezzo(lucchetto('Premium', { nascosto: ' (solo Premium)' }))}</span>${grezzo(profilo ? ' <span class="etichetta-premium se-premium">Premium</span>' : '')}</h2>
  <div class="storico-chiuso se-gratis">
    <p><strong>Con Premium ti diciamo quando comprare.</strong> Per ogni tratta vedi settimana per settimana come si muove il prezzo prima della partenza, e quando di solito conviene smettere di aspettare.</p>
    <p class="premium__azione">
      <a class="bottone bottone--kiwi bottone--grande" href="/premium/" data-conta="premium-passa">Passa a Premium</a>
      <span class="riquadro__piccolo">3 € al mese o 30 € l'anno. Lo togli quando vuoi.</span>
    </p>
    ${grezzo(profilo ? linkGuardaPremium({ sulPosto: true }) : '')}
  <!-- /gratis --></div>
  ${grezzo(profilo ? comprarePremium() : '')}
</section><!-- /quando-comprare -->`;
}

// 2 · Tracking volo singolo (gratis): la data di partenza e la linea del prezzo di quel volo.
function unVolo() {
  return h`<section class="storico-parte" id="un-volo" aria-labelledby="t-volo">
  <h2 id="t-volo">Tracking volo singolo</h2>
  <p class="storico-parte__spiega">Scegli una data: vedi come è cambiato il prezzo di quel volo da quando lo seguiamo.</p>
  <div class="filtri__campo storico-data">
    <label for="s-data">Data di partenza</label>
    <select id="s-data"></select>
  </div>
  <div class="storico-grafico" data-volo></div>
  <p class="storico-nota" data-volo-nota></p>
</section><!-- /un-volo -->`;
}

// 3 · Quando partire: i weekend coi prezzi di oggi. 3 mesi in Gratis (poi colonne grigie col lucchetto), 12 in Premium.
function quandoPartire(profilo) {
  const tipo = profilo
    ? h`<div class="filtri__campo storico-tipo se-premium">
    <span class="filtri__etichetta" id="s-tipo">Tipo di weekend</span>
    <div class="segmenti" role="group" aria-labelledby="s-tipo" aria-describedby="s-tipo-spiega">
      <label class="segmento"><input class="segmento__scelta" type="radio" name="tipo" value="weekend" checked>Weekend</label>
      <label class="segmento"><input class="segmento__scelta" type="radio" name="tipo" value="lungo">Weekend lungo <span class="etichetta-premium">Premium</span></label>
    </div>
    <p class="filtri__spiega" id="s-tipo-spiega" data-weekend="${SPIEGA_WEEKEND}" data-lungo="${SPIEGA_LUNGO}">${SPIEGA_WEEKEND}</p>
  </div>`
    : '';
  return h`<section class="storico-parte" id="quando-partire" aria-labelledby="t-partire">
  <h2 id="t-partire">Quando partire</h2>
  <p class="storico-parte__spiega"><span class="se-gratis">Andata e ritorno con i prezzi di oggi, weekend per weekend, per i prossimi 3 mesi.</span>${grezzo(profilo ? '<span class="se-premium">Andata e ritorno con i prezzi di oggi, weekend per weekend, per i prossimi 12 mesi.</span>' : '')}</p>
  ${grezzo(tipo)}
  <p class="storico-evidenza" data-evidenza></p>
  <div class="storico-weekend">
    <div class="storico-weekend__colonne" data-colonne></div>
    <div class="storico-oltre se-gratis">
      <div class="storico-oltre__colonne" aria-hidden="true">${grezzo('<span></span>'.repeat(8))}</div>
      <p>${grezzo(lucchetto('Vuoi vedere fino a 12 mesi? È in Premium.'))}</p>
      <p><a class="bottone bottone--kiwi" href="/premium/" data-conta="premium-passa">Passa a Premium</a></p>
    </div>
  </div>
  <div class="storico-dettaglio" data-dettaglio aria-live="polite"></div>
</section><!-- /quando-partire -->`;
}

export function pagina({ affiliato = KIWI_AFFILIATO, profiloEsempio = PROFILO_ESEMPIO } = {}) {
  const corpo = h`${grezzo(apertura({
    titolo: 'Storico dei prezzi dei voli del weekend',
    sottotitolo: 'Ogni giorno segniamo il prezzo di ogni tratta. Qui vedi come cambia e quale weekend costa meno.',
    extra: '<p class="storico-riga dato" data-riga></p>',
  }))}
<section class="sezione storico" data-usa-premium data-affiliato="${affiliato}">
  <div class="contenitore">
    ${grezzo(scelta())}
    <p class="storico-stato" data-stato="carico" role="status">Carico i prezzi…</p>
    <p class="storico-stato" data-stato="errore" hidden>Lo storico adesso non si carica. Riprova tra un minuto.</p>
    <p class="storico-stato" data-stato="non-pronto" hidden>Lo storico di questo bacino parte stanotte.</p>
    <p class="storico-stato" data-stato="senza-tratte" hidden>Da questo aeroporto non seguiamo ancora nessuna tratta.</p>
    <noscript><p class="storico-stato">Per vedere lo storico serve JavaScript.</p></noscript>
    <div class="storico-tratta" data-tratta hidden>
      <p class="storico-avviso" data-avviso hidden></p>
      <p class="storico-tratta__titolo" data-titolo></p>
      ${grezzo(quandoComprare(profiloEsempio))}
      ${grezzo(unVolo())}
      ${grezzo(quandoPartire(profiloEsempio))}
    </div>
  </div>
</section>`;
  return {
    percorso: '/storico/',
    indicizza: true,
    html: documento({
      titolo: 'Storico prezzi dei voli del weekend · DoVai',
      descrizione: 'Come cambia il prezzo e quale weekend costa meno, tratta per tratta, da Bari, Brindisi, Milano, Bergamo e Roma.',
      percorso: '/storico/',
      indicizza: true,
      corpo,
      affiliato,
      extra: SCRIPT_STORICO,
      profilo: profiloEsempio,
    }),
  };
}
