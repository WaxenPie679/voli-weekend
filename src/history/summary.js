import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DateTime } from 'luxon';
import { obsKey } from './store.js';
import { listDayFiles, readDayFile } from './run.js';
import { GRUPPI } from '../gruppi.js';
import { weekendSaturdays, bestTrip } from '../../web/weekend-trips.js';

/** @typedef {import('./observe.js').Obs} Obs */
/** [settimana, mediana, p25, p75, n] */
/** @typedef {[number, number, number, number, number]} CurveRow */

const MAX_WEEK = 52;
const MIN_POINTS_WEEK = 5;
const MIN_USABLE_WEEKS = 8;
const RISE_THRESHOLD = 1.10;
const KEEP_FLIGHTS_DAYS = 30;

const round2 = (x) => Math.round(x * 100) / 100;

/** Quantile (interpolazione lineare tipo 7, come PERCENTILE.INC) da un istogramma prezzo→conteggio. */
export function quantile(hist, q) {
  const entries = [...hist].sort((a, b) => a[0] - b[0]);
  let total = 0;
  for (const [, c] of entries) total += c;
  const h = (total - 1) * q;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  // valore di posto k (0-based) nell'elenco ordinato espanso
  const at = (k) => {
    let acc = 0;
    for (const [price, c] of entries) {
      acc += c;
      if (k < acc) return price;
    }
    return entries[entries.length - 1][0];
  };
  const a = at(lo);
  const b = lo === hi ? a : at(hi);
  return round2(a + (b - a) * (h - lo));
}

/** Affidabilità dei dati in base ai giorni raccolti. */
export function reliability(daysCollected) {
  if (daysCollected >= 90) return 'affidabile';
  if (daysCollected >= 28) return 'crescita';
  return 'prima';
}

/** Settimana (prima di partenza) oltre cui conviene comprare: la più lontana da cui, scendendo
 * fino a 0, la mediana resta sopra il minimo +10%. null se non c'è un segnale chiaro. */
export function risePoint(curve, rel) {
  if (rel === 'prima') return null;
  const usable = curve.filter((r) => r[4] >= MIN_POINTS_WEEK).sort((a, b) => a[0] - b[0]);
  if (usable.length < MIN_USABLE_WEEKS) return null;
  let min = Infinity;
  let minWeek = -1;
  for (const r of usable) {
    if (r[1] <= min) { min = r[1]; minWeek = r[0]; } // a parità vince la più lontana
  }
  if (minWeek === 0) return null;
  const limit = min * RISE_THRESHOLD;
  let s = null;
  for (const r of usable) {
    if (r[0] >= minWeek || r[1] < limit) break;
    s = r[0];
  }
  return s;
}

/** Perché manca il consiglio d'acquisto (stesse condizioni di risePoint, nello stesso ordine).
 * null quando risePoint dà un numero. */
export function riseReason(curve, rel) {
  if (rel === 'prima') return 'pochi-giorni';
  const usable = curve.filter((r) => r[4] >= MIN_POINTS_WEEK).sort((a, b) => a[0] - b[0]);
  if (usable.length < MIN_USABLE_WEEKS) return 'poche-settimane';
  let min = Infinity;
  let minWeek = -1;
  for (const r of usable) {
    if (r[1] <= min) { min = r[1]; minWeek = r[0]; }
  }
  if (minWeek === 0) return 'minimo-ora';
  return risePoint(curve, rel) === null ? 'nessuna-salita' : null;
}

const round3 = (x) => Math.round(x * 1000) / 1000;

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Curva relativa: ogni unità (un volo) è confrontata con il proprio prezzo della settimana 0.
 * @param {Iterable<Map<number, number[]>>} units per unità: settimana → prezzi visti in quella settimana
 * @returns {CurveRow[]} [settimana, mediana, p25, p75, n] delle variazioni prezzo(w)/prezzo(0) − 1
 */
