// «Premium non c'è ancora» (GUIDA §4): finché non esiste lo diciamo subito, niente finti acquisti.
import { h, grezzo } from '../statico/js/html.js';
import { EMAIL, KIWI_AFFILIATO, PROFILO_ESEMPIO } from '../config.js';
import { linkGuardaPremium } from '../parti/riquadri.js';
import { documento, apertura } from './comune.js';

// Avvisami porta nell'oggetto la scelta fatta, così sappiamo chi voleva il mensile e chi l'annuale.
const avvisami = id => `mailto:${EMAIL}?subject=Avvisami%20quando%20parte%20Premium%20(${id})`;

// Cosa cambia tra Gratis e Premium (audit UX 02/12/2026: prima si dice cosa si compra, poi il prezzo).
const CONFRONTO = [
  ['Voli del weekend dal tuo aeroporto, dal più economico', true, true],
  ['Link diretto alla compagnia e a Kiwi', true, true],
  ['Weekend con i prezzi di oggi', '3 mesi', '12 mesi'],
  ['Weekend lungo (da giovedì a lunedì)', false, true],
  ['Compra o aspetta: il consiglio su ogni volo', false, true],
  ['Quando comprare: come si muove il prezzo prima della partenza', false, true],
];
const cella = v => (v === true
  ? '<span class="confronto__si" aria-label="incluso">Sì</span>'
  : v === false ? '<span class="confronto__no" aria-label="non incluso">—</span>' : h`<span class="dato">${v}</span>`);
function confronto() {
  const righe = CONFRONTO.map(([voce, g, p]) => grezzo(h`<tr><th scope="row">${voce}</th><td>${grezzo(cella(g))}</td><td>${grezzo(cella(p))}</td></tr>`));
  return h`<table class="confronto">
    <caption class="nascosto">Cosa c'è in Gratis e in Premium</caption>
    <thead><tr><td></td><th scope="col">Gratis</th><th scope="col">Premium</th></tr></thead>
    <tbody>${righe}</tbody>
  </table>`;
}

// Strada B (progetto del contatore, 25/11/2026): prima la scelta, poi «non c'è ancora» (GUIDA §4).
// Senza JavaScript i due bottoni portano a #mensile e #annuale e il CSS (:target) mostra il messaggio.
function dopoLaScelta(id, nome) {
  return h`<section class="premium-scelta" id="${id}" aria-labelledby="titolo-${id}">
  <p class="premium-scelta__fatta">Hai scelto ${nome}.</p>
  <h2 id="titolo-${id}">Le iscrizioni non sono ancora aperte.</h2>
  <p class="testo__grande">Lasciaci la tua email: ti scriviamo quando puoi attivarlo.</p>
  <p class="azioni"><a class="bottone bottone--kiwi bottone--grande" href="${avvisami(id)}" data-conta="premium-avvisami">Avvisami</a></p>
  <p class="riquadro__piccolo">Nessun pagamento, nessun impegno. Ti scriviamo una volta sola, quando parte. <a href="/privacy/">Privacy</a></p>
</section>`;
}

export function pagina({ affiliato = KIWI_AFFILIATO, profiloEsempio = PROFILO_ESEMPIO } = {}) {
  const corpo = h`${grezzo(apertura({ titolo: 'Premium', sottotitolo: "Tutto quello che c'è in Gratis, più il momento giusto per comprare." }))}
<section class="sezione">
  <div class="contenitore testo">
    <h2 class="premium-passo">Cosa hai in più</h2>
    ${grezzo(confronto())}
    <h2 class="premium-passo">Scegli il piano</h2>
    <div class="premium-piani">
      <p class="premium-piano"><a class="bottone bottone--kiwi bottone--grande" href="#mensile" data-conta="premium-mensile">Mensile · 3 € al mese</a></p>
      <p class="premium-piano"><a class="bottone bottone--contorno bottone--grande" href="#annuale" data-conta="premium-annuale">Annuale · 30 € l'anno</a><span class="riquadro__piccolo">Due mesi gratis</span></p>
      <p class="riquadro__piccolo premium-piani__nota">Lo togli quando vuoi.</p>
    </div>
    ${grezzo(profiloEsempio ? linkGuardaPremium({ classe: 'premium-guarda' }) : '')}
    ${grezzo(dopoLaScelta('mensile', 'il mensile'))}
    ${grezzo(dopoLaScelta('annuale', "l'annuale"))}
  </div>
</section>`;
  return {
    percorso: '/premium/',
    indicizza: false,
    html: documento({
      titolo: 'Premium · DoVai',
      descrizione: "Premium ti dice anche quando comprare: 12 mesi di weekend, weekend lungo e consiglio compra o aspetta. 3 € al mese o 30 € l'anno.",
      percorso: '/premium/',
      indicizza: false,
      corpo,
      affiliato,
      profilo: profiloEsempio,
    }),
  };
}
