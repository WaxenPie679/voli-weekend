// premium.json del sito arriva senza `k` e senza `url`, ricavabili dagli altri campi: così pesa la metà.
// Funzioni pure: lo stesso file gira in Node (build e test) e nel browser.
import { chiaveVolo } from './formati.js';

// Il link di prenotazione dell'andata, come lo scrivono i file Premium notturni (sola andata, 1 adulto).
// Per una compagnia senza schema dà null: allora la build lascia l'url nel volo.
export function urlCompagnia(cia, o, d, data) {
  if (cia === 'Ryanair') return `https://www.ryanair.com/it/it/trip/flights/select?adults=1&teens=0&children=0&infants=0&dateOut=${data}&isReturn=false&originIata=${o}&destinationIata=${d}`;
  if (cia === 'Wizz Air') return `https://wizzair.com/it-it/booking/select-flight/${o}/${d}/${data}/null/1/0/0/null`;
  return null;
}

// Dal premium.json scaricato ai voli nella forma di voli.json (con `k` e `url`).
export function espandiPremium(dati) {
  const voli = (dati?.voli ?? []).map(v => ({
    ...v,
    k: chiaveVolo(v),
    url: v.url ?? urlCompagnia(v.cia, v.o, v.d, v.va[0].slice(0, 10)),
  }));
  return { generato: dati?.generato ?? null, voli, consigli: dati?.consigli ?? {} };
}
