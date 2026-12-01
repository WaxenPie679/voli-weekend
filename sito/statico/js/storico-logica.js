// La logica della pagina «Storico prezzi» (/storico/): scelta della tratta, testi, weekend da mostrare, grafici.
// Funzioni pure, senza DOM: lo stesso file gira in Node (test) e nel browser. Viene da web/storico-view.js
// (la pagina storico della webapp), senza le basi di casa fisse: qui valgono gli aeroporti dei bacini.
import { oraDiRoma, CITTA_DI_PARTENZA, MESI, plurale, giorniUTC } from './formati.js';
import { consiglioDiTratta } from './profilo-logica.js';

const GIORNO_MS = 86400e3;
// Sotto questi giorni raccolti il consiglio non c'è ancora (la stessa soglia di summary.js e del biglietto).
const GIORNI_PER_CONSIGLIO = 28;
// Quanti mesi di weekend: in Gratis 3, come la lista dei voli; in Premium 12.
const MESI_GRATIS = 3;
const MESI_PREMIUM = 12;

// Da ms UTC al giorno di calendario AAAA-MM-GG (l'andata è giorniUTC di formati.js).
const giornoDi = t => new Date(t).toISOString().slice(0, 10);
const num = n => String(Math.round(n * 100) / 100);

// ---------- Testi ----------

// «Dati raccolti da 20 giorni · aggiornato alle 07:16»: i giorni del bacino e l'ora (di Roma) dell'ultimo riepilogo.
// bacino: la riga del bacino di indice.json, con `generato` (quello dell'indice). Ieri e prima lo dice.
export function rigaStato(bacino, adesso) {
  const giorni = `Dati raccolti da ${plurale(bacino.giorni, 'giorno', 'giorni')}`;
  const t = Date.parse(bacino.generato ?? '');
  if (!Number.isFinite(t)) return giorni;
  const quando = oraDiRoma(new Date(t));
  const oggi = oraDiRoma(adesso).slice(0, 10);
  const giorno = quando.slice(0, 10);
  const ora = quando.slice(11, 16);
  const prima = giorniUTC(oggi) - giorniUTC(giorno);
  if (prima <= 0) return `${giorni} · aggiornato alle ${ora}`;
  if (prima === 1) return `${giorni} · aggiornato ieri alle ${ora}`;
  return `${giorni} · aggiornato il ${+giorno.slice(8, 10)} ${MESI[+giorno.slice(5, 7) - 1]} alle ${ora}`;
}

// La frase sotto il grafico «Quando comprare» per una compagnia della tratta ({ rise, motivo } del riepilogo).
// Le stesse frasi del consiglio sul biglietto (profilo-logica.js), riferite alla tratta e non a una data:
// mai un numero inventato, il conto dei giorni mancanti solo quando mancano davvero dei giorni.
export function testoQuandoComprare(compagnia, giorni) {
  const { rise = null, motivo = null } = compagnia ?? {};
  if (rise != null) return `Di solito il prezzo sale da circa ${plurale(rise, 'settimana', 'settimane')} prima della partenza: conviene comprare prima.`;
  if (motivo === 'pochi-giorni' || (motivo == null && giorni < GIORNI_PER_CONSIGLIO)) {
    const n = Math.max(1, GIORNI_PER_CONSIGLIO - giorni);
    return `Ancora pochi dati per dire quando conviene comprare: ${n === 1 ? 'ne manca' : 'ne mancano'} circa ${plurale(n, 'giorno', 'giorni')}.`;
  }
  const c = consiglioDiTratta({ rise: null, motivo, giorni }, 0);
  return `${c?.testo ?? 'Nessuna salita chiara finora'}.`;
}

// «Bari → Londra», o al contrario per il ritorno. La città di partenza come sui biglietti.
export function nomeTratta(casa, citta, ritorno = false) {
  const daCasa = CITTA_DI_PARTENZA[casa] ?? casa;
  return ritorno ? `${citta} → ${daCasa}` : `${daCasa} → ${citta}`;
}

// ---------- Scelta della tratta ----------

// Il nome della meta: se è un aeroporto dei bacini (FCO-BRI, MXP-BDS…) il suo nome di casa, perché `citta` del file
// è il lato fuori dalla Puglia («Roma» anche dal lato di Roma, che andrebbe a «Bari»).
export const cittaMeta = (codice, citta) => CITTA_DI_PARTENZA[codice] ?? (citta || codice);

