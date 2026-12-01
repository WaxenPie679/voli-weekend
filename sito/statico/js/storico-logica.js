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
  // Una salita nella settimana stessa della partenza (rise 0) non è «da circa 0 settimane»: vale come nessuna salita prima.
  if (rise != null && rise < 1) return 'Di solito non sale prima della partenza.';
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
// altrimenti la prima tratta del bacino: il suo primo aeroporto con mete, la prima di `preferite(casa)` che seguiamo
// (la pagina passa le mete dalla più economica), o la prima meta per città.
// aeroporti: { slug → [codici] } (da voli.json). Restituisce { bacino, casa, meta, ritorno }; meta null se non c'è.
// Se l'indirizzo chiedeva una meta che non seguiamo, c'è anche nonSeguita: true (la pagina lo dice prima di ripiegare).
// Una tratta seguita solo al ritorno si apre col ritorno.
export function scegliTratta(indice, aeroporti, search, preferite = () => []) {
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
  if (nonSeguita || !meta) meta = preferite(casa).find(d => mete.some(m => m.d === d)) ?? mete[0]?.d ?? null;
  const segnala = nonSeguita ? { nonSeguita: true } : {};
  if (!meta) return { bacino, casa, meta: null, ritorno: false, ...segnala };
  const soloRitorno = !haTratta(indice, casa, meta);
  return { bacino, casa, meta, ritorno: (ritorno || soloRitorno) && haTratta(indice, meta, casa), ...segnala };
}

// ---------- Tracking volo singolo ----------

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

// ---------- Grafico relativo di «Quando comprare» (stesso volo / stesso weekend) ----------

// Una settimana si vede solo se l'abbiamo già vista su almeno 3 unità; l'area grigia arriva a 12 settimane.
export const SOGLIA_SETTIMANA = 3;
export const SETTIMANE_GRIGIE = 12;

// Le righe [w, med, p25, p75, n] da disegnare: n >= 3, per settimana crescente.
export const settimaneVisibili = righe =>
  (righe ?? []).filter(r => r[4] >= SOGLIA_SETTIMANA).sort((a, b) => a[0] - b[0]);

// L'area grigia «ancora da osservare», in settimane: da max(12, …) fino a metà strada tra la settimana vista più
// lontana e la successiva, così non copre mai una settimana vista (né il cursore lì sopra). Senza settimane viste
// oltre la 0 arriva alla partenza. null se si è già vista la 12 o oltre.
export function areaDaOsservare(righe) {
  const vista = settimaneVisibili(righe).filter(r => r[0] > 0).at(-1)?.[0] ?? null;
  if (vista == null) return { da: SETTIMANE_GRIGIE, a: 0 };
  return vista >= SETTIMANE_GRIGIE ? null : { da: SETTIMANE_GRIGIE, a: vista + 0.5 };
}

// Linea sulle mediane e fascia p25–p75, solo sulle settimane visibili. Dopo un buco (settimane non consecutive)
// il tracciato riparte con M: niente linea tra punti non vicini. sx/sy portano settimana e variazione in pixel.
export function percorsi(righe, sx, sy) {
  const visibili = settimaneVisibili(righe);
  const pt = (x, y) => `${num(sx(x))},${num(sy(y))}`;
  const tratti = [];
  for (const r of visibili) {
    const ultimo = tratti[tratti.length - 1];
    if (ultimo && r[0] - ultimo[ultimo.length - 1][0] === 1) ultimo.push(r);
    else tratti.push([r]);
  }
  const linea = tratti.map(t => t.map((r, i) => `${i ? 'L' : 'M'}${pt(r[0], r[1])}`).join('')).join('');
  const fascia = tratti.map(t => {
    const sopra = t.map((r, i) => `${i ? 'L' : 'M'}${pt(r[0], r[3])}`).join('');
    const sotto = [...t].reverse().map(r => `L${pt(r[0], r[2])}`).join('');
    return `${sopra}${sotto}Z`;
  }).join('');
  return { linea, fascia };
}

// L'asse in percento: copre ogni p25/p75 e lo 0, a multipli del passo (10 se l'escursione è fino a 60, altrimenti 20).
// I valori si arrotondano al decimo di punto prima di floor/ceil: 0,30000000000000004 × 100 non deve dare una tacca in più.
export function scalaPercento(righe) {
  const valori = [0];
  const pc = x => Math.round(x * 1000) / 10;
  for (const r of righe ?? []) valori.push(pc(r[2]), pc(r[3]));
  const passo0 = Math.max(...valori) - Math.min(...valori) <= 60 ? 10 : 20;
  const lo = Math.floor(Math.min(...valori) / passo0) * passo0;
  const hi = Math.ceil(Math.max(...valori) / passo0) * passo0;
  const tacche = [];
  for (let v = lo; v <= hi; v += passo0) tacche.push(v);
  return { lo, hi, tacche };
}