export function relativeCurve(units) {
  const byWeek = new Map(); // settimana -> Map(variazione -> conteggio)
  for (const u of units) {
    const ref = u.get(0)?.length ? median(u.get(0)) : null;
    if (!ref) continue; // senza settimana 0 (o con riferimento nullo) l'unità non conta
    for (const [w, prices] of u) {
      if (!prices.length) continue;
      const v = round3(median(prices) / ref - 1) + 0; // + 0: niente -0
      let h = byWeek.get(w);
      if (!h) byWeek.set(w, (h = new Map()));
      h.set(v, (h.get(v) ?? 0) + 1);
    }
  }
  return [...byWeek.keys()].sort((a, b) => a - b).map((w) => {
    const h = byWeek.get(w);
    let n = 0;
    for (const c of h.values()) n += c;
    return [w, quantile(h, 0.5) + 0, quantile(h, 0.25) + 0, quantile(h, 0.75) + 0, n];
  });
}

/** Consiglio dalla curva relativa: stesse regole di risePoint/riseReason su [w, 1+m, 1+p25, 1+p75, n]. */
export function relativeAdvice(rows) {
  const abs = rows.map(([w, m, a, b, n]) => [w, 1 + m, 1 + a, 1 + b, n]);
  return {
    rise: risePoint(abs, 'crescita'),
    motivo: riseReason(abs, 'crescita'),
    settimaneUtili: rows.filter((r) => r[4] >= MIN_POINTS_WEEK).length,
  };
}

/** Aggiunge una gamba alla mappa coppia → data → gambe. */
function putLeg(pairs, pair, leg) {
  let byDate = pairs.get(pair);
  if (!byDate) pairs.set(pair, (byDate = new Map()));
  const l = byDate.get(leg.date);
  if (l) l.push(leg); else byDate.set(leg.date, [leg]);
}

/** Giorni dall'epoca per una data AAAA-MM-GG (con cache: poche date distinte). */
function dayNumberFactory() {
  const cache = new Map();
  return (d) => {
    let n = cache.get(d);
    if (n === undefined) {
      n = Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
      cache.set(d, n);
    }
    return n;
  };
}

/**
 * Riepilogo per tratta dallo storico a variazioni.
 * @param {{day:string, rows:Obs[]}[]} days giorni (ordinati o no) con le sole righe cambiate
 * @param {object} routes tabella `compagnia|origine|destinazione` → {city, country, ...}
 * @param {{generatedAt:string, home?:string[]}} opts (home: aeroporti di casa del gruppo)
 */
