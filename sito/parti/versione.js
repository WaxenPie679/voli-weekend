// La versione di un file statico: le prime cifre dell'impronta del suo contenuto.
// Va in fondo al link (`/css/sito.css?v=…`): quando il file cambia cambia anche l'indirizzo,
// così né il browser né la cache di Cloudflare possono servire il vecchio foglio di stile con le pagine nuove.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const STATICO = join(dirname(fileURLToPath(import.meta.url)), '..', 'statico');
const fatte = new Map();

export function versione(relativo) {
  if (!fatte.has(relativo)) {
    const contenuto = readFileSync(join(STATICO, relativo));
    fatte.set(relativo, createHash('sha256').update(contenuto).digest('hex').slice(0, 10));
  }
  return fatte.get(relativo);
}

// La mappa degli import del browser (<script type="importmap">): ogni modulo di js/ punta alla sua versione.
// I moduli si importano tra loro con indirizzi relativi («./logica.js»): senza la mappa quegli import non hanno
// ?v= e dopo un deploy il browser potrebbe unire un esplora.js nuovo a un logica.js vecchio dalla cache.
// Con la mappa ogni import diventa /js/<file>.js?v=<impronta>. Vale per tutti i file di js/, anche quelli nuovi,
// purché la mappa venga prima di ogni script module (la mette testa.js). I browser senza mappe degli import
// (Safari prima della 16.4) importano i file senza versione, come prima.
export function mappaImport() {
  const moduli = readdirSync(join(STATICO, 'js')).filter(f => f.endsWith('.js')).sort();
  const imports = Object.fromEntries(moduli.map(f => [`/js/${f}`, `/js/${f}?v=${versione(`js/${f}`)}`]));
  return `<script type="importmap">${JSON.stringify({ imports })}</script>`;
}