// La frase sotto il grafico. Senza consiglio (file vecchio, o senza settimaneUtili) il grafico non c'è ancora.
export function testoQuandoComprareRelativo(consiglio) {
  const { rise = null, motivo = null, settimaneUtili } = consiglio ?? {};
  if (!consiglio || !Number.isFinite(settimaneUtili)) return 'Per questa tratta non ci sono ancora abbastanza settimane di prezzi per il grafico.';
  // Una salita nella settimana stessa della partenza (rise 0) non è «da circa 0 settimane»: vale come nessuna salita prima.
  if (rise != null && rise < 1) return 'Di solito non sale prima della partenza.';
  if (rise != null) return `Di solito il prezzo sale da circa ${plurale(rise, 'settimana', 'settimane')} prima della partenza: conviene comprare prima.`;
  if (settimaneUtili < 8) return 'Il consiglio compare quando abbiamo almeno 8 settimane di prezzi per questa tratta.';
  if (motivo === 'minimo-ora') return 'Di solito non sale prima della partenza.';
  return 'Nessuna salita chiara finora.';
}

// Percentuale col segno, come le tacche del grafico: +2%, 0%, −10% (meno vero, U+2212).
const percento = x => {
  const n = Math.round(x * 100);
  return n > 0 ? `+${n}%` : n < 0 ? `−${-n}%` : '0%';
};

// Il riquadro della settimana toccata. unita: 'voli' | 'weekend'.
export function testoSettimana(riga, unita) {
  if (!riga) return null;
  const [w, med, p25, p75, n] = riga;
  const titolo = w === 0 ? 'Settimana della partenza' : `${plurale(w, 'settimana', 'settimane')} prima`;
  const x = Math.round(med * 100);
  const valore = x === 0
    ? 'di solito come nella settimana di partenza'
    : `di solito il ${Math.abs(x)}% ${x < 0 ? 'in meno' : 'in più'} della settimana di partenza`;
  return {
    titolo,
    valore,
    // Nella settimana della partenza la metà è sempre tra 0% e 0%: non si dice.
    fascia: w === 0 ? null : `metà dei ${unita} tra ${percento(p25)} e ${percento(p75)}`,
    visto: `visto su ${n} ${unita}`,
  };
}

export const testoNessunaSettimana = unita =>
  `Ancora nessuna settimana vista su almeno ${SOGLIA_SETTIMANA} ${unita}: il grafico parte quando i primi ${unita} seguiti arrivano alla partenza.`;

// La frase sopra il grafico: stesso volo (Andata, Ritorno) o stesso weekend (Andata e ritorno).
export const introQuandoComprare = unita => (unita === 'weekend'
  ? 'Come cambia il prezzo dello stesso weekend, andata e ritorno, prima della partenza.'
  : 'Come cambia il prezzo dello stesso volo prima della partenza.');

// Il riquadro «come si legge», chiuso finché non si tocca.
export function testiInfo(unita) {
  const weekend = unita === 'weekend';
  const uno = weekend ? 'weekend' : 'volo';
  const righe = [
    `Seguiamo ogni ${uno} notte per notte, da quando è in vendita fino alla partenza.`,
    'Ogni settimana confrontiamo il suo prezzo con quello che aveva nella settimana della partenza: così la stagione non conta.',
    `Il grafico mostra solo le settimane che abbiamo già visto su almeno ${SOGLIA_SETTIMANA} ${unita}, e si allunga ogni settimana.`,
  ];
  if (weekend) righe.push('Andata e ritorno è la coppia più economica del weekend, anche di due compagnie diverse.');
  return righe;
}

// Quali segmenti si possono scegliere: i file della tratta (andata: casa→meta, ritorno: meta→casa) o null.
export function segmenti({ andata, ritorno }) {
  const rel = andata?.andataRitorno?.relativa;
  // Andata e ritorno c'è solo con almeno una settimana di weekend: senza, la pagina si apre su Andata (o Ritorno).
  const ar = Array.isArray(rel) && rel.length > 0;
  return { ar, andata: !!andata, ritorno: !!ritorno };
}

// Il segmento con cui si apre: ritorno se la direzione in alto è il ritorno, altrimenti andata e ritorno;
// se non è disponibile, il primo che lo è.
export function segmentoIniziale(dirRitorno, disponibili) {
  const voluto = dirRitorno ? 'ritorno' : 'ar';
  if (disponibili?.[voluto]) return voluto;
  return ['ar', 'andata', 'ritorno'].find(s => disponibili?.[s]) ?? voluto;
}
