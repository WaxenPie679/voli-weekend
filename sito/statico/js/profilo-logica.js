// Il profilo (gratis o Premium d'esempio) e i consigli sul momento di comprare.
// Funzioni pure, senza DOM: lo stesso file gira in Node (test) e nel browser.
import { oraDiRoma } from './formati.js';

const PROFILI = ['gratis', 'premium'];
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// Il valore di ?profilo= se è uno di quelli noti, altrimenti null.
export function daSalvare(search) {
  const v = new URLSearchParams(search ?? '').get('profilo');
  return PROFILI.includes(v) ? v : null;
}

// Indirizzo, poi quello salvato nel browser, poi gratis.
export function leggiProfilo(search, salvato) {
  return daSalvare(search) ?? (PROFILI.includes(salvato) ? salvato : 'gratis');
}

const giorniUTC = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400e3;

// Il consiglio per una tratta e una compagnia (voce: { rise, motivo, giorni }) a `settimane` dalla partenza.
// Lo usa anche lo storico (storico-logica.js), per dire le stesse frasi riferite alla tratta.
export function consiglioDiTratta(voce, settimane) {
  if (!voce) return null;
  if (voce.rise != null) {
    return settimane <= voce.rise
      ? { tipo: 'compra', testo: 'Compra: da qui di solito sale' }
      : { tipo: 'aspetta', testo: `Puoi aspettare: di solito sale da circa ${voce.rise} ${voce.rise === 1 ? 'settimana' : 'settimane'} prima` };
  }
  switch (voce.motivo) {
    case 'pochi-giorni': {
      const n = Math.max(1, 28 - voce.giorni);
      return { tipo: 'attesa', testo: `Il consiglio arriva tra circa ${n} ${n === 1 ? 'giorno' : 'giorni'}` };
    }
    case 'poche-settimane':
    case 'nessuna-salita':
      return { tipo: 'nessuno', testo: 'Nessuna salita chiara finora' };
    case 'minimo-ora':
      return { tipo: 'nessuno', testo: 'Di solito non sale prima della partenza' };
    default:
      return null;
  }
}

// Se una delle due tratte dice «compra» vince; altrimenti decide l'andata (o il ritorno, se l'andata non c'è).
export function consiglio(volo, consigli, adesso) {
  const oggi = giorniUTC(oraDiRoma(adesso));
  const settimane = Math.floor((giorniUTC(volo.va[0]) - oggi) / 7);
  const andata = consiglioDiTratta(consigli?.[`${volo.o}-${volo.d}|${volo.cia}`], settimane);
  const ritorno = consiglioDiTratta(consigli?.[`${volo.d}-${volo.o}|${volo.cia}`], settimane);
  if (andata?.tipo === 'compra') return andata;
  if (ritorno?.tipo === 'compra') return ritorno;
  return andata ?? ritorno;
}

// «visto stanotte» se il Premium è stato aggiornato oggi, altrimenti «visto il 3 dic».
export function vistoNotte(volo, adesso) {
  const v = String(volo.visto ?? '');
  const giorno = v.length > 10 ? oraDiRoma(new Date(v)).slice(0, 10) : v;
  if (giorno >= oraDiRoma(adesso).slice(0, 10)) return 'visto stanotte';
  return `visto il ${+giorno.slice(8, 10)} ${MESI[+giorno.slice(5, 7) - 1]}`;
}

export const filtraTipo = (voli, tipo) => voli.filter(v => (v.tipo ?? 'weekend') === tipo);