export function buildSummary(days, routes, { generatedAt, home = ['BRI', 'BDS'] }) {
  const sorted = [...days].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const dayNum = dayNumberFactory();
  const state = new Map(); // obsKey -> Obs, aggiornato giorno per giorno
  const hists = new Map(); // tratta -> compagnia -> settimana -> Map(prezzo -> conteggio)
  const flights = new Map(); // tratta -> compagnia -> Map(data -> {cambi: [[giorno, stato, prezzo]], orario})
  const units = new Map(); // tratta -> compagnia -> data -> settimana -> prezzi visti (solo prezzi, per la relativa)
  const airlinesOf = new Map(); // tratta -> Set compagnie
  const weekends = new Map(); // `casa|meta` -> sabato -> settimana -> totali andata+ritorno visti (solo per la relativa)

  for (const { day, rows } of sorted) {
    const g = dayNum(day);
    for (const r of rows) {
      state.set(obsKey(r), r);
      const rk = `${r.origin}-${r.dest}`;
      if (!airlinesOf.has(rk)) airlinesOf.set(rk, new Set());
      airlinesOf.get(rk).add(r.airline);
      if (!flights.has(rk)) flights.set(rk, new Map());
      const fa = flights.get(rk);
      if (!fa.has(r.airline)) fa.set(r.airline, new Map());
      const fd = fa.get(r.airline);
      if (!fd.has(r.date)) fd.set(r.date, { cambi: [], orario: '' });
      const fv = fd.get(r.date);
      const prev = fv.cambi[fv.cambi.length - 1];
      const price = r.price ?? null;
      // una riga col solo orario cambiato non è un cambio di stato/prezzo
      if (!prev || prev[1] !== r.state || prev[2] !== price) fv.cambi.push([day, r.state, price]);
      fv.orario = r.time ?? ''; // l'orario è quello dell'ultima riga vista
    }
    const outPairs = new Map(); // `casa|meta` -> data -> gambe, costruite una volta a notte
    const backPairs = new Map();
    for (const r of state.values()) {
      if (r.state !== 'prezzo' || r.date < day) continue;
      if (r.price != null) {
        const leg = { date: r.date, airline: r.airline, time: r.time ?? '', price: r.price };
        if (home.includes(r.origin)) putLeg(outPairs, `${r.origin}|${r.dest}`, leg);
        else if (home.includes(r.dest)) putLeg(backPairs, `${r.dest}|${r.origin}`, leg);
      }
      const week = Math.min(MAX_WEEK, Math.floor((dayNum(r.date) - g) / 7));
      const rk = `${r.origin}-${r.dest}`;
      let byAirline = hists.get(rk);
      if (!byAirline) hists.set(rk, (byAirline = new Map()));
      let byWeek = byAirline.get(r.airline);
      if (!byWeek) byAirline.set(r.airline, (byWeek = new Map()));
      let h = byWeek.get(week);
      if (!h) byWeek.set(week, (h = new Map()));
      h.set(r.price, (h.get(r.price) ?? 0) + 1);
      const rawWeek = Math.floor((dayNum(r.date) - g) / 7);
      if (rawWeek <= MAX_WEEK) { // oltre 52 settimane la relativa scarta, non accorpa
        let ua = units.get(rk);
        if (!ua) units.set(rk, (ua = new Map()));
        let ud = ua.get(r.airline);
        if (!ud) ua.set(r.airline, (ud = new Map()));
        let uw = ud.get(r.date);
        if (!uw) ud.set(r.date, (uw = new Map()));
        let ps = uw.get(rawWeek);
        if (!ps) uw.set(rawWeek, (ps = []));
        ps.push(r.price);
      }
    }
    // Weekend: solo le notti prima del sabato; compagnie miste, entrambe le gambe viste la stessa notte
    for (const [pair, outMap] of outPairs) {
      const backMap = backPairs.get(pair);
      if (!backMap) continue;
      for (const saturday of weekendSaturdays(day)) {
        if (saturday <= day) continue;
        const week = Math.floor((dayNum(saturday) - g) / 7);
        if (week > MAX_WEEK) break; // i sabati sono crescenti
        const { total } = bestTrip(outMap, backMap, saturday, 'weekend');
        if (total == null) continue;
        let bySat = weekends.get(pair);
        if (!bySat) weekends.set(pair, (bySat = new Map()));
        let byWeek = bySat.get(saturday);
        if (!byWeek) bySat.set(saturday, (byWeek = new Map()));
        let ps = byWeek.get(week);
        if (!ps) byWeek.set(week, (ps = []));
        ps.push(total);
      }
    }
  }

  const firstDay = sorted.length ? sorted[0].day : null;
  const lastDay = sorted.length ? sorted[sorted.length - 1].day : null;
  const daysCollected = sorted.length;
  const rel = reliability(daysCollected);
  const cutoff = lastDay
    ? DateTime.fromISO(lastDay, { zone: 'utc' }).minus({ days: KEEP_FLIGHTS_DAYS }).toISODate()
    : null;

  const indexRoutes = [];
  const files = new Map();
  for (const [rk, airSet] of airlinesOf) {
    const [from, to] = rk.split('-');
    const airlines = [...airSet].sort();
    let info = null;
    for (const a of airlines) {
      info = routes[`${a}|${from}|${to}`] ?? routes[`${a}|${to}|${from}`];
      if (info) break;
    }
    // senza dati sulla tratta: codice dell'altro aeroporto (rispetto alle basi di casa del gruppo)
    const city = info?.city ?? (home.includes(to) ? from : to);
    const country = info?.country ?? '';
    const perAirline = {};
    for (const a of airlines) {
      const curve = [];
      const byWeek = hists.get(rk)?.get(a);
      if (byWeek) {
        for (const w of [...byWeek.keys()].sort((x, y) => x - y)) {
          const h = byWeek.get(w);
          let n = 0;
          for (const c of h.values()) n += c;
          curve.push([w, quantile(h, 0.5), quantile(h, 0.25), quantile(h, 0.75), n]);
        }
      }
      const fl = [...(flights.get(rk)?.get(a) ?? [])]
        .filter(([date]) => date >= cutoff)
        .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0))
        .map(([date, v]) => [date, v.cambi, v.orario]);
      const relativa = relativeCurve(units.get(rk)?.get(a)?.values() ?? []);
      const adv = relativeAdvice(relativa);
      perAirline[a] = {
        curve, rise: risePoint(curve, rel), motivo: riseReason(curve, rel), flights: fl,
        relativa, riseRelativa: adv.rise, motivoRelativa: adv.motivo, settimaneUtili: adv.settimaneUtili,
      };
    }
    indexRoutes.push({ from, to, city, country, airlines });
    const file = { from, to, city, country, lastDay, daysCollected, reliability: rel, airlines: perAirline };
    if (home.includes(from)) { // andata e ritorno solo dalle tratte che partono da casa
      const relativa = relativeCurve(weekends.get(`${from}|${to}`)?.values() ?? []);
      file.andataRitorno = { relativa, ...relativeAdvice(relativa) };
    }
    files.set(rk, file);
  }
  indexRoutes.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1
    : a.city < b.city ? -1 : a.city > b.city ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0));

  return { index: { generatedAt, firstDay, lastDay, daysCollected, reliability: rel, routes: indexRoutes }, files };
}

