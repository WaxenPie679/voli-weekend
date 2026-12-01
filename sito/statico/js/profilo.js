// L'interruttore Gratis / Premium d'esempio (solo con PROFILO_ESEMPIO in sito/config.js).
// Il profilo vive in data-profilo su <html>: lo mette già il pezzo d'avvio in testa (parti/intestazione.js),
// qui si fa funzionare l'interruttore, si caricano i dati Premium e si avvisano gli altri script.
// Senza JavaScript l'interruttore non si vede e il sito resta Gratis.
//
// Prodotti per gli altri script:
// - window.dovaiPremium(): Promise dei dati Premium ({ generato, voli, consigli }, da premium.json espanso),
//   scaricati una volta sola; null se non arrivano (alla chiamata dopo si riprova);
// - l'evento 'dovai:profilo' su document, detail { profilo, attese }: chi deve ridisegnare può mettere in
//   `attese` una Promise; il cambio (e la sua View Transition) aspetta che finisca.
import { daSalvare, leggiProfilo } from './profilo-logica.js';
import { espandiPremium } from './premium-dati.js';

const CHIAVE = 'dovai-profilo';
const ERRORE = 'I dati Premium adesso non si caricano. Resti in Gratis: riprova tra un minuto.';
const radice = document.documentElement;

// localStorage può lanciare un'eccezione (Safari privato, dati del sito bloccati): allora il profilo vale
// solo per questa pagina e per l'indirizzo, senza errori.
function salvato() {
  try {
    return localStorage.getItem(CHIAVE);
  } catch {
    return null;
  }
}

function salva(profilo) {
  try {
    localStorage.setItem(CHIAVE, profilo);
  } catch {
    // Niente memoria: il profilo resta per questa pagina.
  }
}

async function carica() {
  try {
    const risposta = await fetch('/premium.json');
    if (!risposta.ok) return null;
    const dati = await risposta.json();
    return Array.isArray(dati?.voli) ? espandiPremium(dati) : null;
  } catch {
    return null;
  }
}

// I dati Premium si scaricano solo quando servono: profilo Premium, oppure un ?volo= che in Gratis non c'è.
let promessa = null;
window.dovaiPremium = () => {
  promessa ??= carica().then(dati => {
    if (!dati) promessa = null;
    return dati;
  });
  return promessa;
};

// Le pagine che usano i dati Premium: l'esploratore (home e bacini) e chi lo dice con data-usa-premium (storico).
// Sulle altre il profilo vale dallo stato e basta: premium.json non si scarica e non c'è l'errore.
const servonoDati = () => Boolean(document.querySelector('.esploratore, [data-usa-premium]'));

const voci = [...document.querySelectorAll('.profilo [role="radio"]')];
const errore = document.querySelector('.profilo-striscia__errore');

function mostra(profilo) {
  radice.dataset.profilo = profilo;
  for (const voce of voci) {
    const scelta = voce.dataset.profiloScegli === profilo;
    voce.setAttribute('aria-checked', String(scelta));
    voce.tabIndex = scelta ? 0 : -1;
  }
}

function avvisaErrore(acceso) {
  if (acceso) radice.dataset.profiloErrore = '';
  else delete radice.dataset.profiloErrore;
  if (errore) errore.textContent = acceso ? ERRORE : '';
}

// In Premium l'indirizzo porta ?profilo=premium (si può mandare a qualcuno); tornando a Gratis si toglie.
function scriviIndirizzo(profilo) {
  try {
    const u = new URL(location.href);
    if (profilo === 'premium') u.searchParams.set('profilo', 'premium');
    else u.searchParams.delete('profilo');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch {
    // Alcuni browser limitano replaceState: l'indirizzo resta com'è.
  }
}

function annuncia(profilo) {
  const attese = [];
  document.dispatchEvent(new CustomEvent('dovai:profilo', { detail: { profilo, attese } }));
  return Promise.all(attese).catch(() => {});
}

// Il cambio si vede con una View Transition dove il browser le ha e il movimento è permesso; la posizione resta.
function transizione(cambio) {
  if (typeof document.startViewTransition === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(cambio).finished.catch(() => {});
  } else {
    cambio();
  }
}

// Il cambio fatto da chi visita (clic o frecce): l'unico che si conta, una volta per pagina (conta.js).
let turno = 0;
async function cambia(profilo) {
  const mio = ++turno;
  document.dispatchEvent(new CustomEvent('dovai:conta', { detail: { nome: `profilo-${profilo}` } }));
  if (profilo === 'premium' && servonoDati()) {
    const premium = voci.find(v => v.dataset.profiloScegli === 'premium');
    premium?.setAttribute('aria-busy', 'true');
    const dati = await window.dovaiPremium();
    premium?.removeAttribute('aria-busy');
    if (mio !== turno) return;
    if (!dati) {
      mostra('gratis');
      avvisaErrore(true);
      return;
    }
  }
  salva(profilo);
  scriviIndirizzo(profilo);
  avvisaErrore(false);
  transizione(() => {
    mostra(profilo);
    return annuncia(profilo);
  });
}

function avvia() {
  // ?profilo= vince ed è ricordato; poi la scelta salvata; poi Gratis.
  const daIndirizzo = daSalvare(location.search);
  if (daIndirizzo) salva(daIndirizzo);
  const iniziale = leggiProfilo(location.search, salvato());
  mostra(iniziale);
  // Aperta già in Premium, su una pagina che usa i dati: se non arrivano si torna a Gratis e la striscia lo dice. Non si conta.
  if (iniziale === 'premium' && servonoDati()) {
    window.dovaiPremium().then(dati => {
      if (dati || turno > 0) return;
      mostra('gratis');
      avvisaErrore(true);
      annuncia('gratis');
    });
  }

  // Le due voci, «Torna a Gratis» nella striscia e «Guarda com'è Premium» sul volo solo Premium.
  document.addEventListener('click', ev => {
    const el = ev.target?.closest?.('[data-profilo-scegli]');
    if (!el) return;
    ev.preventDefault();
    const profilo = el.dataset.profiloScegli;
    // Un link sparisce col cambio: il fuoco va sulla voce scelta dell'interruttore.
    if (!el.matches('[role="radio"]')) voci.find(v => v.dataset.profiloScegli === profilo)?.focus();
    if (profilo !== radice.dataset.profilo) cambia(profilo);
  });

  // Un gruppo di radio si usa con le frecce: la voce accanto si sceglie subito.
  for (const voce of voci) {
    voce.addEventListener('keydown', ev => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      const altra = voci.find(v => v !== voce);
      altra?.focus();
      if (altra) cambia(altra.dataset.profiloScegli);
    });
  }
}

avvia();