// Le mete di un aeroporto di casa nell'indice: [{ d, citta }] in ordine di città. Vale anche una tratta che
// seguiamo solo al ritorno (dalla meta verso casa): la sceglie scegliTratta, con ritorno.
export function destinazioni(indice, casa) {
  const viste = new Map();
  for (const b of indice?.bacini ?? []) {
    for (const t of b.tratte ?? []) {
      const meta = t.o === casa ? t.d : t.d === casa ? t.o : null;
      if (meta && !viste.has(meta)) viste.set(meta, { d: meta, citta: cittaMeta(meta, t.citta) });
    }
  }
  return [...viste.values()].sort((a, b) => a.citta.localeCompare(b.citta, 'it') || a.d.localeCompare(b.d));
}

// C'è il file della tratta da `o` a `d`?
export const haTratta = (indice, o, d) => (indice?.bacini ?? []).some(b => (b.tratte ?? []).some(t => t.o === o && t.d === d));

// La tratta da mostrare: dall'indirizzo (?da=BRI&a=STN, oppure ?da=STN&a=BRI per il ritorno, o &dir=ritorno),
// altrimenti la prima tratta del bacino: il suo primo aeroporto con mete, la prima meta per città.
// aeroporti: { slug → [codici] } (da voli.json). Restituisce { bacino, casa, meta, ritorno }; meta null se non c'è.
// Se l'indirizzo chiedeva una meta che non seguiamo, c'è anche nonSeguita: true (la pagina lo dice prima di ripiegare).
// Una tratta seguita solo al ritorno si apre col ritorno.
export function scegliTratta(indice, aeroporti, search) {
  const params = new URLSearchParams(search ?? '');
  const da = String(params.get('da') ?? '').toUpperCase();
  const a = String(params.get('a') ?? '').toUpperCase();
  const bacinoDi = codice => Object.keys(aeroporti ?? {}).find(slug => aeroporti[slug].includes(codice)) ?? null;
  const pronti = (indice?.bacini ?? []).filter(b => b.pronto);
  let casa = null;
  let meta = '';
  let ritorno = params.get('dir') === 'ritorno';
  if (bacinoDi(da)) {
    casa = da;
    meta = a;
  } else if (bacinoDi(a)) {
    casa = a;
    meta = da;
    ritorno = true;
  }
  if (!casa) {
    const bacino = pronti[0]?.slug ?? indice?.bacini?.[0]?.slug ?? Object.keys(aeroporti ?? {})[0];
    const suoi = aeroporti?.[bacino] ?? [];
    casa = suoi.find(c => destinazioni(indice, c).length) ?? suoi[0] ?? null;
  }
  const bacino = bacinoDi(casa);
  if (!pronti.some(b => b.slug === bacino)) return { bacino, casa, meta: null, ritorno: false };
  const mete = destinazioni(indice, casa);
  const nonSeguita = Boolean(meta) && !mete.some(m => m.d === meta);
  if (nonSeguita || !meta) meta = mete[0]?.d ?? null;
  const segnala = nonSeguita ? { nonSeguita: true } : {};
  if (!meta) return { bacino, casa, meta: null, ritorno: false, ...segnala };
  const soloRitorno = !haTratta(indice, casa, meta);
  return { bacino, casa, meta, ritorno: (ritorno || soloRitorno) && haTratta(indice, meta, casa), ...segnala };
}

// ---------- Un volo alla volta ----------

// Da quanti giorni seguiamo un volo: dal primo cambio all'ultimo giorno raccolto, compresi.
export function giorniSeguiti(cambi, ultimoGiorno) {
  if (!cambi?.length) return 0;
  const primo = cambi.map(c => c[0]).sort()[0];
  return Math.round(giorniUTC(ultimoGiorno) - giorniUTC(primo)) + 1;
}

// ---------- Quando partire ----------

// Il venerdì da cui partono i weekend da mostrare: quello in corso di venerdì, sabato e domenica, altrimenti il prossimo.
function primoVenerdi(oggi) {
  const giorno = new Date(giorniUTC(oggi) * GIORNO_MS).getUTCDay();
  const indietro = [5, 6, 0].includes(giorno) ? (giorno + 2) % 7 : -(5 - giorno);
  return (giorniUTC(oggi) - indietro) * GIORNO_MS;
}

function piuMesi(oggi, mesi) {
  return Date.UTC(+oggi.slice(0, 4), +oggi.slice(5, 7) - 1 + mesi, +oggi.slice(8, 10));
}

