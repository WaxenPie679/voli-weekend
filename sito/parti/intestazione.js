// La striscia in cima a ogni pagina: il logo (firma moro su limone) e tre collegamenti.
// Il logo sta dentro la pagina (non come immagine) perché la D si possa nascondere mentre l'aereo atterra (aereo.js).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { h, grezzo } from '../statico/js/html.js';

// Il logo viene dal file ufficiale. I suoi primi tre tracciati sono la D: la pancia, l'ala sinistra (ovale
// piccolo), l'asta con la coda. L'aereo dell'icona app è l'asta con due ali, l'ovale e lo stesso ovale ribaltato:
// all'atterraggio l'ala destra si allarga e diventa la pancia (aereo.js).
const FILE_LOGO = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'statico', 'img', 'dovai-moro.svg'), 'utf8');
const TRACCIATI = [...FILE_LOGO.matchAll(/<path d="([^"]+)"/g)].map(m => m[1]);
export const [D_PANCIA, D_ALA, D_ASTA] = TRACCIATI;

const LOGO = `<svg class="logo" viewBox="0 0 186.74 69.35" width="92" height="34" aria-hidden="true" focusable="false"><g fill="#2A1A14"><g class="logo__d">${TRACCIATI.slice(0, 3).map(d => `<path d="${d}"/>`).join('')}</g>${TRACCIATI.slice(3).map(d => `<path d="${d}"/>`).join('')}</g></svg>`;

// Il volo parte solo alla prima apertura della visita, in cima alla pagina e col movimento permesso.
// Questo pezzo gira prima che la pagina si veda: nasconde la D (la porta l'aereo) e segna la pagina,
// così il tabellone del biglietto del giorno aspetta l'atterraggio. Se aereo.js non arriva, il CSS rimette la D.
const AVVIO_AEREO = `<script>try{var d=document.documentElement;if(!sessionStorage.getItem('dovai-aereo')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&scrollY<10&&!location.hash&&!/[?&]volo=/.test(location.search)){sessionStorage.setItem('dovai-aereo','1');d.classList.add('con-aereo','aereo-in-volo')}}catch(e){}</script>`;

// Profilo Gratis / Premium d'esempio (solo con PROFILO_ESEMPIO). Come per l'aereo, questo pezzo gira prima che la
// pagina si veda: mette data-profilo su <html> (indirizzo, poi la scelta salvata, poi gratis; la stessa regola di
// leggiProfilo in profilo-logica.js), così il CSS mostra subito le voci giuste senza un lampo di Gratis.
// La classe con-profilo accende l'interruttore: senza JavaScript non si vede e il sito resta Gratis.
// localStorage può lanciare un'eccezione (Safari privato, dati bloccati): allora conta solo l'indirizzo.
const AVVIO_PROFILO = `<script>try{var d=document.documentElement,q=new URLSearchParams(location.search).get('profilo'),s=null;try{s=localStorage.getItem('dovai-profilo')}catch(e){}d.dataset.profilo=q==='premium'||q==='gratis'?q:(s==='premium'?'premium':'gratis');d.classList.add('con-profilo')}catch(e){}</script>`;

export const STRISCIA_PROFILO = "Stai guardando Premium d'esempio, con i dati veri. Premium non è ancora in vendita.";

// L'interruttore a due voci, con l'aspetto dei segmenti dei filtri. Lo fa funzionare profilo.js
// (aria-checked, frecce, salvataggio); il CSS lo colora già da data-profilo.
const INTERRUTTORE = h`<div class="profilo se-js" role="radiogroup" aria-label="Profilo del sito">
      <button class="profilo__voce" type="button" role="radio" aria-checked="true" data-profilo-scegli="gratis">Gratis</button>
      <button class="profilo__voce" type="button" role="radio" aria-checked="false" tabindex="-1" data-profilo-scegli="premium">Premium · esempio</button>
    </div>`;

// La striscia sotto la testata: in Premium dice che è un esempio; se i dati Premium non arrivano, profilo.js
// riempie la riga di stato con l'errore (e il profilo torna Gratis).
const STRISCIA = h`<div class="profilo-striscia se-js">
  <div class="contenitore profilo-striscia__riga">
    <p class="profilo-striscia__testo se-premium">${STRISCIA_PROFILO} <a href="?profilo=gratis" data-profilo-scegli="gratis">Torna a Gratis</a></p>
    <p class="profilo-striscia__errore" role="status"></p>
  </div>
</div>`;

export function intestazione({ percorso = '', aereo = false, profilo = false } = {}) {
  const qui = p => grezzo(percorso === p ? ' aria-current="page"' : '');
  return h`${grezzo(profilo ? AVVIO_PROFILO : '')}<a class="salta" href="#contenuto">Vai al contenuto</a>
<header class="intestazione">
  <div class="contenitore intestazione__riga">
    <a class="intestazione__logo" href="/" aria-label="DoVai, alla pagina iniziale">${grezzo(LOGO)}</a>
    ${grezzo(profilo ? INTERRUTTORE : '')}
    <nav class="intestazione__menu" aria-label="Principale">
      <a href="/come-funziona/"${qui('/come-funziona/')}>Come funziona</a>
      <a href="/storico/"${qui('/storico/')}>Storico prezzi</a>
      <a href="/premium/" data-conta="premium-menu"${qui('/premium/')}>Premium</a>
    </nav>
  </div>
</header>${grezzo(profilo ? STRISCIA : '')}${grezzo(aereo ? AVVIO_AEREO : '')}`;
}
