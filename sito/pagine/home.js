// La home (HOME.md): un esploratore di voli. I biglietti sono già nell'HTML; il browser li filtra.
import { h, grezzo } from '../statico/js/html.js';
import { filtri, mesiDeiVoli } from '../parti/filtri.js';
import { riquadroCanale, riquadroPremium } from '../parti/riquadri.js';
import { striscia } from '../parti/striscia.js';
import { delGiorno } from '../parti/del-giorno.js';
import { KIWI_AFFILIATO, PROFILO_ESEMPIO, MOSTRA_AVVISI } from '../config.js';
import { documento, apertura, voliIniziali, riepilogo, elencoBiglietti, elencoMete, SCRIPT_ESPLORA, SCRIPT_AEREO } from './comune.js';

const METE_IN_HOME = 12;
const CANALE_DOPO = 6;

// Le mete dei tre bacini, una per città, col prezzo più basso, dalla più economica.
function metePiuBasse(bacini) {
  const migliori = new Map();
  for (const stato of Object.values(bacini ?? {})) {
    if (!stato?.pronto) continue;
    for (const m of stato.mete) {
      const prima = migliori.get(m.citta);
      if (!prima || m.p < prima.p) migliori.set(m.citta, m);
    }
  }
  return [...migliori.values()].sort((a, b) => a.p - b.p || a.citta.localeCompare(b.citta, 'it')).slice(0, METE_IN_HOME);
}

export function pagina({ voli, bacini, adesso, affiliato = KIWI_AFFILIATO, profiloEsempio = PROFILO_ESEMPIO }) {
  const iniziali = voliIniziali(voli);
  const mete = metePiuBasse(bacini);
  const lista = elencoBiglietti({ voli: iniziali, tutti: voli, adesso, affiliato, riquadro: MOSTRA_AVVISI ? riquadroCanale() : '', dopo: CANALE_DOPO, pagina: '/' });
  const corpo = h`${grezzo(apertura({
    giorno: delGiorno(iniziali[0] ?? voli[0], { adesso, affiliato, pagina: '/' }),
    titolo: 'I voli economici del weekend, controllati ogni giorno',
    sottotitolo: 'Da Bari, Brindisi, Milano, Bergamo e Roma. Prezzi andata e ritorno, dal più basso.',
  }))}
${grezzo(striscia(voli))}
<section class="sezione sezione--voli" aria-labelledby="titolo-voli">
  <div class="contenitore">
    <h2 class="nascosto" id="titolo-voli">I voli</h2>
    ${grezzo(filtri({ mesi: mesiDeiVoli(voli), riepilogo: riepilogo(iniziali.length, 'da tutti gli aeroporti'), profilo: profiloEsempio }))}
    ${grezzo(lista)}
  </div>
</section>
<section class="sezione">
  <div class="contenitore">${grezzo(riquadroPremium({ profilo: profiloEsempio }))}</div>
</section>
${grezzo(mete.length ? h`<section class="sezione" aria-labelledby="titolo-mete">
  <div class="contenitore">
    <h2 id="titolo-mete">Dove si va nel weekend</h2>
    <p class="sezione__sotto">Le mete più economiche dei prossimi tre mesi dai nostri aeroporti.</p>
    ${grezzo(elencoMete(mete))}
  </div>
</section>` : '')}`;
  return {
    percorso: '/',
    indicizza: true,
    html: documento({
      titolo: 'DoVai · voli economici per il weekend dal tuo aeroporto',
      descrizione: 'I voli del weekend da Bari, Brindisi, Milano, Bergamo e Roma, controllati ogni giorno. Prezzi andata e ritorno, dal più basso.',
      percorso: '/',
      indicizza: true,
      corpo,
      affiliato,
      extra: SCRIPT_AEREO + SCRIPT_ESPLORA,
      aereo: true,
      profilo: profiloEsempio,
    }),
  };
}
