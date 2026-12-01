// Configurazione del sito DoVai. Solo Node: il browser non importa questo file.

// `riepiloghi`: i branch con il riepilogo dello storico; `premium`: i file notturni sul branch data.
export const BACINI = [
  { slug: 'puglia', nome: 'Puglia', aeroporti: ['BRI', 'BDS'], file: ['direct.json'], riepiloghi: ['summary'], premium: ['premium.json'] },
  {
    slug: 'milano-bergamo', nome: 'Milano e Bergamo', aeroporti: ['MXP', 'BGY'], file: ['direct-milano.json', 'direct-bergamo.json'],
    riepiloghi: ['summary-milano', 'summary-bergamo'], premium: ['premium-milano.json', 'premium-bergamo.json'],
  },
  { slug: 'roma', nome: 'Roma', aeroporti: ['FCO', 'CIA'], file: ['direct-roma.json'], riepiloghi: ['summary-roma'], premium: ['premium-roma.json'] },
];

export const DATI_URL = 'https://raw.githubusercontent.com/WaxenPie679/voli-weekend/data/';
// Si aggiunge `<branch>/<file>`.
export const RIEPILOGO_URL = 'https://raw.githubusercontent.com/WaxenPie679/voli-weekend/';

export const PREZZO_INIZIALE = 100;
export const PREZZO_MIN = 30;
export const PREZZO_MAX = 400;
export const BLOCCO = 12;
export const VECCHIO_ORE = 24;

// Sito privato: si apre solo con la password (segreto SITO_PASSWORD su GitHub), non si indicizza
// e le pagine legali non nominano il titolare. Per aprirlo al pubblico: false, e compilare sito/titolare.js.
export const PRIVATO = true;

// Profilo Gratis / Premium d'esempio sul sito: la build scrive premium.json. Acceso finché il sito è privato.
export const PROFILO_ESEMPIO = PRIVATO;

// Riquadro «Ti scriviamo noi» (canale WhatsApp ed email) nella lista dei voli: spento finché i due canali
// non esistono davvero (audit UX 02/12/2026: un riquadro che dice «sta per aprire» toglie fiducia).
export const MOSTRA_AVVISI = false;

export const KIWI_AFFILIATO = '';
export const SITO = 'https://dovaivoli.it';
export const EMAIL = 'info@dovaivoli.it';

export const AEROPORTI_NOMI = {
  BRI: 'Bari', BDS: 'Brindisi', MXP: 'Malpensa', BGY: 'Orio al Serio', FCO: 'Fiumicino', CIA: 'Ciampino',
};