// I weekend (dal venerdì `w`) dei prossimi 3 mesi in Gratis, 12 in Premium, anche quelli senza voli.
// In Gratis solo Weekend; in Premium il tipo scelto (weekend | lungo). Ogni weekend: { w, voli (dal più
// economico), piuBasso (o null) }.
export function weekendDaMostrare(voli, { profilo = 'gratis', tipo = 'weekend', adesso }) {
  const oggi = oraDiRoma(adesso).slice(0, 10);
  const premium = profilo === 'premium';
  const quale = premium ? tipo : 'weekend';
  const fine = piuMesi(oggi, premium ? MESI_PREMIUM : MESI_GRATIS);
  const perWeekend = new Map();
  for (const v of voli ?? []) {
    if ((v.tipo ?? 'weekend') !== quale) continue;
    if (!perWeekend.has(v.w)) perWeekend.set(v.w, []);
    perWeekend.get(v.w).push(v);
  }
  const weekend = [];
  for (let t = primoVenerdi(oggi); t <= fine; t += 7 * GIORNO_MS) {
    const w = giornoDi(t);
    const suoi = (perWeekend.get(w) ?? []).slice().sort((x, y) => x.p - y.p || String(x.va?.[0]).localeCompare(String(y.va?.[0])));
    weekend.push({ w, voli: suoi, piuBasso: suoi.length ? suoi[0].p : null });
  }
  return weekend;
}

// Il weekend col prezzo più basso (a parità, il primo): { w, p }, oppure null se non ci sono voli.
export function piuEconomico(weekend) {
  let migliore = null;
  for (const s of weekend ?? []) {
    if (s.piuBasso == null) continue;
    if (!migliore || s.piuBasso < migliore.p) migliore = { w: s.w, p: s.piuBasso };
  }
  return migliore;
}

// ---------- Grafici (da web/storico-view.js) ----------

// Copia di web/storico-view.js: tenerle uguali.
export function scale(d0, d1, r0, r1) {
  if (d0 === d1) return () => (r0 + r1) / 2; // un solo valore (es. un giorno di storico): al centro
  return v => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
}

// Gli estremi dell'asse dei prezzi: a decine, almeno 20 € di escursione.
// Copia di web/storico-view.js: tenerle uguali.
export function priceDomain(serie) {
  if (!serie.length) return [0, 20];
  let lo = Math.max(0, Math.floor(Math.min(...serie) / 10) * 10);
  let hi = Math.ceil(Math.max(...serie) / 10) * 10;
  if (hi - lo < 20) {
    const pad = Math.ceil((20 - (hi - lo)) / 20) * 10;
    lo = Math.max(0, lo - pad);
    hi = Math.max(hi + pad, lo + 20);
  }
  return [lo, hi];
}

// Righe della curva [settimana, mediana, p25, p75, n] → linea sulle mediane e fascia chiusa p25–p75.
// Copia di web/storico-view.js: tenerle uguali.
export function curvePaths(curva, sx, sy) {
  if (!curva.length) return { line: '', band: '' };
  const pt = (x, y) => `${num(sx(x))},${num(sy(y))}`;
  const line = curva.map((r, i) => `${i ? 'L' : 'M'}${pt(r[0], r[1])}`).join('');
  const top = curva.map((r, i) => `${i ? 'L' : 'M'}${pt(r[0], r[3])}`).join('');
  const bottom = [...curva].reverse().map(r => `L${pt(r[0], r[2])}`).join('');
  return { line, band: `${top}${bottom}Z` };
}

// Cambi [giorno, stato, prezzo] → serie a gradini giorno per giorno fino a ultimoGiorno; stato ≠ prezzo → null.
// Copia di web/storico-view.js: tenerle uguali.
export function stepPoints(cambi, ultimoGiorno) {
  if (!cambi.length) return [];
  const ordinati = [...cambi].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = [];
  let i = 0;
  let cur = null;
  for (let t = giorniUTC(ordinati[0][0]) * GIORNO_MS; t <= giorniUTC(ultimoGiorno) * GIORNO_MS; t += GIORNO_MS) {
    const giorno = giornoDi(t);
    while (i < ordinati.length && ordinati[i][0] <= giorno) {
      cur = ordinati[i][1] === 'prezzo' ? ordinati[i][2] ?? null : null;
      i++;
    }
    out.push([giorno, cur]);
  }
  return out;
}

// Date di partenza ≥ ultimoGiorno con almeno un prezzo, crescenti.
// Copia di web/storico-view.js: tenerle uguali.
export function upcomingDepartures(voli, ultimoGiorno) {
  return voli
    .filter(([data, cambi]) => data >= ultimoGiorno && cambi.some(c => c[1] === 'prezzo' && c[2] != null))
    .map(([data]) => data)
    .sort();
}