/**
 * Legge lo storico in `dir` e riscrive la cartella `out` (index.json + un file per tratta).
 * Si scrive prima in `<out>.tmp/` e solo a lavoro finito si sostituisce `out`: in caso di
 * errore il riepilogo precedente resta intatto.
 * @returns {Promise<{routes:number, bytes:number}>}
 */
export async function writeSummary(dir, { out, now = DateTime.now(), log = console.log, home } = {}) {
  if (!out) throw new Error('writeSummary: manca la cartella di destinazione (out)');
  const tmp = `${out}.tmp`;
  const final = out;
  try {
    const dayFiles = await listDayFiles(dir);
    // Senza dati (es. la preparazione dello storico è fallita) un riepilogo vuoto sovrascriverebbe quello buono
    if (!dayFiles.length) throw new Error(`nessun file giornaliero in ${dir}`);
    const days = [];
    for (const f of dayFiles) days.push({ day: f.name.slice(0, 10), rows: await readDayFile(dir, f.path) });
    let routes = {};
    try { routes = JSON.parse(await readFile(join(dir, 'routes.json'), 'utf8')); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    const { index, files } = buildSummary(days, routes, { generatedAt: now.toUTC().toISO(), ...(home && { home }) });
    await rm(tmp, { recursive: true, force: true });
    await mkdir(tmp, { recursive: true });
    let bytes = 0;
    const put = async (name, obj) => {
      const data = JSON.stringify(obj);
      bytes += Buffer.byteLength(data);
      await writeFile(join(tmp, name), data);
    };
    await put('index.json', index);
    for (const [key, file] of files) await put(`${key}.json`, file);
    await rm(final, { recursive: true, force: true });
    await rename(tmp, final);
    log(`riepilogo: ${files.size} tratte, ${Math.round(bytes / 1024)} KB`);
    return { routes: files.size, bytes };
  } catch (err) {
    await rm(tmp, { recursive: true, force: true });
    throw err;
  }
}

if (process.argv[1]?.endsWith('history/summary.js')) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    const homeArg = arg('--home');
    const home = homeArg ? homeArg.split(',').map((x) => x.trim()).filter(Boolean)
      : (GRUPPI[process.env.GRUPPO]?.aeroporti ?? ['BRI', 'BDS']);
    await writeSummary(arg('--dir') ?? './history', { out: arg('--out'), home: [...home] });
  } catch (err) {
    console.error(`riepilogo fallito: ${err.message}`);
    process.exitCode = 1;
  }
}
